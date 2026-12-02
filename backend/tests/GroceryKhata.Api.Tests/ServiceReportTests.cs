using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Sales split into machines, parts, service and AMC; technician turnaround; warranty found by the buyer's phone.</summary>
[Collection(ApiCollection.Name)]
public sealed class ServiceReportTests(ApiFactory api)
{
    [Fact]
    public async Task The_month_splits_four_ways_and_a_buyers_phone_finds_their_machines()
    {
        var (shop, auth) = await api.SignUpAsync("Maxsell Point");
        var counter = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = counter, name = "Note counter", unit = "piece", sellingPrice = 15_000m, costPrice = 11_000m, tracksSerials = true, warrantyMonths = 12 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/serials/receive", new { productId = counter, serials = new[] { "MX1" } })).EnsureSuccessStatusCode();
        var roller = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = roller, name = "Feed roller", unit = "piece", sellingPrice = 400m, costPrice = 150m, openingStock = 10m })).EnsureSuccessStatusCode();
        var phone = ApiFactory.NewPhone();
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Mehta Petrol Pump", phone })).EnsureSuccessStatusCode();

        // A machine and a part on one bill, a repair job's bill, and an AMC fee.
        (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), customerId = customer, paidAmount = 15_400m, paymentMode = "cash",
            lines = new object[] { new { productId = counter, quantity = 1m, unitPrice = 15_000m }, new { productId = roller, quantity = 1m, unitPrice = 400m } },
            serials = new[] { new { productId = counter, serialNo = "MX1" } },
        })).EnsureSuccessStatusCode();
        var job = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), customerId = customer, title = "Display not working", price = 1_200m })).ReadAsync<JobDetail>();
        (await shop.PutAsJsonAsync($"/api/v1/jobs/{job.Job.Id}/assign", new { userId = auth.User.Id }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/jobs/{job.Job.Id}/deliver", new { billId = Guid.CreateVersion7(), paidAmount = 1_200m, mode = "cash" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/amc", new { id = Guid.CreateVersion7(), customerId = customer, title = "Note counter AMC", months = 12, visits = 4, fee = 3_000m, paidAmount = 3_000m, mode = "cash" }))
            .EnsureSuccessStatusCode();

        var report = await shop.GetJsonAsync<ServiceReportDto>("/api/v1/reports/service");
        var split = report.Split.ToDictionary(p => p.Kind);
        Assert.Equal((15_000m, 4_000m), (split["machines"].Sales, split["machines"].Profit));
        Assert.Equal((400m, 250m), (split["parts"].Sales, split["parts"].Profit));
        Assert.Equal(1_200m, split["service"].Sales);
        Assert.Equal(3_000m, split["amc"].Sales);
        var me = Assert.Single(report.Technicians, t => t.UserId == auth.User.Id);
        Assert.Equal((1, 0), (me.Delivered, me.Open));

        var found = Assert.Single(await shop.GetJsonAsync<List<PhoneWarrantyDto>>($"/api/v1/serials/by-phone?phone={phone[^10..]}"));
        Assert.Equal(("MX1", "Mehta Petrol Pump", true), (found.SerialNo, found.CustomerName, found.InWarranty));
        Assert.Empty(await shop.GetJsonAsync<List<PhoneWarrantyDto>>($"/api/v1/serials/by-phone?phone={ApiFactory.NewPhone()[^10..]}"));
    }
}
