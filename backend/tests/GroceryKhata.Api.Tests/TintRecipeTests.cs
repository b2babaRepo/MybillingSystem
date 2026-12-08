using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class TintRecipeTests(ApiFactory api)
{
    [Fact]
    public async Task A_tinted_tin_takes_its_shade_s_colourant_off_stock_and_a_cancelled_bill_puts_it_back()
    {
        var shop = await SignUpAsync();
        var (tin, red, yellow) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = tin, name = "Interior emulsion 4 L", unit = "piece", sellingPrice = 1250m, openingStock = 10m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = red, name = "Colourant red", unit = "ml", sellingPrice = 2m, openingStock = 1000m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = yellow, name = "Colourant yellow", unit = "litre", sellingPrice = 900m, openingStock = 1m })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync("/api/v1/tint-recipes", new { shade = "7B 23", parts = new[] { new { colourantId = red, perLitre = 3m } } })).StatusCode);
        // Red in ml per litre, yellow in litres per litre (its own unit).
        (await shop.PutJsonAsync("/api/v1/tint-recipes", new { shade = "7b23", parts = new object[] { new { colourantId = red, perLitre = 3m }, new { colourantId = yellow, perLitre = 0.005m } } })).EnsureSuccessStatusCode();
        var recipe = Assert.Single(await shop.GetJsonAsync<List<TintRecipeDto>>("/api/v1/tint-recipes"));
        Assert.Equal(("7B23", 2), (recipe.Shade, recipe.Parts.Count));

        // Two 4 L tins in shade 7B23: 8 L of base, so 24 ml red and 0.04 L yellow.
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(),
            lines = new[] { new { productId = tin, name = "Interior emulsion 4 L · Shade 7B23", quantity = 2m, unitPrice = 1300m } },
            paidAmount = 2600m,
        })).ReadAsync<BillDto>();
        async Task<decimal> Stock(Guid id) => (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{id}")).Stock;
        Assert.Equal((8m, 976m, 0.96m), (await Stock(tin), await Stock(red), await Stock(yellow)));

        (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/cancel", new { reason = "Wrong shade" })).EnsureSuccessStatusCode();
        Assert.Equal((10m, 1000m, 1m), (await Stock(tin), await Stock(red), await Stock(yellow)));

        // A shade with no recipe moves only the base.
        await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = tin, name = "Interior emulsion 4 L · Shade 9Z99", quantity = 1m, unitPrice = 1300m } }, paidAmount = 1300m });
        Assert.Equal((9m, 1000m), (await Stock(tin), await Stock(red)));

        // No parts: the recipe is gone.
        (await shop.PutJsonAsync("/api/v1/tint-recipes", new { shade = "7B23", parts = Array.Empty<object>() })).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<TintRecipeDto>>("/api/v1/tint-recipes"));
    }

    [Theory]
    [InlineData("Interior emulsion 4 L", "piece", 4)]
    [InlineData("Enamel 500 ml", "piece", 0.5)]
    [InlineData("Primer 20ltr", "piece", 20)]
    [InlineData("Distemper", "litre", 1)]
    public void The_litres_in_a_base_come_from_its_unit_or_its_name(string name, string unit, double litres) =>
        Assert.Equal((decimal)litres, TintRecipes.LitresEach(new Product { Name = name, Unit = Enum.Parse<Unit>(unit, true) }));

    private async Task<HttpClient> SignUpAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Rang Mahal", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "paint" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }
}
