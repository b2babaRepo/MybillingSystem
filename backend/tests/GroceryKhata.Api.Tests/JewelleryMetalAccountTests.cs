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

        // Takes 30 g of 22K: 27.480 g fine, so they now owe 7.580 g.
        var taken = await (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "issue", metal = "gold", gross = 30m, reading = 91.6m })).ReadAsync<MetalMoveDto>();
        Assert.Equal(7.58m, taken.BalanceAfter);
        Assert.Null(taken.DueBack);   // not job work: nothing has to come back within a year

        // The 7.580 g is settled at ₹13,000 a gram on their khata: no money moves, the khata goes up ₹98,540.
        var cut = await (await shop.PostJsonAsync("/api/v1/jewellery/metal-moves", new { partyId = party.Id, kind = "rate_cut", metal = "gold", fine = 7.58m, ratePerGram = 13_000m, theyPay = true, onKhata = true }))
            .ReadAsync<MetalMoveDto>();
        Assert.Equal((0m, true, 0m), (cut.BalanceAfter, cut.OnKhata, cut.CashEffect));
        var khata = (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == customer.Id);
        Assert.Equal(98_540m, khata.Balance);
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
}
