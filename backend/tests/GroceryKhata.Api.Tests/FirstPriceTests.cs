using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>An item picked from the shop's list comes without a price: the owner's first bill of it sets one.</summary>
[Collection(ApiCollection.Name)]
public sealed class FirstPriceTests(ApiFactory api)
{
    [Fact]
    public async Task The_rate_an_owner_first_bills_an_unpriced_item_at_becomes_its_price_and_later_rates_do_not()
    {
        var (shop, _) = await api.SignUpAsync();
        object Row(string name) => new { name, unit = "piece", sellingPrice = 0m, costPrice = (decimal?)null, category = (string?)null, openingStock = 50m, reorderLevel = (decimal?)null, gstRate = 18m, hsnCode = "8302", barcode = (string?)null, mrp = (decimal?)null };
        (await shop.PostJsonAsync("/api/v1/products/import", new { rows = new[] { Row("Tower bolt"), Row("Door handle") } })).EnsureSuccessStatusCode();
        var items = await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products");
        var piece = items.Single(p => p.Name == "Tower bolt");
        var other = items.Single(p => p.Name == "Door handle");
        Assert.Equal((0m, 0m), (piece.SellingPrice, other.SellingPrice));
        object Bill(Guid product, decimal price, string? unit = null) => new
        {
            id = Guid.CreateVersion7(), lines = new[] { new { productId = product, quantity = 2m, unitPrice = price, unit } }, paidAmount = 2 * price, paymentMode = "cash",
        };

        (await shop.PostJsonAsync("/api/v1/bills", Bill(piece.Id, 75m))).EnsureSuccessStatusCode();
        Assert.Equal(75m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{piece.Id}")).SellingPrice);

        // Once it has a price, a bill at another rate (a discount, a dear day) leaves it alone.
        (await shop.PostJsonAsync("/api/v1/bills", Bill(piece.Id, 90m))).EnsureSuccessStatusCode();
        Assert.Equal(75m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{piece.Id}")).SellingPrice);

        // A helper's rate is theirs for that bill only: the owner sets the prices.
        var phone = ApiFactory.NewPhone();
        (await shop.PostJsonAsync("/api/v1/shop/staff", new { name = "Raju", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<GroceryKhata.Api.Identity.AuthResponse>();
        var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        (await helper.PostJsonAsync("/api/v1/bills", Bill(other.Id, 60m))).EnsureSuccessStatusCode();
        Assert.Equal(0m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{other.Id}")).SellingPrice);
    }
}
