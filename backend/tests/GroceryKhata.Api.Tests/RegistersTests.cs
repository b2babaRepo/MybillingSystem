using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Sales, purchase and godown-move registers for any dates, each with its item lines, cancelled ones left out.</summary>
[Collection(ApiCollection.Name)]
public sealed class RegistersTests(ApiFactory api)
{
    [Fact]
    public async Task Each_register_lists_its_documents_with_their_items()
    {
        var (shop, _) = await api.SignUpGstAsync("Register Store");
        var rice = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = rice, name = "Rice", unit = "kg", sellingPrice = 50m, costPrice = 40m, openingStock = 100m })).EnsureSuccessStatusCode();
        object Sale() => new { id = Guid.CreateVersion7(), paidAmount = 500m, paymentMode = "cash", lines = new[] { new { productId = rice, quantity = 10m, unitPrice = 50m } } };
        (await shop.PostJsonAsync("/api/v1/bills", Sale())).EnsureSuccessStatusCode();
        var cancelled = await (await shop.PostJsonAsync("/api/v1/bills", Sale())).ReadAsync<BillDto>();
        (await shop.PostJsonAsync($"/api/v1/bills/{cancelled.Id}/cancel", new { reason = "Wrong" })).EnsureSuccessStatusCode();

        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Mandi Traders" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, billNo = "MT-1", paidAmount = 0m, lines = new object[] { new { productId = rice, quantity = 20m, unitCost = 40m } },
        })).EnsureSuccessStatusCode();

        var back = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/godowns", new { id = back, name = "Back room" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/godowns/transfers", new { id = Guid.CreateVersion7(), fromGodownId = (Guid?)null, toGodownId = back, lines = new[] { new { productId = rice, quantity = 30m } } })).EnsureSuccessStatusCode();

        var sales = await shop.GetJsonAsync<RegisterDto>("/api/v1/reports/register?kind=sale");
        var bill = Assert.Single(sales.Rows);
        Assert.Equal((500m, "Rice", 10m), (sales.Total, bill.Items.Single().Name, bill.Items.Single().Quantity));

        var bought = await shop.GetJsonAsync<RegisterDto>("/api/v1/reports/register?kind=purchase");
        Assert.Equal(("MT-1", "Mandi Traders", 800m), (bought.Rows.Single().Doc, bought.Rows.Single().Party, bought.Rows.Single().Items.Single().Amount));

        var moves = await shop.GetJsonAsync<RegisterDto>("/api/v1/reports/register?kind=transfer");
        Assert.Equal(("Shop → Back room", 30m), (moves.Rows.Single().Party, moves.Quantity));
    }
}
