using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>The credit limit a supplier gives: a purchase past it is saved, with a warning.</summary>
[Collection(ApiCollection.Name)]
public sealed class SupplierCreditLimitTests(ApiFactory api)
{
    [Fact]
    public async Task A_credit_purchase_past_the_suppliers_limit_is_saved_and_flagged()
    {
        var (shop, _) = await api.SignUpAsync("Limit Store");
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Sugar", unit = "kg", sellingPrice = 45m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Jain Traders" })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/suppliers/{supplier}", new { id = supplier, name = "Jain Traders", creditLimit = 5000m })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/suppliers/{supplier}", new { id = supplier, name = "Jain Traders", creditLimit = -1m })).StatusCode);

        async Task<JsonElement> Buy(decimal kg) => await (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m, lines = new[] { new { productId = item, quantity = kg, unitCost = 40m } },
        })).ReadAsync<JsonElement>();

        Assert.Equal(JsonValueKind.Null, (await Buy(100m)).GetProperty("overCreditLimit").ValueKind); // ₹4,000 owed
        var over = (await Buy(50m)).GetProperty("overCreditLimit"); // ₹6,000 owed
        Assert.Equal((5000m, 6000m), (over.GetProperty("limit").GetDecimal(), over.GetProperty("owed").GetDecimal()));
        var list = await shop.GetJsonAsync<List<SupplierDto>>("/api/v1/suppliers");
        Assert.Equal(5000m, list.Single(s => s.Id == supplier).CreditLimit);
    }
}
