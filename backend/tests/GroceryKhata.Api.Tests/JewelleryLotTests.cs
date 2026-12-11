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
