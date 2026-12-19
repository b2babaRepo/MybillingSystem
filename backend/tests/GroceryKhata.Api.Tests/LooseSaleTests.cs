using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;

namespace GroceryKhata.Api.Tests;

/// <summary>Goods weighed over the counter: 50 g, or ₹15 worth.</summary>
[Collection(ApiCollection.Name)]
public sealed class LooseSaleTests(ApiFactory api)
{
    [Theory]
    [InlineData("50,100|5,10", true)]
    [InlineData("|10", true)]
    [InlineData("50|", true)]
    [InlineData("|", false)]
    [InlineData("50", false)]
    [InlineData("0|5", false)]
    [InlineData("5x|5", false)]
    [InlineData("1,2,3,4,5,6,7,8,9|5", false)]
    public void Buttons_are_two_short_lists_of_whole_numbers(string text, bool ok) => Assert.Equal(ok, LooseSale.IsValid(text));

    [Fact]
    public async Task An_item_keeps_its_own_buttons_and_15_rupees_of_ajwain_bills_at_15()
    {
        var shop = await SignUpAsync();
        var ajwain = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = ajwain, name = "Ajwain", unit = "kg", sellingPrice = 320m, openingStock = 5m })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/products/{ajwain}/loose-buttons", new { buttons = "lots" }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync($"/api/v1/products/{ajwain}/loose-buttons", new { buttons = "25,50|10,15" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal("25,50|10,15", (await ItemAsync()).LooseButtons);
        (await shop.PutAsJsonAsync($"/api/v1/products/{ajwain}/loose-buttons", new { buttons = "" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Null((await ItemAsync()).LooseButtons);

        // What the phone sends for "₹15 worth" at ₹320 a kg, and a plain 50 g.
        const decimal price = 322.50m;
        Assert.Equal(15m, Money.LineAmount(0.047m, price));
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = ajwain, quantity = 0.047m, unitPrice = price }, new { productId = ajwain, quantity = 0.05m, unitPrice = 320m } }, paidAmount = 31m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        Assert.Equal(5m - 0.097m, (await ItemAsync()).Stock);

        async Task<ProductDto> ItemAsync() => (await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products")).Single(p => p.Id == ajwain);
    }

    private async Task<HttpClient> SignUpAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = $"Loose {Guid.NewGuid():N}"[..30], fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "kirana" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }
}
