using System.Net;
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

    [Fact]
    public async Task A_machine_back_within_a_month_counts_against_the_technician_and_a_late_contract_visit_is_listed()
    {
        var (shop, auth) = await api.SignUpAsync("Note Tech Services");
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "SBI Station Road", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();

        // Repaired and handed back, then the same machine in again a few days later: one repeat visit for that technician.
        var first = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), customerId = customer, title = "Counts wrong", price = 800m, serialNo = "NC-77" })).ReadAsync<JobDetail>();
        (await shop.PutAsJsonAsync($"/api/v1/jobs/{first.Job.Id}/assign", new { userId = auth.User.Id }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/jobs/{first.Job.Id}/deliver", new { billId = Guid.CreateVersion7(), paidAmount = 800m, mode = "cash" })).EnsureSuccessStatusCode();
        var other = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), customerId = customer, title = "Jams", price = 500m, serialNo = "NC-12" })).ReadAsync<JobDetail>();
        (await shop.PutAsJsonAsync($"/api/v1/jobs/{other.Job.Id}/assign", new { userId = auth.User.Id }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/jobs/{other.Job.Id}/deliver", new { billId = Guid.CreateVersion7(), paidAmount = 500m, mode = "cash" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), customerId = customer, title = "Counts wrong again", price = 0m, serialNo = " nc-77 " })).EnsureSuccessStatusCode();

        // A year's contract with 4 visits, begun 100 days ago: the first visit was due on day 72 and nobody went.
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var amc = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/amc", new { id = amc, customerId = customer, title = "Note counter AMC", serialNo = "NC-77", startOn = today.AddDays(-100), months = 12, visits = 4, fee = 4_000m, paidAmount = 4_000m, mode = "cash" }))
            .EnsureSuccessStatusCode();

        var report = await shop.GetJsonAsync<ServiceReportDto>("/api/v1/reports/service");
        var me = Assert.Single(report.Technicians, t => t.UserId == auth.User.Id);
        Assert.Equal((2, 1), (me.Delivered, me.CameBack));
        var late = Assert.Single(report.Amc!.Overdue);
        Assert.Equal(("SBI Station Road", 1, 4), (late.CustomerName, late.Visit, late.Visits));
        Assert.True(late.DueOn < today);

        // The visit is opened: nothing is late now, and it counts as done.
        (await shop.PostJsonAsync($"/api/v1/amc/{amc}/visit", new { jobId = Guid.CreateVersion7() })).EnsureSuccessStatusCode();
        report = await shop.GetJsonAsync<ServiceReportDto>("/api/v1/reports/service");
        Assert.Empty(report.Amc!.Overdue);
        Assert.Equal(1, report.Amc.Done);
    }

    [Fact]
    public async Task A_rewound_motor_keeps_its_HP_and_copper_and_the_next_one_of_that_HP_sees_the_last_price()
    {
        var (shop, _) = await api.SignUpAsync("Shree Motor Winding");
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Patel Farm", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();

        var first = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), customerId = customer, title = "Submersible motor rewinding", price = 3_200m, serialNo = "SM-5501" })).ReadAsync<JobDetail>();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/jobs/{first.Job.Id}/rewinding", new { hp = 0m }, ApiFactory.Json)).StatusCode);
        var wound = await (await shop.PutAsJsonAsync($"/api/v1/jobs/{first.Job.Id}/rewinding", new { hp = 5m, wireGauge = " 22 SWG ", copperKg = 2.4m }, ApiFactory.Json)).ReadAsync<JobDetail>();
        Assert.Equal((5m, "22 SWG", 2.4m), (wound.Job.RewindHp!.Value, wound.Job.WireGauge, wound.Job.CopperKg!.Value));
        (await shop.PostJsonAsync($"/api/v1/jobs/{first.Job.Id}/deliver", new { billId = Guid.CreateVersion7(), paidAmount = 0m, mode = "cash" })).EnsureSuccessStatusCode();

        // The next 5 HP motor: the shop's last price for one is there to go by; a 3 HP one has none yet.
        var rate = Assert.Single(await shop.GetJsonAsync<List<RewindRateDto>>("/api/v1/jobs/rewinding-rates?hp=5"));
        Assert.Equal((first.Job.Number, 3_200m, 2.4m), (rate.Number, rate.Price, rate.CopperKg!.Value));
        Assert.Empty(await shop.GetJsonAsync<List<RewindRateDto>>("/api/v1/jobs/rewinding-rates?hp=3"));

        // The same motor back a week later: the new job says which job it came back from.
        var again = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), customerId = customer, title = "Motor trips again", price = 0m, serialNo = "sm-5501" })).ReadAsync<JobDetail>();
        Assert.Equal((first.Job.Number, 0), (again.Job.BackAfterNumber!.Value, again.Job.BackAfterDays!.Value));
        var other = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), customerId = customer, title = "Another motor", price = 500m, serialNo = "SM-9000" })).ReadAsync<JobDetail>();
        Assert.Null(other.Job.BackAfterNumber);
    }
}
