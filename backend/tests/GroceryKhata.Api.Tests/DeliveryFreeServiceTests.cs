using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Farm machines: the handover checklist after sale, free services after sale, and the service flags they raise.</summary>
[Collection(ApiCollection.Name)]
public sealed class DeliveryFreeServiceTests(ApiFactory api)
{
    private sealed record Setup(HttpClient Shop, Guid Product, Guid Customer);

    private static async Task<Setup> ShopAsync(ApiFactory api, string name, int warrantyMonths = 12, int? freeServices = null, int? every = null)
    {
        var (shop, _) = await api.SignUpAsync(name);
        var product = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new
        {
            id = product, name = "Rotavator 6 ft", unit = "piece", sellingPrice = 100000m, openingStock = 3m, tracksSerials = true, warrantyMonths, freeServices, freeServiceEveryDays = every,
        })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/serials/receive", new { productId = product, serials = new[] { "RV1", "RV2" } })).EnsureSuccessStatusCode();
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Ramesh Patel", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        return new Setup(shop, product, customer);
    }

    private static async Task<SerialDto> SellAsync(Setup s, string serial)
    {
        (await s.Shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), customerId = s.Customer, lines = new[] { new { productId = s.Product, quantity = 1m, unitPrice = 100000m } }, paidAmount = 100000m, paymentMode = "cash",
            serials = new[] { new { productId = s.Product, serialNo = serial } },
        })).EnsureSuccessStatusCode();
        return (await s.Shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={s.Product}")).Single(x => x.SerialNo == serial);
    }

    private async Task SqlAsync(string sql)
    {
        await using var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata");
        await db.OpenAsync();
        await new NpgsqlCommand(sql, db).ExecuteNonQueryAsync();
    }

    private static Task<List<ServiceFlag>> FlagsAsync(HttpClient shop) => shop.GetJsonAsync<List<ServiceFlag>>("/api/v1/service/flags");

    [Fact]
    public async Task A_handover_is_recorded_on_a_sold_machine_and_refused_on_one_in_stock()
    {
        var s = await ShopAsync(api, "Kisan Agro Delivery");
        var sold = await SellAsync(s, "RV1");
        var inStock = (await s.Shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={s.Product}")).Single(x => x.SerialNo == "RV2");

        var done = await (await s.Shop.PostJsonAsync($"/api/v1/serials/{sold.Id}/delivery", new { checks = new[] { "test_run", "assembled", "pto" }, note = "Fitted on Mahindra 575" })).ReadAsync<SerialDto>();
        Assert.Equal((DateOnly?)sold.SoldOn, done.DeliveredOn);
        Assert.Equal(["assembled", "test_run", "pto"], done.DeliveryChecks!);
        Assert.Equal("Fitted on Mahindra 575", done.DeliveryNote);

        Assert.Equal(HttpStatusCode.BadRequest, (await s.Shop.PostJsonAsync($"/api/v1/serials/{inStock.Id}/delivery", new { checks = new[] { "oil" } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await s.Shop.PostJsonAsync($"/api/v1/serials/{sold.Id}/delivery", new { checks = new[] { "dance" } })).StatusCode);
    }

    [Fact]
    public async Task A_machine_not_handed_over_in_two_days_is_flagged_until_it_is()
    {
        var s = await ShopAsync(api, "Kisan Agro Undelivered");
        var sold = await SellAsync(s, "RV1");
        Assert.DoesNotContain(await FlagsAsync(s.Shop), f => f.Kind == "delivery_not_done");

        await SqlAsync($"UPDATE product_serials SET sold_on = sold_on - 3 WHERE id = '{sold.Id}'");
        var flag = Assert.Single(await FlagsAsync(s.Shop), f => f.Kind == "delivery_not_done");
        Assert.Equal(3, flag.Days);
        Assert.Contains("Ramesh Patel", flag.Text);

        (await s.Shop.PostJsonAsync($"/api/v1/serials/{sold.Id}/delivery", new { checks = Serials.DeliveryCheckKeys })).EnsureSuccessStatusCode();
        Assert.DoesNotContain(await FlagsAsync(s.Shop), f => f.Kind == "delivery_not_done");
    }

    [Fact]
    public async Task A_free_service_falls_due_and_goes_once_a_job_is_opened_for_it()
    {
        var s = await ShopAsync(api, "Kisan Agro Free Service", freeServices: 2, every: 7);
        var sold = await SellAsync(s, "RV1");
        Assert.Equal((2, 0, 1, sold.SoldOn!.Value.AddDays(7)), (sold.FreeServices, sold.FreeServicesDone, sold.NextFreeServiceNo, sold.NextFreeServiceDue));

        var flag = Assert.Single(await FlagsAsync(s.Shop), f => f.Kind == "free_service_due");
        Assert.Contains("#1", flag.Text);
        Assert.Contains("Ramesh Patel", flag.Text);

        // Free service #3 doesn't exist; #1 is opened as a job with no labour charged.
        Assert.Equal(HttpStatusCode.BadRequest, (await s.Shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title = "Free service", price = 0m, serialNo = "RV1", freeServiceNo = 3 })).StatusCode);
        var job = await (await s.Shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title = "Free service", price = 0m, serialNo = "RV1", freeServiceNo = 1 })).ReadAsync<JobDetail>();
        Assert.Equal(1, job.Job.FreeServiceNo);
        Assert.Equal(HttpStatusCode.BadRequest, (await s.Shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title = "Again", price = 0m, serialNo = "RV1", freeServiceNo = 1 })).StatusCode);

        // #2 is due in 14 days: not yet flagged.
        Assert.DoesNotContain(await FlagsAsync(s.Shop), f => f.Kind == "free_service_due");
        var after = (await s.Shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={s.Product}")).Single(x => x.SerialNo == "RV1");
        Assert.Equal((1, 2), (after.FreeServicesDone, after.NextFreeServiceNo));
    }

    [Fact]
    public async Task A_warranty_ending_within_a_month_is_flagged()
    {
        var s = await ShopAsync(api, "Kisan Agro Warranty End", warrantyMonths: 1);
        await SellAsync(s, "RV1");
        var flag = Assert.Single(await FlagsAsync(s.Shop), f => f.Kind == "warranty_ending");
        Assert.InRange(flag.Days, 26, 30);

        var longer = await ShopAsync(api, "Kisan Agro Warranty Long");
        await SellAsync(longer, "RV1");
        Assert.DoesNotContain(await FlagsAsync(longer.Shop), f => f.Kind == "warranty_ending");
    }
}
