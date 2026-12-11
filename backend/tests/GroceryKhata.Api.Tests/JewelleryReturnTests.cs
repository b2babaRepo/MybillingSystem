using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A sold piece coming back on its jewellery bill: the tag returns to stock, a credit note takes the sale and GST back.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryReturnTests(ApiFactory api)
{
    private const decimal Pure = 14_108.20m;

    private sealed record FoundBill(Guid BillId);

    private static async Task<(JewelleryPieceDto Chain, JewelleryPieceDto Ring)> StockAsync(HttpClient shop)
    {
        (await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } })).EnsureSuccessStatusCode();
        var chain = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Chain", metal = "gold", purity = 916, gross = 5m, makingType = "per_gram", makingValue = 400m }))
            .ReadAsync<JewelleryPieceDto>();
        var ring = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ring", metal = "gold", purity = 916, gross = 3m, makingType = "per_piece", makingValue = 1_500m }))
            .ReadAsync<JewelleryPieceDto>();
        return (chain, ring);
    }

    [Fact]
    public async Task A_returned_piece_goes_back_to_stock_under_its_tag_and_the_shop_keeps_its_deduction()
    {
        var (shop, _) = await api.SignUpGstAsync("Wapsi Jewellers");
        var (chain, ring) = await StockAsync(shop);
        var billId = Guid.CreateVersion7();
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = chain.Id }, new { pieceId = ring.Id } } })).ReadAsync<JewelleryQuoteDto>();
        var bill = await (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId, lines = new[] { new { pieceId = chain.Id }, new { pieceId = ring.Id } }, moneyPaid = quote.Total, mode = "upi" }))
            .ReadAsync<JewelleryBillDto>();
        var chainLine = bill.Lines.Single(l => l.PieceId == chain.Id);
        var chainValue = chainLine.Taxable + chainLine.Gst;
        Assert.Empty(await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces"));
        Assert.Equal(billId, (await shop.GetJsonAsync<FoundBill>($"/api/v1/jewellery/returns/find?tag={chain.TagNo}")).BillId);

        // The chain comes back; the shop keeps 2%.
        var id = Guid.CreateVersion7();
        var back = await (await shop.PostJsonAsync($"/api/v1/jewellery/bills/{billId}/returns", new { id, lineNos = new[] { chainLine.LineNo }, reason = "Did not like it", deductionPercent = 2m, refundMode = "upi" }))
            .ReadAsync<JewelleryReturnDto>();
        Assert.StartsWith("CN/", back.NoteNo);
        Assert.Equal([chain.TagNo], back.Tags);
        Assert.Equal(decimal.Round(chainValue * 0.98m, 2), back.Refund);
        Assert.Equal(back.Value - back.Refund, back.Deduction);
        Assert.False(back.ToKhata);

        // Back in stock under the same tag, and sellable again.
        var inStock = Assert.Single(await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces"));
        Assert.Equal((chain.Id, chain.TagNo, false), (inStock.Id, inStock.TagNo, inStock.Sold));
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/jewellery/returns/find?tag={chain.TagNo}")).StatusCode);

        // The credit note takes the GST back on what was refunded only.
        var note = Assert.Single(await shop.GetJsonAsync<List<CreditNoteDto>>($"/api/v1/bills/{billId}/credit-notes"));
        var cn = Assert.Single(note.Lines);
        Assert.Equal(back.Refund, cn.Amount);
        Assert.Equal(decimal.Round(chainLine.Taxable * 0.98m, 2), cn.TaxableValue);
        Assert.Equal(cn.Amount - cn.TaxableValue, cn.Cgst + cn.Sgst);

        // The bill shows the line as returned; the same piece can't come back twice; saving again gives the same note.
        var detail = await shop.GetJsonAsync<JewelleryBillDto>($"/api/v1/jewellery/bills/{billId}");
        Assert.True(detail.Lines.Single(l => l.PieceId == chain.Id).Returned);
        Assert.False(detail.Lines.Single(l => l.PieceId == ring.Id).Returned);
        var twice = await shop.PostJsonAsync($"/api/v1/jewellery/bills/{billId}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { chainLine.LineNo } });
        Assert.Equal(HttpStatusCode.BadRequest, twice.StatusCode);
        var same = await (await shop.PostJsonAsync($"/api/v1/jewellery/bills/{billId}/returns", new { id, lineNos = new[] { chainLine.LineNo } })).ReadAsync<JewelleryReturnDto>();
        Assert.Equal((back.NoteNo, back.Refund), (same.NoteNo, same.Refund));

        // Sales by karat counts only the ring now.
        var sales = await shop.GetJsonAsync<SalesReportDto>("/api/v1/jewellery/reports/sales");
        Assert.Equal(1, sales.Lines.Single(l => l.Purity == 916).Pieces);

        // The chain sells again on a new bill.
        var resale = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = chain.Id } } })).ReadAsync<JewelleryQuoteDto>();
        var again = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = chain.Id } }, moneyPaid = resale.Total, mode = "upi" });
        Assert.True(again.IsSuccessStatusCode, await again.Content.ReadAsStringAsync());
        var late = await shop.PostJsonAsync($"/api/v1/jewellery/bills/{billId}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { bill.Lines.Single(l => l.PieceId == ring.Id).LineNo + 5 } });
        Assert.Equal(HttpStatusCode.BadRequest, late.StatusCode);
    }

    [Fact]
    public async Task A_khata_customers_return_comes_off_the_khata_and_a_big_cash_refund_is_refused()
    {
        var (shop, _) = await api.SignUpGstAsync("Udhaar Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var heavy = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Haar", metal = "gold", purity = 916, gross = 20m, makingType = "per_gram", makingValue = 500m }))
            .ReadAsync<JewelleryPieceDto>();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Sita Devi" })).ReadAsync<CustomerDto>();

        // Sold on khata with ₹50,000 paid by UPI.
        var billId = Guid.CreateVersion7();
        var bill = await (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId, customerId = customer.Id, lines = new[] { new { pieceId = heavy.Id } }, moneyPaid = 50_000m, mode = "upi", pan = "ABCDE1234F" }))
            .ReadAsync<JewelleryBillDto>();
        var owed = (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == customer.Id).Balance;
        Assert.True(owed > 0);

        var back = await (await shop.PostJsonAsync($"/api/v1/jewellery/bills/{billId}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { bill.Lines[0].LineNo } })).ReadAsync<JewelleryReturnDto>();
        Assert.True(back.ToKhata);
        Assert.Equal(0, back.Deduction);
        var after = (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == customer.Id).Balance;
        Assert.Equal(owed - back.Refund, after);

        // A walk-in's refund of ₹2 lakh or more can't go in cash.
        var walkIn = Guid.CreateVersion7();
        var total = (await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = heavy.Id } } })).ReadAsync<JewelleryQuoteDto>()).Total;
        Assert.True(total >= 200_000m);
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = walkIn, lines = new[] { new { pieceId = heavy.Id } }, moneyPaid = total, mode = "card", pan = "ABCDE1234F" })).EnsureSuccessStatusCode();
        var cash = await shop.PostJsonAsync($"/api/v1/jewellery/bills/{walkIn}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { 1 }, refundMode = "cash" });
        Assert.Equal(HttpStatusCode.BadRequest, cash.StatusCode);
        var bank = await shop.PostJsonAsync($"/api/v1/jewellery/bills/{walkIn}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { 1 }, refundMode = "bank" });
        Assert.Equal(HttpStatusCode.OK, bank.StatusCode);
    }

    [Fact]
    public async Task Only_a_jewellery_bills_tagged_pieces_can_be_returned_this_way()
    {
        var (shop, _) = await api.SignUpGstAsync("Sahi Jewellers");
        var missing = await shop.PostJsonAsync($"/api/v1/jewellery/bills/{Guid.CreateVersion7()}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { 1 } });
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);

        var (chain, _) = await StockAsync(shop);
        var billId = Guid.CreateVersion7();
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = chain.Id } } })).ReadAsync<JewelleryQuoteDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId, lines = new[] { new { pieceId = chain.Id } }, moneyPaid = quote.Total, mode = "upi" })).EnsureSuccessStatusCode();
        var none = await shop.PostJsonAsync($"/api/v1/jewellery/bills/{billId}/returns", new { id = Guid.CreateVersion7(), lineNos = Array.Empty<int>() });
        Assert.Equal(HttpStatusCode.BadRequest, none.StatusCode);
        var tooMuch = await shop.PostJsonAsync($"/api/v1/jewellery/bills/{billId}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { 1 }, deductionPercent = 100m });
        Assert.Equal(HttpStatusCode.BadRequest, tooMuch.StatusCode);
    }
}
