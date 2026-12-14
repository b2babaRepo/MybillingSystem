using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A customer's metal account: a wholesale buyer deposits fine gold, takes metal against it, and settles the rest on khata.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryMetalAccountTests(ApiFactory api)
{
    [Fact]
    public async Task A_customer_deposits_gold_buys_against_it_and_the_rest_goes_on_khata_at_a_rate_cut()
    {
        var (shop, _) = await api.SignUpGstAsync("Metal Account Jewellers");
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Mehta Ornaments (wholesale)" })).ReadAsync<CustomerDto>();
        var party = await (await shop.PostJsonAsync("/api/v1/jewellery/parties", new { name = "Mehta Ornaments", kind = "customer", customerId = customer.Id })).ReadAsync<MetalPartyDto>();
        Assert.Equal(("customer", customer.Id), (party.Kind, party.CustomerId!.Value));

        // Deposits 20 g of 99.5 bullion: the shop owes them 19.900 g fine, and has it as loose metal.
        var deposit = await (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "receive", metal = "gold", gross = 20m, reading = 99.5m })).ReadAsync<MetalMoveDto>();
        Assert.Equal((-19.9m, 19.9m, false), (deposit.BalanceAfter, deposit.LooseEffect, deposit.Finished));

        // The shop has 10 g of its own fine gold too.
        (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { kind = "opening", metal = "gold", gross = 10m, reading = 99.9m })).EnsureSuccessStatusCode();

        // Takes 30 g of 22K: 27.480 g fine, so they now owe 7.580 g.
        var taken = await (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "issue", metal = "gold", gross = 30m, reading = 91.6m })).ReadAsync<MetalMoveDto>();
        Assert.Equal(7.58m, taken.BalanceAfter);
        Assert.Null(taken.DueBack);   // not job work: nothing has to come back within a year

        // The 7.580 g is sold at ₹13,000 a gram (₹98,540) on a GST bill: 3% on top, ₹1,01,496, left on their khata.
        var cut = await (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "rate_cut", metal = "gold", fine = 7.58m, ratePerGram = 13_000m, theyPay = true, onKhata = true }))
            .ReadAsync<MetalMoveDto>();
        Assert.Equal((0m, true, 0m), (cut.BalanceAfter, cut.OnKhata, cut.CashEffect));
        var bill = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{cut.BillId}")).Bill;
        Assert.Equal((101_496m, 0m, 101_496m, customer.Id), (bill.Total, bill.PaidAmount, bill.OnKhata, bill.CustomerId!.Value));
        Assert.Equal(("7108", 3m), (bill.Lines[0].HsnCode, bill.Lines[0].GstRate!.Value));
        Assert.Equal(98_539.81m, bill.Lines[0].TaxableValue);   // the rupee round-off rides on the line, as on jewellery bills
        var khata = (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == customer.Id);
        Assert.Equal(101_496m, khata.Balance);
        Assert.Equal(0m, (await shop.GetJsonAsync<List<MetalPartyDto>>("/api/v1/jewellery/parties")).Single(p => p.Id == party.Id).Gold);
    }

    [Fact]
    public async Task Khata_rate_cuts_are_only_for_linked_customers_who_owe_metal()
    {
        var (shop, _) = await api.SignUpGstAsync("Metal Rules Jewellers");
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Shah Jewels" })).ReadAsync<CustomerDto>();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/parties", new { name = "Ghost", kind = "customer", customerId = Guid.CreateVersion7() })).StatusCode);

        var linked = await (await shop.PostJsonAsync("/api/v1/jewellery/parties", new { name = "Shah Jewels", kind = "customer", customerId = customer.Id })).ReadAsync<MetalPartyDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = linked.Id, kind = "receive", metal = "gold", gross = 10m, reading = 99.5m })).EnsureSuccessStatusCode();
        // The shop owes them metal: paying them for it on khata is refused (pay in money instead).
        var weOwe = await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = linked.Id, kind = "rate_cut", metal = "gold", fine = 5m, ratePerGram = 13_000m, theyPay = false, onKhata = true });
        Assert.Equal(HttpStatusCode.BadRequest, weOwe.StatusCode);

        // A trader has no khata to put it on.
        var trader = await (await shop.PostJsonAsync("/api/v1/jewellery/parties", new { name = "Bullion House", kind = "trader" })).ReadAsync<MetalPartyDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = trader.Id, kind = "issue", metal = "gold", gross = 5m, reading = 99.5m })).EnsureSuccessStatusCode();
        var onTrader = await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = trader.Id, kind = "rate_cut", metal = "gold", fine = 4.975m, ratePerGram = 13_000m, theyPay = true, onKhata = true });
        Assert.Equal(HttpStatusCode.BadRequest, onTrader.StatusCode);
        Assert.Equal(0m, (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == customer.Id).Balance);
    }

    [Fact]
    public async Task A_customer_paying_cash_for_metal_gets_a_GST_bill_and_the_cash_is_counted_once()
    {
        var (shop, _) = await api.SignUpGstAsync("Metal Cash Jewellers");
        var party = await (await shop.PostJsonAsync("/api/v1/jewellery/parties", new { name = "Walk-in bullion buyer", kind = "customer" })).ReadAsync<MetalPartyDto>();
        // The shop can't hand over silver it doesn't have.
        var none = await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "issue", metal = "silver", gross = 1_000m, reading = 99.9m });
        Assert.Equal(HttpStatusCode.BadRequest, none.StatusCode);
        (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { kind = "opening", metal = "silver", gross = 1_010m, reading = 99.9m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "issue", metal = "silver", gross = 1_000m, reading = 99.9m })).EnsureSuccessStatusCode();
        var drawerBefore = await shop.GetJsonAsync<CashCountDto>("/api/v1/cash-count");

        // 999 g fine silver at ₹95 a gram: ₹94,905 + 3% GST = ₹97,752, paid by UPI.
        var cut = await (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "rate_cut", metal = "silver", fine = 999m, ratePerGram = 95m, theyPay = true, mode = "upi" }))
            .ReadAsync<MetalMoveDto>();
        Assert.Equal(0m, cut.CashEffect);   // the bill carries the money
        var bill = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{cut.BillId}")).Bill;
        Assert.Equal((97_752m, 97_752m, "7106"), (bill.Total, bill.PaidAmount, bill.Lines[0].HsnCode));
        var drawerAfter = await shop.GetJsonAsync<CashCountDto>("/api/v1/cash-count");
        Assert.Equal(drawerBefore.CashIn - drawerBefore.CashOut, drawerAfter.CashIn - drawerAfter.CashOut);   // UPI, not cash

        // With no khata linked, it can't be left unpaid.
        (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "issue", metal = "silver", gross = 10m, reading = 99.9m })).EnsureSuccessStatusCode();
        var unpaid = await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "rate_cut", metal = "silver", fine = 9.99m, ratePerGram = 95m, theyPay = true, onKhata = true });
        Assert.Equal(HttpStatusCode.BadRequest, unpaid.StatusCode);
    }

    [Fact]
    public async Task A_customer_pays_part_of_a_jewellery_bill_from_their_gold_deposit()
    {
        var (shop, _) = await api.SignUpGstAsync("Deposit Bill Jewellers");
        (await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 14_000m } } })).EnsureSuccessStatusCode();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Desai Jewels (wholesale)" })).ReadAsync<CustomerDto>();
        var party = await (await shop.PostJsonAsync("/api/v1/jewellery/parties", new { name = "Desai Jewels", kind = "customer", customerId = customer.Id })).ReadAsync<MetalPartyDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "receive", metal = "gold", gross = 20m, reading = 99.5m })).EnsureSuccessStatusCode();   // 19.900 g fine on deposit

        var piece = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Necklace", metal = "gold", purity = 916, gross = 10m, makingType = "per_gram", makingValue = 500m })).ReadAsync<JewelleryPieceDto>();
        var lines = new[] { new { pieceId = piece.Id } };
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines })).ReadAsync<JewelleryQuoteDto>();
        var drawerBefore = await shop.GetJsonAsync<CashCountDto>("/api/v1/cash-count");

        // 5 g fine from the deposit at ₹14,000 = ₹70,000; the rest in cash.
        var tooMuchCash = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId = customer.Id, lines, moneyPaid = quote.Total, mode = "cash", depositPartyId = party.Id, depositFine = 5m });
        Assert.Equal(HttpStatusCode.BadRequest, tooMuchCash.StatusCode);
        var notTheirs = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines, moneyPaid = quote.Total - 70_000m, mode = "cash", depositPartyId = party.Id, depositFine = 5m });
        Assert.Equal(HttpStatusCode.BadRequest, notTheirs.StatusCode);
        var moreThanDeposited = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId = customer.Id, lines, moneyPaid = 0m, mode = "cash", depositPartyId = party.Id, depositFine = 25m });
        Assert.Equal(HttpStatusCode.BadRequest, moreThanDeposited.StatusCode);

        var bill = await (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId = customer.Id, lines, moneyPaid = quote.Total - 70_000m, mode = "cash", depositPartyId = party.Id, depositFine = 5m }))
            .ReadAsync<JewelleryBillDto>();
        Assert.Equal(70_000m, bill.DepositValue);
        // Fully paid: nothing on khata; the deposit is down to 14.900 g; only the cash handed over reached the drawer.
        Assert.Equal(0m, (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == customer.Id).Balance);
        Assert.Equal(-14.9m, (await shop.GetJsonAsync<List<MetalPartyDto>>("/api/v1/jewellery/parties")).Single(p => p.Id == party.Id).Gold);
        var drawerAfter = await shop.GetJsonAsync<CashCountDto>("/api/v1/cash-count");
        Assert.Equal(quote.Total - 70_000m, (drawerAfter.CashIn - drawerAfter.CashOut) - (drawerBefore.CashIn - drawerBefore.CashOut));
    }
}

