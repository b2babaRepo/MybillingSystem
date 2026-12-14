using Microsoft.Extensions.DependencyInjection;
using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class CustomerMergeTests(ApiFactory api)
{
    [Fact]
    public async Task Merging_a_duplicate_moves_its_bills_and_udhaar_and_removes_it()
    {
        var (shop, _) = await api.SignUpAsync("Merge Store");
        var rice = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = rice, name = "Rice", unit = "kg", sellingPrice = 50m, costPrice = 40m, openingStock = 100m })).EnsureSuccessStatusCode();
        var ramesh = await KhataTests.CreateCustomerAsync(shop, "Ramesh");
        var rameshBhai = await KhataTests.CreateCustomerAsync(shop, "Ramesh bhai");

        // ₹300 udhaar on one, a ₹200 bill on khata on the other.
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = ramesh, type = "credit", amount = 300m })).EnsureSuccessStatusCode();
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = rameshBhai, paidAmount = 0m, paymentMode = "cash",
            lines = new[] { new { productId = rice, quantity = 4m, unitPrice = 50m } } })).ReadAsync<BillDto>();

        // Not without typing MERGE, and never into itself.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/customers/{rameshBhai}/merge", new { intoId = ramesh, confirm = "yes" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/customers/{ramesh}/merge", new { intoId = ramesh, confirm = "MERGE" })).StatusCode);

        (await shop.PostJsonAsync($"/api/v1/customers/{rameshBhai}/merge", new { intoId = ramesh, confirm = "MERGE" })).EnsureSuccessStatusCode();

        var moved = await shop.GetJsonAsync<BillView>($"/api/v1/bills/{bill.Id}");
        Assert.Equal(ramesh, moved.Bill.CustomerId);
        var sheet = await shop.GetJsonAsync<BalanceSheetDto>("/api/v1/reports/balance-sheet");
        Assert.Equal((500m, 1), (sheet.CustomersOwe, sheet.CustomersOwing));
    }

    [Fact]
    public async Task Every_customer_link_in_the_model_is_found()
    {
        using var scope = api.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GroceryKhata.Api.Persistence.AppDbContext>();
        var columns = CustomerMerge.CustomerColumns(db.Model).ToList();
        Assert.Contains(columns, c => c.Table.Contains("bills") && c.Column == "customer_id");
        Assert.Contains(columns, c => c.Table.Contains("ledger_entries"));
        Assert.True(columns.Count >= 25, $"only {columns.Count} found");
    }
}
