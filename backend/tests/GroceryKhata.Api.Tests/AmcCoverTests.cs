using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>AMC cover: comprehensive (parts free) or labour only (parts billed); and RBI accuracy checks on bank note machines.</summary>
[Collection(ApiCollection.Name)]
public sealed class AmcCoverTests(ApiFactory api)
{
    private async Task<(HttpClient Shop, Guid Customer, Guid Part)> ShopAsync()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Bank-tech Services", fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type = "sales_service" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "SBI Main Branch", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        var part = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = part, name = "Feed roller", unit = "piece", sellingPrice = 450m, costPrice = 150m, openingStock = 10m })).EnsureSuccessStatusCode();
        return (shop, customer, part);
    }

    private static async Task<JobDto> VisitWithPartAsync(HttpClient shop, Guid amcId, Guid part)
    {
        var jobId = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/amc/{amcId}/visit", new { jobId })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/jobs/{jobId}/material", new { id = Guid.CreateVersion7(), productId = part, quantity = 2m })).EnsureSuccessStatusCode();
        return (await (await shop.PostJsonAsync($"/api/v1/jobs/{jobId}/deliver", new { billId = Guid.CreateVersion7(), paidAmount = 0m })).ReadAsync<JobDetail>()).Job;
    }

    [Fact]
    public async Task A_labour_only_visit_bills_the_parts_and_a_comprehensive_one_closes_free()
    {
        var (shop, customer, part) = await ShopAsync();
        object Contract(string cover) => new { id = Guid.CreateVersion7(), customerId = customer, title = "Note counter", months = 12, visits = 4, fee = 6000m, paidAmount = 6000m, mode = "cash", cover };

        var labour = await (await shop.PostJsonAsync("/api/v1/amc", Contract("labour_only"))).ReadAsync<AmcDto>();
        Assert.Equal(AmcCover.LabourOnly, labour.Cover);
        var billed = await VisitWithPartAsync(shop, labour.Id, part);
        Assert.Equal(JobStatus.Delivered, billed.Status);
        Assert.Equal(900m, (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billed.BillId}")).Bill.Total);

        var full = await (await shop.PostJsonAsync("/api/v1/amc", Contract("comprehensive"))).ReadAsync<AmcDto>();
        var free = await VisitWithPartAsync(shop, full.Id, part);
        Assert.Equal((JobStatus.Delivered, (Guid?)null), (free.Status, free.BillId));
    }

    [Fact]
    public async Task An_rbi_accuracy_check_passes_only_with_no_miscount_and_every_fake_caught()
    {
        var (shop, customer, _) = await ShopAsync();
        var amc = await (await shop.PostJsonAsync("/api/v1/amc", new
        {
            id = Guid.CreateVersion7(), customerId = customer, title = "Note sorter NS-100", months = 12, visits = 4, fee = 12000m, paidAmount = 0m, accuracyChecks = true,
        })).ReadAsync<AmcDto>();
        Assert.True(amc.AccuracyChecks);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/amc/{amc.Id}/checks", new { id = Guid.CreateVersion7(), notesRun = 100, countErrors = 0, fakesRun = 5, fakesCaught = 6 })).StatusCode);
        var failed = await (await shop.PostJsonAsync($"/api/v1/amc/{amc.Id}/checks", new { id = Guid.CreateVersion7(), notesRun = 100, countErrors = 0, fakesRun = 5, fakesCaught = 4 })).ReadAsync<AccuracyCheckDto>();
        Assert.False(failed.Passed);
        var passed = await (await shop.PostJsonAsync($"/api/v1/amc/{amc.Id}/checks", new { id = Guid.CreateVersion7(), notesRun = 200, countErrors = 0, fakesRun = 5, fakesCaught = 5, note = "Sensors cleaned" })).ReadAsync<AccuracyCheckDto>();
        Assert.True(passed.Passed);

        var listed = (await shop.GetJsonAsync<List<AmcDto>>("/api/v1/amc")).Single(a => a.Id == amc.Id);
        Assert.Equal(true, listed.LastCheckPassed);
        Assert.Equal(2, (await shop.GetJsonAsync<List<AccuracyCheckDto>>($"/api/v1/amc/{amc.Id}/checks")).Count);
    }
}
