using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

/// <summary>An item month by month: the last 12 months, each closing where the next opens.</summary>
[Collection(ApiCollection.Name)]
public sealed class ItemMonthsTests(ApiFactory api)
{
    [Fact]
    public async Task This_month_shows_what_came_in_what_was_sold_and_its_value()
    {
        var (shop, _) = await api.SignUpGstAsync("Months Store");
        var rice = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = rice, name = "Rice", unit = "kg", sellingPrice = 50m, costPrice = 40m, openingStock = 100m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), paidAmount = 500m, paymentMode = "cash", lines = new[] { new { productId = rice, quantity = 10m, unitPrice = 50m } },
        })).EnsureSuccessStatusCode();

        var months = await shop.GetJsonAsync<List<ItemMonth>>($"/api/v1/products/{rice}/months");
        Assert.Equal(12, months.Count);
        Assert.All(months.Zip(months.Skip(1)), p => Assert.Equal(p.First.Closing, p.Second.Opening));
        var now = months[^1];
        Assert.Equal((0m, 100m, 10m, 10m, 90m), (now.Opening, now.In, now.Out, now.Sold, now.Closing));
        Assert.Equal(3600m, now.Value);
    }
}
