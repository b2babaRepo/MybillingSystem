using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>The charges ledger: freight and packing on sale bills against transport and hamali paid on purchases.</summary>
[Collection(ApiCollection.Name)]
public sealed class ChargesLedgerTests(ApiFactory api)
{
    [Fact]
    public async Task Charges_from_sale_and_supplier_bills_are_listed_and_totalled_leaving_out_cancelled_bills()
    {
        var (shop, _) = await api.SignUpGstAsync("Charges Store");
        var tiles = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = tiles, name = "Floor tiles", unit = "box", sellingPrice = 1000m, costPrice = 700m, openingStock = 50m })).EnsureSuccessStatusCode();
        var customer = await KhataTests.CreateCustomerAsync(shop, "Gupta");
        object Sale(decimal freight) => new
        {
            id = Guid.CreateVersion7(), customerId = customer, paidAmount = 0m, lines = new[] { new { productId = tiles, quantity = 1m, unitPrice = 1000m } },
            charges = new object[] { new { kind = "freight", amount = freight }, new { kind = "packing", amount = 50m }, new { kind = "other", amount = 20m, name = "Unloading" } },
        };
        (await shop.PostJsonAsync("/api/v1/bills", Sale(300m))).EnsureSuccessStatusCode();
        var cancelled = await (await shop.PostJsonAsync("/api/v1/bills", Sale(999m))).ReadAsync<BillDto>();
        (await shop.PostJsonAsync($"/api/v1/bills/{cancelled.Id}/cancel", new { reason = "Wrong" })).EnsureSuccessStatusCode();

        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Tile Depot" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, billNo = "TD-1", paidAmount = 0m,
            lines = new object[] { new { productId = tiles, quantity = 10m, unitCost = 700m } },
            charges = new object[] { new { label = "Lorry freight", amount = 400m }, new { label = "Hamali", amount = 100m } },
        })).EnsureSuccessStatusCode();

        var ledger = await shop.GetJsonAsync<ChargesLedgerDto>("/api/v1/reports/charges");
        Assert.Equal((370m, 500m), (ledger.Collected, ledger.Paid));
        Assert.Equal(5, ledger.Lines.Count);
        Assert.Contains(ledger.Lines, l => l is { Side: "sale", Name: "Unloading", Amount: 20m });
        Assert.Contains(ledger.Lines, l => l is { Side: "sale", Name: "Freight", Amount: 300m, Party: "Gupta", DocType: "bill" });
        Assert.Contains(ledger.Lines, l => l is { Side: "purchase", Name: "Hamali", Party: "Tile Depot", Doc: "TD-1" });
        Assert.Contains(ledger.Totals, t => t is { Side: "sale", Name: "Packing", Amount: 50m, Count: 1 });
    }
}
