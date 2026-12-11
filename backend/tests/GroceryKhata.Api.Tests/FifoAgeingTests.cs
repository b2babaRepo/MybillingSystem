using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>Stock ageing, first in first out: what is held is the newest lots, each aged by its own day.</summary>
[Collection(ApiCollection.Name)]
public sealed class FifoAgeingTests(ApiFactory api)
{
    [Fact]
    public async Task A_restock_ages_only_its_own_units_and_the_rest_keep_their_old_date()
    {
        var (shop, auth) = await api.SignUpGstAsync("Fifo Store");
        var oil = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = oil, name = "Mustard oil", unit = "litre", sellingPrice = 200m, costPrice = 100m, openingStock = 0m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Oil Mill" })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        object Bill(decimal qty, DateOnly day) => new { id = Guid.CreateVersion7(), supplierId = supplier, billNo = $"OM-{qty}", paidAmount = 0m, billDate = day, lines = new[] { new { productId = oil, quantity = qty, unitCost = 100m } } };
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Bill(40m, today))).EnsureSuccessStatusCode();
        // That lot came in 75 days ago.
        using (var scope = api.Services.CreateScope())
        {
            scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(auth.ShopId!.Value);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.StockMovements.Where(m => m.ProductId == oil && m.Kind == StockMovementKind.Purchase)
                .ExecuteUpdateAsync(x => x.SetProperty(m => m.OccurredAt, m => m.OccurredAt.AddDays(-75)));
        }

        (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), paidAmount = 6000m, paymentMode = "cash", lines = new[] { new { productId = oil, quantity = 30m, unitPrice = 200m } },
        })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Bill(10m, today))).EnsureSuccessStatusCode();

        // 20 held: the 10 that came today and 10 left of the lot from 75 days ago.
        var health = await shop.GetJsonAsync<StockHealthDto>("/api/v1/reports/stock-health");
        var bucket = health.Ageing.ToDictionary(a => a.Label);
        Assert.Equal((1000m, 0m, 1000m, 0m), (bucket["0-30"].Value, bucket["31-60"].Value, bucket["61-90"].Value, bucket["90+"].Value));
        Assert.InRange(health.Items.Single(i => i.ProductId == oil).OldestDays ?? 0, 74, 76);
    }
}
