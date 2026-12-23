using System.Net.Http.Headers;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A shop that can't claim the GST it pays has it in its costs; one that bills what it orders in isn't warned about its stock.</summary>
[Collection(ApiCollection.Name)]
public sealed class UnclaimedGstTests(ApiFactory api)
{
    private async Task<HttpClient> ShopAsync(string type)
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Order In Store", fullName = "Ramesh Sharma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }

    private static async Task<Guid> ItemAsync(HttpClient shop, string name = "Rotavator", decimal? reorderLevel = null)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = 96000m, costPrice = 80000m, gstRate = 5m, reorderLevel })).EnsureSuccessStatusCode();
        return id;
    }

    private static async Task SellAsync(HttpClient shop, Guid item, decimal quantity) =>
        (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), paidAmount = 96000m * quantity, paymentMode = "bank",
            lines = new[] { new { productId = item, name = "Rotavator", quantity, unit = "piece", unitPrice = 96000m } },
        })).EnsureSuccessStatusCode();

    [Theory]
    [InlineData("none", 84000)]
    [InlineData("registered", 80000)]
    [InlineData("composition", 84000)]
    public async Task Gst_on_a_purchase_is_in_the_cost_only_when_it_cannot_be_claimed(string gst, int expected)
    {
        var shop = await ShopAsync("kirana");
        if (gst != "none")
        {
            (await shop.PutJsonAsync("/api/v1/shop", new { name = "Order In Store", gstin = "27AAPFU0939F1ZV", gstComposition = gst == "composition" })).EnsureSuccessStatusCode();
        }

        var item = await ItemAsync(shop);
        var (supplier, bill) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Implements Co", gstin = "27AAPFU0939F1ZV" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = bill, supplierId = supplier, billNo = "F-1", paidAmount = 0m,
            lines = new object[] { new { productId = item, quantity = 5m, unitCost = 80000m, gstRate = 5m } },
            charges = new object[] { new { label = "Freight", amount = 500m } },
        })).EnsureSuccessStatusCode();

        // ₹500 freight over five machines is ₹100 each, on top of either cost.
        Assert.Equal(expected + 100m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{item}")).CostPrice);
        var lot = await shop.GetJsonAsync<LotDto>($"/api/v1/suppliers/purchases/{bill}/landed");
        Assert.Equal((expected + 100m) * 5, lot.LandedTotal);
        Assert.Equal(lot.LandedTotal, 400000m + lot.Charges);

        // The month's GST page agrees: nothing to claim, or all of it.
        var gstMonth = await shop.GetJsonAsync<GstMonthDto>("/api/v1/gst/month");
        Assert.Equal(expected == 80000 ? 20000m : 0m, gstMonth.InputGst);

        // Cancelling the bill takes its cost away as well.
        await CancelAsync(shop, bill);
        Assert.Equal(0m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{item}")).Stock);
    }

    private static async Task CancelAsync(HttpClient shop, Guid bill) =>
        (await shop.PostJsonAsync($"/api/v1/suppliers/purchases/{bill}/cancel", new { })).EnsureSuccessStatusCode();

    [Theory]
    [InlineData("agri_equipment", false)]
    [InlineData("hygiene", false)]
    [InlineData("kirana", true)]
    public async Task Only_a_shop_that_counts_its_shelf_is_warned_about_items_below_zero(string type, bool warned)
    {
        var shop = await ShopAsync(type);
        (await shop.PutJsonAsync("/api/v1/shop", new { name = "Order In Store", blockBelowStock = false })).EnsureSuccessStatusCode();
        var plain = await ItemAsync(shop);
        var watched = await ItemAsync(shop, "Belt B-68", reorderLevel: 2m);
        await SellAsync(shop, plain, 1m);

        Assert.Equal(-1m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{plain}")).Stock);
        var day = await shop.GetJsonAsync<DayExceptionsDto>("/api/v1/reports/day/exceptions");
        Assert.Equal(warned, day.Exceptions.Any(e => e.Kind == "short_stock"));
        var check = (await shop.GetJsonAsync<DataCheckDto>("/api/v1/data-check")).Checks.SingleOrDefault(c => c.Code == "negativeStock");
        Assert.Equal(warned ? 1 : null, check?.Problems);

        // What to order: always an item given a level; the one merely sold out only where the shelf is counted.
        var order = (await shop.GetJsonAsync<List<ReorderGroupDto>>("/api/v1/pharmacy/reorder")).SelectMany(g => g.Lines).Select(l => l.ProductId).ToList();
        Assert.Contains(watched, order);
        Assert.Equal(warned, order.Contains(plain));
    }
}
