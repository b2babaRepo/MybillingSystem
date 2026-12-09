using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Making charged per gram of gross weight (stones and all), as some shops do, beside per gram of net.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryMakingTests(ApiFactory api)
{
    [Fact]
    public void Making_on_gross_counts_the_stone_weight_and_making_on_net_does_not()
    {
        // 10 g ring with 1 g of stones: net 9 g.
        var onNet = JewelleryMath.Line(1, null, null, "Ring", "gold", 916, 10m, 1m, 13_000m, 0m, "per_gram", 500m, 0m, 0m, null, null);
        var onGross = JewelleryMath.Line(1, null, null, "Ring", "gold", 916, 10m, 1m, 13_000m, 0m, "per_gram_gross", 500m, 0m, 0m, null, null);
        Assert.Equal(4_500m, onNet.MakingAmount);
        Assert.Equal(5_000m, onGross.MakingAmount);
        // Metal is still charged on net weight only.
        Assert.Equal(onNet.MetalValue, onGross.MetalValue);
        Assert.Equal(117_000m, onGross.MetalValue);
    }

    [Fact]
    public async Task A_piece_with_making_on_gross_is_tagged_and_billed_with_it()
    {
        var (shop, _) = await api.SignUpGstAsync("Gross Making Jewellers");
        (await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 14_000m } } })).EnsureSuccessStatusCode();
        var piece = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Stone ring", metal = "gold", purity = 916, gross = 8m, stone = 0.5m, makingType = "per_gram_gross", makingValue = 600m }))
            .ReadAsync<JewelleryPieceDto>();
        Assert.Equal("per_gram_gross", piece.MakingType);

        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = piece.Id } } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(4_800m, quote.Lines[0].MakingAmount);   // 8 g gross × ₹600, not 7.5 g net

        var wrong = await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ring", metal = "gold", purity = 916, gross = 5m, makingType = "per_kg" });
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, wrong.StatusCode);
    }
}
