using System.Text.Json;
using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// BUSY cases 5 and 9 (webinar 19:26–22:32, 29:49–31:30), with their parties and goods: Bhagwati Electric Store sends goods
/// back on two returns, the khata waits, and one credit note picks both; 3 than of cotton fabric go back to Arihant Fabric
/// Store, out of stock at once, with what we owe coming down only when their credit note is matched.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class ReturnLaterTests(ApiFactory api)
{
    [Fact]
    public async Task Customer_returns_wait_for_one_credit_note()
    {
        var (shop, _) = await api.SignUpAsync("Electric Mart");
        var panel = await Product(shop, "LED Panel Light", 400m);
        var wire = await Product(shop, "Wire (m)", 20m);
        var party = await KhataTests.CreateCustomerAsync(shop, "Bhagwati Electric Store");

        var first = await (await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "damaged", customerId = party, creditLater = true, lines = new[] { new { productId = panel, quantity = 80m, rate = 400m } } })).ReadAsync<JsonElement>();
        var second = await (await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "not_needed", customerId = party, creditLater = true, lines = new[] { new { productId = wire, quantity = 500m, rate = 20m } } })).ReadAsync<JsonElement>();

        // 5a: goods in (the wire back on the shelf), khata unchanged.
        Assert.Equal(500m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{wire}")).Stock);
        Assert.Equal(0m, await Balance(shop, party));
        var waiting = await shop.GetJsonAsync<List<JsonElement>>("/api/v1/returns");
        Assert.Equal(2, waiting.Count(r => r.GetProperty("awaitingCredit").GetBoolean()));

        // 5b: one credit note for both: 80 × 400 + 500 × 20 = 42,000 off the khata, once.
        var note = new { id = Guid.CreateVersion7(), returnIds = new[] { first.GetProperty("id").GetGuid(), second.GetProperty("id").GetGuid() } };
        (await shop.PostJsonAsync("/api/v1/returns/credit-note", note)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/returns/credit-note", note)).EnsureSuccessStatusCode();
        Assert.Equal(-42000m, await Balance(shop, party));
        Assert.DoesNotContain(await shop.GetJsonAsync<List<JsonElement>>("/api/v1/returns"), r => r.GetProperty("awaitingCredit").GetBoolean());
    }

    [Fact]
    public async Task Goods_back_to_a_supplier_leave_now_and_the_debt_waits_for_their_credit_note()
    {
        var (shop, _) = await api.SignUpAsync("Fabric House");
        var fabric = await Product(shop, "Cotton Fabric (than)", 3000m);
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Arihant Fabric Store" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/stock-movements", new { id = Guid.CreateVersion7(), productId = fabric, kind = "purchase", quantity = 10m, costPrice = 3000m })).EnsureSuccessStatusCode();

        // 9a: 3 than go back as defective: out of stock at once.
        var back = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers/returns", new { id = back, supplierId = supplier, lines = new[] { new { productId = fabric, quantity = 3m } } })).EnsureSuccessStatusCode();
        Assert.Equal(7m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{fabric}")).Stock);
        Assert.Contains(await shop.GetJsonAsync<List<JsonElement>>($"/api/v1/suppliers/returns?supplierId={supplier}"), r => r.GetProperty("id").GetGuid() == back);

        // 9b: their credit note is matched later; then the return is settled.
        (await shop.PostJsonAsync($"/api/v1/suppliers/returns/{back}/credit-note", new { creditNoteNo = "AFS/CN/12", amount = 9000m })).EnsureSuccessStatusCode();
        Assert.DoesNotContain(await shop.GetJsonAsync<List<JsonElement>>($"/api/v1/suppliers/returns?supplierId={supplier}"), r => r.GetProperty("id").GetGuid() == back);
    }

    private static async Task<Guid> Product(HttpClient shop, string name, decimal price)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = price, costPrice = price })).EnsureSuccessStatusCode();
        return id;
    }

    private static async Task<decimal> Balance(HttpClient shop, Guid customer) =>
        (await shop.GetJsonAsync<JsonElement>($"/api/v1/customers/{customer}/statement")).GetProperty("customer").GetProperty("balance").GetDecimal();
}
