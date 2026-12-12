using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>HSN against GST: the usual rate comes from the master lists, and an item saved at another rate is flagged.</summary>
[Collection(ApiCollection.Name)]
public sealed class HsnRateTests(ApiFactory api)
{
    [Fact]
    public async Task An_item_at_a_rate_its_hsn_does_not_take_is_flagged()
    {
        var (shop, _) = await api.SignUpAsync("HSN Check Store");

        // Bath soap (34011190) is 5% on the master lists and hand wash (34013011) 18%; the heading 3401 allows either.
        Assert.Equal([5m], (await shop.GetJsonAsync<HsnRatesDto>("/api/v1/hsn-rates?hsn=34011190")).Rates);
        Assert.Equal([18m], (await shop.GetJsonAsync<HsnRatesDto>("/api/v1/hsn-rates?hsn=34013011")).Rates);
        Assert.Equal([5m, 18m], (await shop.GetJsonAsync<HsnRatesDto>("/api/v1/hsn-rates?hsn=3401")).Rates);
        Assert.Empty((await shop.GetJsonAsync<HsnRatesDto>("/api/v1/hsn-rates?hsn=12")).Rates);
        Assert.Empty((await shop.GetJsonAsync<HsnRatesDto>("/api/v1/hsn-rates?hsn=0000")).Rates);

        var wrong = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = wrong, name = "Bath soap", unit = "piece", sellingPrice = 40m, costPrice = 30m, gstRate = 18m, hsnCode = "34011190" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = Guid.CreateVersion7(), name = "Hand wash", unit = "piece", sellingPrice = 99m, costPrice = 80m, gstRate = 18m, hsnCode = "34013011" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = Guid.CreateVersion7(), name = "Odd item", unit = "piece", sellingPrice = 10m, costPrice = 8m, gstRate = 5m, hsnCode = "0000" })).EnsureSuccessStatusCode();

        var check = (await shop.GetJsonAsync<DataCheckDto>("/api/v1/data-check")).Checks.Single(c => c.Code == "hsnRate");
        Assert.True(check.Warning);
        Assert.Equal(3, check.Checked);
        var off = Assert.Single(check.Samples);
        Assert.Equal(("Bath soap", "34011190: 18% / 5%", wrong), (off.Name, off.Detail, off.Id));
    }

    [Fact]
    public void Garments_take_five_or_eighteen_by_piece_price()
    {
        var known = new Dictionary<string, HashSet<decimal>> { ["6109"] = [5m] };
        Assert.Equal([5m, 18m], HsnRates.Usual(known, "61091000"));
        Assert.False(HsnRates.Mismatch(known, "6109", 18m, out _));
        Assert.True(HsnRates.Mismatch(known, "6109", 40m, out _));
    }
}
