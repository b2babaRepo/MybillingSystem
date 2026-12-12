using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class ServiceOpeningStockTests(ApiFactory api)
{
    [Fact]
    public async Task A_service_never_gets_opening_stock_so_it_cannot_inflate_stock_value()
    {
        var (shop, _) = await api.SignUpAsync("Service Store");
        var haircut = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = haircut, name = "Haircut", unit = "piece", sellingPrice = 150m, costPrice = 50m, openingStock = 10m, isService = true })).EnsureSuccessStatusCode();

        var product = await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{haircut}");
        Assert.Equal(0m, product.Stock);
    }
}
