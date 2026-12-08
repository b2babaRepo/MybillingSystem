using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>The brand / company on an item: brand-wise sales, stock and dead stock, and brand schemes counting by it.</summary>
[Collection(ApiCollection.Name)]
public sealed class BrandTests(ApiFactory api)
{
    [Fact]
    public async Task Sales_stock_and_dead_stock_add_up_by_brand()
    {
        var shop = await SignUpAsync();
        async Task<Guid> Item(string name, string? brand, decimal price, decimal cost, decimal stock)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = price, costPrice = cost, openingStock = stock, manufacturer = brand })).EnsureSuccessStatusCode();
            return id;
        }

        var pipe = await Item("CPVC pipe 1 inch", "Supreme", 340m, 220m, 50m);
        await Item("CPVC elbow 1 inch", "supreme ", 30m, 15m, 20m);
        var tap = await Item("Pillar tap", "Jaquar", 1500m, 1000m, 4m);
        await Item("Loose nails 1 kg", null, 120m, 80m, 10m);
        object Bill(Guid p, decimal q, decimal price) => new { id = Guid.CreateVersion7(), lines = new[] { new { productId = p, quantity = q, unitPrice = price } }, paidAmount = q * price };
        (await shop.PostJsonAsync("/api/v1/bills", Bill(pipe, 10, 340m))).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", Bill(tap, 1, 1500m))).EnsureSuccessStatusCode();

        var rows = await shop.GetJsonAsync<List<BrandSales>>("/api/v1/reports/brands");
        // Spellings that differ only in case and spaces are one brand; most sales first, the no-brand row last.
        Assert.Equal(new string?[] { "Supreme", "Jaquar", null }, rows.Select(r => r.Brand).ToArray());
        var supreme = rows.Single(r => r.Brand == "Supreme");
        Assert.Equal((2, 3400m, 10m, 40 * 220m + 20 * 15m), (supreme.Items, supreme.Sales, supreme.UnitsSold, supreme.StockValue));
        // The elbow is in stock and never sold: dead. The pipe sold, so it isn't.
        Assert.Equal((1, 300m), (supreme.DeadItems, supreme.DeadValue));
        Assert.Equal((1, 0), (rows.Single(r => r.Brand == "Jaquar").Items, rows.Single(r => r.Brand == "Jaquar").DeadItems));
    }

    [Fact]
    public async Task A_brand_scheme_counts_items_by_their_brand_and_falls_back_to_the_name()
    {
        var shop = await SignUpAsync();
        async Task<Guid> Item(string name, string? brand)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = 500m, manufacturer = brand })).EnsureSuccessStatusCode();
            return id;
        }

        var tank = await Item("Water tank 500 L", "Supreme Industries");
        var named = await Item("Supreme ball valve", null);
        var other = await Item("Supreme look-alike valve", "Local");
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Pipe distributor" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, billNo = "D-1", paidAmount = 0m,
            lines = new[] { new { productId = tank, quantity = 2m, unitCost = 3000m }, new { productId = named, quantity = 10m, unitCost = 100m }, new { productId = other, quantity = 5m, unitCost = 100m } },
        })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        (await shop.PostJsonAsync("/api/v1/brand-schemes", new { id = Guid.CreateVersion7(), name = "Supreme Q4", brand = "Supreme", from = today.AddDays(-5), to = today.AddDays(5), basis = "value", target = 10000m, rebatePercent = 2m })).EnsureSuccessStatusCode();

        var scheme = (await shop.GetJsonAsync<List<BrandSchemeDto>>("/api/v1/brand-schemes")).Single();
        // The tank by its brand, the valve with no brand by its name; the "Local" one is not Supreme's, whatever its name says.
        Assert.Equal(7000m, scheme.BoughtValue);
    }

    private async Task<HttpClient> SignUpAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = $"Brand {Guid.NewGuid():N}"[..30], fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "hardware" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }
}
