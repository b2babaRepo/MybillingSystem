using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A supplier's jewellery bill entered as one lot and cut into tags that add up to its weight.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryLotTests(ApiFactory api)
{
    private static object Piece(string name, decimal gross, int purity = 916, string? huid = null) =>
        new { name, metal = "gold", purity, gross, makingType = "per_gram", makingValue = 450m, wastagePercent = 8m, huid };

    private static async Task<Guid> SupplierAsync(HttpClient shop, string name)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id, name })).EnsureSuccessStatusCode();
        return id;
    }

    [Fact]
    public async Task A_lot_becomes_tags_that_share_its_cost_and_goes_on_the_suppliers_khata()
    {
        var (shop, _) = await api.SignUpGstAsync("Lot Jewellers");
        var supplier = await SupplierAsync(shop, "Rajkot Chains");
        (await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 14_000m } } })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Old ring", metal = "gold", purity = 916, gross = 2m })).EnsureSuccessStatusCode();

        var id = Guid.CreateVersion7();
        var request = new
        {
            id, supplierId = supplier, billNo = "RC/118", metal = "gold", purity = 916, gross = 25m, cost = 150_000m,
            pieces = new[] { Piece("Chain 18 in", 10m, huid: "AB12CD"), Piece("Chain 16 in", 8.005m), Piece("Bracelet", 6.995m) },
        };
        var lot = await (await shop.PostJsonAsync("/api/v1/jewellery/lots", request)).ReadAsync<JewelleryLotDto>();
        Assert.Equal((1, "Rajkot Chains", 22.9m), (lot.Number, lot.SupplierName, lot.Fine));
        Assert.Equal((4_500m, 154_500m), (lot.Gst, lot.Total));
        Assert.Equal([2, 3, 4], lot.Pieces.Select(p => p.TagNo));
        Assert.Equal(150_000m, lot.Pieces.Sum(p => p.Cost));
        Assert.Equal(60_000m, lot.Pieces[0].Cost);

        // The tags are in stock with the lot's making and purity, ready to sell.
        var stock = await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces");
        var chain = stock.Single(p => p.TagNo == 2);
        Assert.Equal(("AB12CD", 916, 450m, 8m), (chain.Huid, chain.Purity, chain.MakingValue, chain.WastagePercent));

        // The bill is owed to the supplier.
        var owed = (await shop.GetJsonAsync<List<SupplierDto>>("/api/v1/suppliers")).Single(s => s.Id == supplier);
        Assert.Equal(154_500m, owed.Due);

        // Sent again: the same lot, no second khata line. The same bill number again: refused.
        var same = await (await shop.PostJsonAsync("/api/v1/jewellery/lots", request)).ReadAsync<JewelleryLotDto>();
        Assert.Equal(lot.Number, same.Number);
        Assert.Equal(154_500m, (await shop.GetJsonAsync<List<SupplierDto>>("/api/v1/suppliers")).Single(s => s.Id == supplier).Due);
        var again = await shop.PostJsonAsync("/api/v1/jewellery/lots", new { id = Guid.CreateVersion7(), supplierId = supplier, billNo = "RC/118", metal = "gold", purity = 916, gross = 1m, cost = 6_000m, pieces = new[] { Piece("Stud", 1m) } });
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);

        // One tag sells: the lot list counts it.
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = chain.Id } } })).ReadAsync<JewelleryQuoteDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = chain.Id } }, moneyPaid = quote.Total, mode = "upi" })).EnsureSuccessStatusCode();
        var listed = Assert.Single(await shop.GetJsonAsync<List<JewelleryLotDto>>("/api/v1/jewellery/lots"));
        Assert.Equal(1, listed.Sold);
        Assert.True(listed.Pieces.Single(p => p.TagNo == 2).Sold);
    }

    [Theory]
    [InlineData(1, 0.010)]
    [InlineData(7, 0.035)]
    [InlineData(200, 0.100)]
    public void More_pieces_may_differ_by_more_from_the_bill(int pieces, decimal grams) => Assert.Equal(grams, JewelleryLotEndpoints.WeightTolerance(pieces));

    [Fact]
    public async Task A_lot_that_does_not_match_its_bill_needs_a_reason()
    {
        var (shop, _) = await api.SignUpGstAsync("Farak Jewellers");
        var supplier = await SupplierAsync(shop, "Chain Factory");
        async Task<HttpResponseMessage> Lot(string? why, int billed, params decimal[] grams) => await shop.PostJsonAsync("/api/v1/jewellery/lots", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, metal = "gold", purity = 916, gross = 50m, cost = 600_000m, billedPieces = billed, differenceReason = why,
            pieces = grams.Select(g => Piece("Chain", g)).ToArray(),
        });
        async Task<JewelleryLotDto> Saved(Task<HttpResponseMessage> sent)
        {
            var answer = await sent;
            Assert.True(answer.IsSuccessStatusCode, await answer.Content.ReadAsStringAsync());
            return await answer.ReadAsync<JewelleryLotDto>();
        }

        // 0.030 g over seven pieces is a scale's rounding: no reason asked, and one sent is not kept.
        var fair = await Saved(Lot("scale", 7, 7.10m, 6.90m, 7.25m, 7.05m, 7.30m, 7.20m, 7.17m));
        Assert.Equal((49.970m, 7, null), (fair.TaggedGross, fair.BilledPieces, fair.DifferenceReason));
        Assert.Equal(600_000m, fair.Pieces.Sum(p => p.Cost));

        // 0.050 g is more than that: refused, then saved as thread weight at the bill's whole cost.
        decimal[] threaded = [7.10m, 6.90m, 7.25m, 7.05m, 7.30m, 7.20m, 7.15m];
        Assert.Equal(HttpStatusCode.BadRequest, (await Lot(null, 7, threaded)).StatusCode);
        var thread = await Saved(Lot("thread", 7, threaded));
        Assert.Equal(("thread", 600_000m), (thread.DifferenceReason, thread.Pieces.Sum(p => p.Cost)));

        // Six of seven came: "scale" does not explain it, and the six cost only their own grams.
        decimal[] six = [7.10m, 6.90m, 7.25m, 7.05m, 7.30m, 7.20m];
        Assert.Equal(HttpStatusCode.BadRequest, (await Lot(null, 7, six)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Lot("scale", 7, six)).StatusCode);
        var shortLot = await Saved(Lot("short", 7, six));
        Assert.Equal((42.8m, 7, "short"), (shortLot.TaggedGross, shortLot.BilledPieces, shortLot.DifferenceReason));
        Assert.Equal(513_600m, shortLot.Pieces.Sum(p => p.Cost));
        Assert.Equal(618_000m, shortLot.Total);

        // More tags than the bill has pieces, or heavier called short: refused.
        Assert.Equal(HttpStatusCode.BadRequest, (await Lot("scale", 5, six)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Lot("short", 2, 30m, 25m)).StatusCode);
    }

    [Fact]
    public async Task A_bill_saved_first_is_tagged_later_and_its_gold_counts_once()
    {
        var (shop, _) = await api.SignUpGstAsync("Baad Me Jewellers");
        var supplier = await SupplierAsync(shop, "Chain Factory");
        async Task<decimal> StockAsync() => (await shop.GetJsonAsync<ProfitLossReport>("/api/v1/reports/pnl")).ClosingStock;
        async Task<WaitingMetalDto?> WaitingAsync() => (await shop.GetJsonAsync<StockReportDto>("/api/v1/jewellery/reports/stock")).Waiting!.SingleOrDefault();
        object Bill(int? billed, params object[] pieces) => new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, metal = "gold", purity = 916, gross = 50m, cost = 600_000m, billedPieces = billed, item = "Gold chain", tagLater = true, pieces,
        };

        // The count of pieces is needed, and something must be left to tag.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/lots", Bill(null))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/lots", Bill(1, Piece("Chain", 50m)))).StatusCode);

        // The bill alone: owed in full, and all of it waits.
        var lot = await (await shop.PostJsonAsync("/api/v1/jewellery/lots", Bill(4))).ReadAsync<JewelleryLotDto>();
        Assert.Equal(("Gold chain", 0), (lot.Item, lot.Pieces.Count));
        Assert.Equal(new JewelleryLotWaitingDto(4, 50m, 600_000m), lot.Waiting);
        Assert.Equal(618_000m, (await shop.GetJsonAsync<List<SupplierDto>>("/api/v1/suppliers")).Single(s => s.Id == supplier).Due);
        Assert.Equal(600_000m, await StockAsync());
        Assert.Equal(new WaitingMetalDto("gold", 916, 4, 50m), await WaitingAsync());

        // Two tags: they take their grams' share out of what waits; the stock's cost is the same.
        async Task<HttpResponseMessage> TagAsync(int before, bool later, string? why, params object[] pieces) =>
            await shop.PostJsonAsync($"/api/v1/jewellery/lots/{lot.Id}/tags", new { pieces, tagsBefore = before, tagLater = later, differenceReason = why });
        Assert.Equal(HttpStatusCode.BadRequest, (await TagAsync(0, true, null)).StatusCode);
        var some = await (await TagAsync(0, true, null, Piece("Gold chain", 12m), Piece("Gold chain", 13m))).ReadAsync<JewelleryLotDto>();
        Assert.Equal([144_000m, 156_000m], some.Pieces.Select(p => p.Cost));
        Assert.Equal(new JewelleryLotWaitingDto(2, 25m, 300_000m), some.Waiting);
        Assert.Equal(600_000m, await StockAsync());

        // Sent again, or from a page opened before: refused, not tagged twice.
        Assert.Equal(HttpStatusCode.BadRequest, (await TagAsync(0, true, null, Piece("Gold chain", 12m), Piece("Gold chain", 13m))).StatusCode);
        // Finishing needs every piece, or a reason.
        Assert.Equal(HttpStatusCode.BadRequest, (await TagAsync(2, false, null, Piece("Gold chain", 12m))).StatusCode);

        // The last two finish it: 0.010 g light is a scale's rounding, and the tags take the whole cost.
        var done = await (await TagAsync(2, false, null, Piece("Gold chain", 12.49m), Piece("Gold chain", 12.5m))).ReadAsync<JewelleryLotDto>();
        Assert.Equal((null, 4, 49.99m), (done.Waiting, done.Pieces.Count, done.TaggedGross));
        Assert.Equal(600_000m, done.Pieces.Sum(p => p.Cost));
        Assert.Equal(600_000m, await StockAsync());
        Assert.Null(await WaitingAsync());
        Assert.Equal(HttpStatusCode.BadRequest, (await TagAsync(4, false, "short")).StatusCode);

        // Another bill: one tag made, the other piece never came, so the lot closes with no more tags.
        lot = await (await shop.PostJsonAsync("/api/v1/jewellery/lots", Bill(2, Piece("Gold chain", 25m)))).ReadAsync<JewelleryLotDto>();
        Assert.Equal(new JewelleryLotWaitingDto(1, 25m, 300_000m), lot.Waiting);
        var closed = await (await TagAsync(1, false, "short")).ReadAsync<JewelleryLotDto>();
        Assert.Equal((null, "short", 300_000m), (closed.Waiting, closed.DifferenceReason, closed.Pieces.Sum(p => p.Cost)));
        Assert.Equal(900_000m, await StockAsync());
    }

    [Fact]
    public async Task Tags_must_add_up_to_the_lot_and_match_its_purity()
    {
        var (shop, _) = await api.SignUpGstAsync("Kaanta Jewellers");
        var supplier = await SupplierAsync(shop, "Mumbai Bullion");
        object Lot(decimal gross, params object[] pieces) => new { id = Guid.CreateVersion7(), supplierId = supplier, metal = "gold", purity = 916, gross, cost = 60_000m, gstPercent = 3m, pieces };

        var heavy = await shop.PostJsonAsync("/api/v1/jewellery/lots", Lot(10m, Piece("Ring", 5m), Piece("Ring", 4.98m)));
        Assert.Equal(HttpStatusCode.BadRequest, heavy.StatusCode);
        Assert.Contains("9.980 g", await heavy.Content.ReadAsStringAsync());
        var mixed = await shop.PostJsonAsync("/api/v1/jewellery/lots", Lot(10m, Piece("Ring", 5m), Piece("Ring", 5m, purity: 750)));
        Assert.Equal(HttpStatusCode.BadRequest, mixed.StatusCode);
        var nobody = await shop.PostJsonAsync("/api/v1/jewellery/lots", new { id = Guid.CreateVersion7(), supplierId = Guid.CreateVersion7(), metal = "gold", purity = 916, gross = 5m, cost = 30_000m, pieces = new[] { Piece("Ring", 5m) } });
        Assert.Equal(HttpStatusCode.BadRequest, nobody.StatusCode);
        var sameHuid = await shop.PostJsonAsync("/api/v1/jewellery/lots", Lot(10m, Piece("Ring", 5m, huid: "ZZ99ZZ"), Piece("Ring", 5m, huid: "ZZ99ZZ")));
        Assert.Equal(HttpStatusCode.BadRequest, sameHuid.StatusCode);

        // A scale's last digit either way is fine.
        var close = await shop.PostJsonAsync("/api/v1/jewellery/lots", Lot(10m, Piece("Ring", 5m), Piece("Ring", 4.992m)));
        Assert.Equal(HttpStatusCode.OK, close.StatusCode);
        var lot = await close.ReadAsync<JewelleryLotDto>();
        Assert.Equal(60_000m, lot.Pieces.Sum(p => p.Cost));
    }

    [Fact]
    public async Task A_lot_tag_cannot_be_removed_or_reweighed_but_its_making_can_change()
    {
        var (shop, _) = await api.SignUpGstAsync("Lot Guard Jewellers");
        var supplier = await SupplierAsync(shop, "Kolkata Bangles");
        var lot = await (await shop.PostJsonAsync("/api/v1/jewellery/lots", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, billNo = "KB/9", metal = "gold", purity = 916, gross = 12m, cost = 70_000m,
            pieces = new[] { Piece("Bangle 1", 6m), Piece("Bangle 2", 6m) },
        })).ReadAsync<JewelleryLotDto>();
        var tag = lot.Pieces[0].Id;

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.DeleteAsync($"/api/v1/jewellery/pieces/{tag}")).StatusCode);
        var heavier = new { name = "Bangle 1", metal = "gold", purity = 916, gross = 6.5m, makingType = "per_gram", makingValue = 450m, wastagePercent = 8m };
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/jewellery/pieces/{tag}", heavier)).StatusCode);
        var purer = new { name = "Bangle 1", metal = "gold", purity = 999, gross = 6m, makingType = "per_gram", makingValue = 450m, wastagePercent = 8m };
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/jewellery/pieces/{tag}", purer)).StatusCode);

        var newMaking = new { name = "Bangle 1 (Bengali)", metal = "gold", purity = 916, gross = 6m, makingType = "per_gram", makingValue = 600m, wastagePercent = 10m };
        var edited = await (await shop.PutJsonAsync($"/api/v1/jewellery/pieces/{tag}", newMaking)).ReadAsync<JewelleryPieceDto>();
        Assert.Equal(("Bangle 1 (Bengali)", 600m, 6m), (edited.Name, edited.MakingValue, edited.Gross));

        // A tag added by hand, not from a lot, can still be removed.
        var loose = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ring", metal = "gold", purity = 916, gross = 3m })).ReadAsync<JewelleryPieceDto>();
        Assert.Equal(HttpStatusCode.NoContent, (await shop.DeleteAsync($"/api/v1/jewellery/pieces/{loose.Id}")).StatusCode);
    }
}
