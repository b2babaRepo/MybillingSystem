using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class PharmaPurchaseTests(ApiFactory api)
{
    [Fact]
    public async Task Opening_stock_goes_in_batch_by_batch_and_purchases_take_two_discounts_and_a_new_sale_rate()
    {
        var (shop, _) = await api.SignUpAsync("Pharma P1 Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Paracetamol 650", unit = "strip", sellingPrice = 30m })).EnsureSuccessStatusCode();
        var expiry = DateTime.UtcNow.AddYears(1).ToString("yyyy-MM");

        // Day one: the shelf goes in batch by batch, as opening stock (not a purchase).
        (await shop.PostJsonAsync($"/api/v1/products/{med}/batches", new { id = Guid.CreateVersion7(), batchNo = "op1", expiryMonth = expiry, mrp = 32m, costPrice = 20m, quantity = 10m, opening = true })).EnsureSuccessStatusCode();
        var batches = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{med}/batches");
        Assert.Contains("OP1", batches.GetRawText());
        Assert.Equal(10m, (await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{med}")).GetProperty("stock").GetDecimal());

        // A distributor with a drug licence; the licence comes back on the supplier.
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Shiv Pharma" })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/suppliers/{supplier}", new { id = supplier, name = "Shiv Pharma", drugLicence = "dl-20b-123", drugLicenceExpiry = "2027-03-31" })).EnsureSuccessStatusCode();
        var detail = await shop.GetJsonAsync<JsonElement>($"/api/v1/suppliers/{supplier}");
        Assert.Contains("DL-20B-123", detail.GetRawText());
        Assert.Contains("2027-03-31", detail.GetRawText());
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("supplier").GetProperty("drugLicenceCheckedOn").ValueKind);

        // The owner looked it up on ONDLS and ticked it: today is kept. A new number clears it.
        (await shop.PutJsonAsync($"/api/v1/suppliers/{supplier}", new { id = supplier, name = "Shiv Pharma", licenceChecked = true })).EnsureSuccessStatusCode();
        detail = await shop.GetJsonAsync<JsonElement>($"/api/v1/suppliers/{supplier}");
        Assert.NotEqual(JsonValueKind.Null, detail.GetProperty("supplier").GetProperty("drugLicenceCheckedOn").ValueKind);
        (await shop.PutJsonAsync($"/api/v1/suppliers/{supplier}", new { id = supplier, name = "Shiv Pharma", drugLicence = "DL-21B-999" })).EnsureSuccessStatusCode();
        detail = await shop.GetJsonAsync<JsonElement>($"/api/v1/suppliers/{supplier}");
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("supplier").GetProperty("drugLicenceCheckedOn").ValueKind);

        // 10% then 5% is 14.5% off: 10 × ₹100 → ₹855 taxable. The new sale rate goes on the item.
        var purchase = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = purchase, supplierId = supplier, paidAmount = 0m,
            lines = new[] { new { productId = med, quantity = 10m, unitCost = 100m, freeQuantity = 1m, discountPercent = 10m, discount2Percent = 5m, batchNo = "P2", expiryMonth = expiry, mrp = 150m, saleRate = 140m } } })).EnsureSuccessStatusCode();
        var bill = await shop.GetJsonAsync<JsonElement>($"/api/v1/suppliers/purchases/{purchase}");
        Assert.Contains("855", bill.GetRawText());
        Assert.Contains("14.5", bill.GetRawText());
        var item = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{med}");
        Assert.Equal(140m, item.GetProperty("sellingPrice").GetDecimal());
        Assert.Equal(21m, item.GetProperty("stock").GetDecimal());
    }
}
