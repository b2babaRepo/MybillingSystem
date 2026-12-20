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

    [Fact]
    public async Task Odd_grams_bill_as_weighed_and_a_bill_paid_by_the_old_rule_is_kept()
    {
        Assert.Equal(13.20m, Money.LineAmount(0.055m, 240m, Unit.Kg));
        Assert.Equal(40m, Money.LineAmount(1.333m, 30m, Unit.Strip));
        var shop = await SignUpAsync();
        var mangrela = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = mangrela, name = "Mangrela", unit = "kg", sellingPrice = 240m, openingStock = 5m })).EnsureSuccessStatusCode();

        Assert.Equal(13.20m, await TotalAsync(13.20m));
        // An app not yet updated added it up as 3/55 of a kilo.
        Assert.Equal(13.09m, await TotalAsync(13.09m));
        Assert.Equal(HttpStatusCode.BadRequest, (await BillAsync(Guid.CreateVersion7(), 13m)).StatusCode);

        Task<HttpResponseMessage> BillAsync(Guid id, decimal paid) =>
            shop.PostJsonAsync("/api/v1/bills", new { id, lines = new[] { new { productId = mangrela, quantity = 0.055m, unitPrice = 240m } }, paidAmount = paid, paymentMode = "cash" });
        async Task<decimal> TotalAsync(decimal paid)
        {
            var id = Guid.CreateVersion7();
            (await BillAsync(id, paid)).EnsureSuccessStatusCode();
            return (await shop.GetJsonAsync<System.Text.Json.JsonElement>($"/api/v1/bills/{id}")).GetProperty("bill").GetProperty("total").GetDecimal();
        }
    }

    [Fact]
    public async Task A_price_set_before_the_MRP_was_known_stays_when_the_MRP_comes_in()
    {
        var shop = await SignUpAsync();
        var (own, atMrp, supplier) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = own, name = "Dolo 650", unit = "strip", sellingPrice = 30m, openingStock = 5m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = atMrp, name = "Crocin", unit = "strip", sellingPrice = 20m, mrp = 20m, openingStock = 0m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Cipla Agency" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m, paymentMode = "cash", lines = new[]
        {
            new { productId = own, quantity = 10m, unitCost = 21m, batchNo = "D1", expiryMonth = "2035-06", mrp = 34m },
            new { productId = atMrp, quantity = 10m, unitCost = 12m, batchNo = "C1", expiryMonth = "2035-06", mrp = 22m },
        } })).EnsureSuccessStatusCode();

        var items = await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products");
        Assert.Equal((30m, 34m), (items.Single(p => p.Id == own).SellingPrice, items.Single(p => p.Id == own).Mrp!.Value));
        // A shop selling at the printed price still follows it.
        Assert.Equal(22m, items.Single(p => p.Id == atMrp).SellingPrice);
    }

    [Fact]
    public async Task A_bill_with_loose_tablets_says_how_many_are_in_the_strip()
    {
        var shop = await SignUpAsync();
        var (dolo, oil, bill) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = dolo, name = "Dolo 650", unit = "strip", sellingPrice = 30m, openingStock = 5m, unitsPerPack = 15 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = oil, name = "Oil", unit = "litre", sellingPrice = 150m, openingStock = 5m })).EnsureSuccessStatusCode();
        // 2 tablets of 15 at ₹30 a strip is ₹4.
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill, lines = new[] { new { productId = dolo, quantity = 0.133m, unitPrice = 30m }, new { productId = oil, quantity = 0.5m, unitPrice = 150m } }, paidAmount = 79m, paymentMode = "cash" })).EnsureSuccessStatusCode();

        var lines = (await shop.GetJsonAsync<System.Text.Json.JsonElement>($"/api/v1/bills/{bill}")).GetProperty("bill").GetProperty("lines").EnumerateArray().ToList();
        var tablets = lines.Single(l => l.GetProperty("productId").GetGuid() == dolo);
        Assert.Equal(15, tablets.GetProperty("unitsPerPack").GetInt32());
        Assert.Equal(4m, tablets.GetProperty("amount").GetDecimal());
        Assert.True(!lines.Single(l => l.GetProperty("productId").GetGuid() == oil).TryGetProperty("unitsPerPack", out var none) || none.ValueKind == System.Text.Json.JsonValueKind.Null);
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
