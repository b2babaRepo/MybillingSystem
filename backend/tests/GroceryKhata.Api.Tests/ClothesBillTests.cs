using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A clothes shop's bills typed as "rate + GST", and a piece coming back because the size was wrong.</summary>
[Collection(ApiCollection.Name)]
public sealed class ClothesBillTests(ApiFactory api)
{
    [Theory]
    [InlineData("6203", 2500, 5)]
    [InlineData("6203", 2501, 18)]
    [InlineData("5007", 4500, 5)]
    public void The_limit_is_on_the_rate_itself_before_gst(string hsn, int rate, int expected) =>
        Assert.Equal(expected, GarmentGst.RateBeforeGst(hsn, 5, rate));

    [Fact]
    public async Task A_dear_garment_on_a_rate_plus_gst_bill_adds_18_percent_and_can_come_back_for_its_size()
    {
        var (shop, _) = await api.SignUpAsync();
        async Task<Guid> Item(string name, decimal price, string hsnCode)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = price, gstRate = 5m, hsnCode, openingStock = 5m })).EnsureSuccessStatusCode();
            return id;
        }

        var blazer = await Item("Blazer", 3000m, "6203");
        var shirt = await Item("Shirt", 1000m, "6205");
        var saree = await Item("Silk saree", 4000m, "5007");
        var billId = Guid.CreateVersion7();
        var saved = await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = billId, taxExclusive = true, paidAmount = 8790m, paymentMode = "cash",
            lines = new[] { new { productId = blazer, quantity = 1m, unitPrice = 3000m }, new { productId = shirt, quantity = 1m, unitPrice = 1000m }, new { productId = saree, quantity = 1m, unitPrice = 4000m } },
        });
        Assert.True(saved.IsSuccessStatusCode, await saved.Content.ReadAsStringAsync());

        // 3,000 + 18%, 1,000 + 5%, 4,000 + 5%: the GST added is the GST the bill records.
        var bill = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billId}")).Bill;
        Assert.Equal([(3540m, (decimal?)18m), (1050m, (decimal?)5m), (4200m, (decimal?)5m)], bill.Lines.Select(l => (l.Amount, l.GstRate)));
        Assert.Equal(8790m, bill.Total);

        var back = await shop.PostJsonAsync($"/api/v1/bills/{billId}/credit-notes",
            new { id = Guid.CreateVersion7(), reason = "Exchange", reasonKind = "size_fit", restock = true, exchange = true, lines = new[] { new { lineNo = 2, quantity = 1m } } });
        Assert.True(back.IsSuccessStatusCode, await back.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task The_online_store_tells_which_items_are_sizes_of_one_design()
    {
        var (shop, auth) = await api.SignUpAsync();
        (await shop.PostJsonAsync("/api/v1/products", new { id = Guid.CreateVersion7(), name = "Kurti M Red", unit = "piece", sellingPrice = 899m, openingStock = 5m, styleName = "Kurti", size = "M", colour = "Red" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = Guid.CreateVersion7(), name = "Plain saree", unit = "piece", sellingPrice = 4000m, openingStock = 5m })).EnsureSuccessStatusCode();

        var store = await api.CreateClient().GetFromJsonAsync<System.Text.Json.JsonElement>($"/api/v1/store/{auth.Memberships.Single().ShopSlug}");
        var items = store.GetProperty("items").EnumerateArray().ToDictionary(x => x.GetProperty("name").GetString()!);
        Assert.Equal(("Kurti", "M", "Red"), (items["Kurti M Red"].GetProperty("styleName").GetString(), items["Kurti M Red"].GetProperty("size").GetString(), items["Kurti M Red"].GetProperty("colour").GetString()));
        Assert.False(items["Plain saree"].TryGetProperty("styleName", out var none) && none.ValueKind == System.Text.Json.JsonValueKind.String);
    }
}
