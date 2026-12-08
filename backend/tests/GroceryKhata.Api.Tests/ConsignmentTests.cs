using System.Net;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Goods on consignment (sale or return): in stock at once, owed to the supplier only as they sell.</summary>
[Collection(ApiCollection.Name)]
public sealed class ConsignmentTests(ApiFactory api)
{
    [Fact]
    public async Task Only_what_sold_is_owed_and_each_settlement_bills_the_new_sales()
    {
        var shop = await SignUpAsync();
        var kurti = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = kurti, name = "Cotton kurti M", unit = "piece", sellingPrice = 900m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Jaipur Prints" })).EnsureSuccessStatusCode();
        object Purchase(Guid id, decimal paid) => new
        {
            id, supplierId = supplier, billNo = "JP-7", paidAmount = paid, consignment = true,
            lines = new[] { new { productId = kurti, quantity = 10m, unitCost = 500m, gstRate = 5m } },
        };

        // Nothing is paid at once on consignment.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Purchase(Guid.CreateVersion7(), 100m))).StatusCode);
        var lot = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Purchase(lot, 0m))).EnsureSuccessStatusCode();
        async Task<decimal> Owed() => (await shop.GetJsonAsync<List<SupplierDto>>("/api/v1/suppliers")).Single(s => s.Id == supplier).Due;
        Assert.Equal(0m, await Owed());

        object Bill(decimal qty) => new { id = Guid.CreateVersion7(), lines = new[] { new { productId = kurti, quantity = qty, unitPrice = 900m } }, paidAmount = 900m * qty };
        (await shop.PostJsonAsync("/api/v1/bills", Bill(3))).EnsureSuccessStatusCode();

        var row = (await shop.GetJsonAsync<List<ConsignmentDto>>("/api/v1/suppliers/consignment")).Single();
        Assert.Equal((3m, 7m, 525m, 1575m), (row.Lines[0].Sold, row.Lines[0].Left, row.Lines[0].Rate, row.Due));
        Assert.Equal(3675m, row.LeftValue);

        (await shop.PostJsonAsync($"/api/v1/suppliers/purchases/{lot}/settle", new { })).EnsureSuccessStatusCode();
        Assert.Equal(1575m, await Owed());
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/purchases/{lot}/settle", new { })).StatusCode);

        (await shop.PostJsonAsync("/api/v1/bills", Bill(2))).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/purchases/{lot}/settle", new { })).EnsureSuccessStatusCode();
        Assert.Equal(2625m, await Owed());
        Assert.Equal((2625m, 0m), ((await shop.GetJsonAsync<List<ConsignmentDto>>("/api/v1/suppliers/consignment")).Single() is var r ? (r.Settled, r.Due) : default));
    }

    private async Task<HttpClient> SignUpAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = $"Consign {Guid.NewGuid():N}"[..30], fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "clothes" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }
}
