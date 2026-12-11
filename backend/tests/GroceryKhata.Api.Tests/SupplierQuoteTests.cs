using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// BUSY case 6 (webinar 22:38–25:15): Rupesh Auto Parts quotes oil filter, brake pads and engine oil; a second supplier
/// quotes too; each item shows both, cheapest valid one marked; nothing ordered, nothing owed.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class SupplierQuoteTests(ApiFactory api)
{
    [Fact]
    public async Task Rates_from_two_suppliers_compare_by_item()
    {
        var (shop, _) = await api.SignUpAsync("Auto Spares");
        Guid P(string _) => Guid.CreateVersion7();
        var (filter, pads, oil) = (P("filter"), P("pads"), P("oil"));
        foreach (var (id, name) in new[] { (filter, "Oil Filter"), (pads, "Brake Pads"), (oil, "Engine Oil 1L") })
        {
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = 900m })).EnsureSuccessStatusCode();
        }

        var rupesh = Guid.CreateVersion7();
        var other = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = rupesh, name = "Rupesh Auto Parts" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = other, name = "Sharma Motors" })).EnsureSuccessStatusCode();

        var quote = new { id = Guid.CreateVersion7(), supplierId = rupesh, lines = new[] { new { productId = filter, rate = 180m }, new { productId = pads, rate = 650m }, new { productId = oil, rate = 420m } } };
        (await shop.PostJsonAsync("/api/v1/suppliers/quotes", quote)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/quotes", quote)).EnsureSuccessStatusCode(); // sent twice: kept once
        (await shop.PostJsonAsync("/api/v1/suppliers/quotes", new { id = Guid.CreateVersion7(), supplierId = other, lines = new[] { new { productId = pads, rate = 610m } } })).EnsureSuccessStatusCode();

        var compare = await shop.GetJsonAsync<List<QuoteComparison>>("/api/v1/suppliers/quotes/compare");
        Assert.Equal(3, compare.Count);
        var brake = Assert.Single(compare, c => c.Item == "Brake Pads");
        Assert.Equal([("Sharma Motors", 610m, true), ("Rupesh Auto Parts", 650m, false)], brake.Rates.Select(r => (r.Supplier, r.Rate, r.Best)).ToList());
        Assert.Single(Assert.Single(compare, c => c.Item == "Oil Filter").Rates);

        // A quote can't be for nothing.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/suppliers/quotes", new { id = Guid.CreateVersion7(), supplierId = rupesh, lines = Array.Empty<object>() })).StatusCode);
    }
}
