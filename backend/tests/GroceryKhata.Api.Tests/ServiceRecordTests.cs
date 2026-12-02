using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// A machine's warranty from sale to repair: installation date, the checks when it comes back, parts fitted with their
/// serials and warranty, the old part going back to the company, the company claim, and the machine's whole history.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class ServiceRecordTests(ApiFactory api)
{
    [Fact]
    public async Task A_warranty_claim_is_checked_decided_repaired_and_shows_in_the_machines_history()
    {
        var (shop, _) = await api.SignUpAsync("Kores Cash Systems");
        var counter = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = counter, name = "Note counting machine", unit = "piece", sellingPrice = 18_000m, tracksSerials = true, warrantyMonths = 12 })).EnsureSuccessStatusCode();
        var sensor = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = sensor, name = "UV sensor", unit = "piece", sellingPrice = 900m, costPrice = 500m, openingStock = 5m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Kores India" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, billNo = "KI/88", paidAmount = 0m,
            lines = new[] { new { productId = counter, quantity = 1m, unitCost = 12_000m, serials = new[] { "KNC0001" } } } })).EnsureSuccessStatusCode();
        var buyerPhone = ApiFactory.NewPhone();
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Shah Jewellers", phone = buyerPhone })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), customerId = customer, lines = new[] { new { productId = counter, quantity = 1m, unitPrice = 18_000m } }, paidAmount = 18_000m, paymentMode = "cash",
            serials = new[] { new { productId = counter, serialNo = "KNC0001" } },
        })).EnsureSuccessStatusCode();
        var unit = Assert.Single(await shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={counter}"));

        // Installed today: the warranty runs a year from today.
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        (await shop.PostJsonAsync($"/api/v1/serials/{unit.Id}/installed", new { installedOn = today, startWarranty = true })).EnsureSuccessStatusCode();
        Assert.Equal(today.AddMonths(12).AddDays(-1), (await shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={counter}")).Single().WarrantyUntil);

        // It comes back. With nothing checked yet the app suggests warranty (sold here, in warranty).
        var job = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title = "Not counting", price = 0m, serialNo = "KNC0001", complaint = "Rejects good notes" })).ReadAsync<JobDetail>();
        var jobId = job.Job.Id;
        Assert.Equal(IntakeDecision.Warranty, (await shop.GetJsonAsync<IntakeDto>($"/api/v1/jobs/{jobId}/intake")).Suggested);

        // Seal broken and brought by someone else: suggests void; refusing needs a reason.
        object Checks(IntakeDecision? decision, string? reason) => new
        {
            sealIntact = false, stickerIntact = true, physicalDamage = false, liquidDamage = false, burnMarks = false, openedElsewhere = false,
            broughtByPhone = ApiFactory.NewPhone(), decision, decisionReason = reason,
        };
        var checkedIn = await (await shop.PutAsJsonAsync($"/api/v1/jobs/{jobId}/intake", Checks(null, null), ApiFactory.Json)).ReadAsync<IntakeDto>();
        Assert.Equal((IntakeDecision.Void, false), (checkedIn.Suggested, checkedIn.BuyerMatched!.Value));
        Assert.Contains(checkedIn.Reasons, r => r.Contains("seal broken"));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/jobs/{jobId}/intake", Checks(IntakeDecision.Void, null), ApiFactory.Json)).StatusCode);

        // The buyer's own phone matches; the owner still decides it's free under warranty.
        var decided = await (await shop.PutAsJsonAsync($"/api/v1/jobs/{jobId}/intake", new
        {
            sealIntact = true, stickerIntact = true, physicalDamage = false, liquidDamage = false, burnMarks = false, openedElsewhere = false,
            broughtByPhone = buyerPhone, decision = "warranty", decisionReason = (string?)null,
        }, ApiFactory.Json)).ReadAsync<IntakeDto>();
        Assert.Equal((true, IntakeDecision.Warranty), (decided.BuyerMatched!.Value, decided.Decision!.Value));

        // A photo at arrival (up to 4).
        const string png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
        Assert.Single((await (await shop.PostJsonAsync($"/api/v1/jobs/{jobId}/intake/photos", new { dataUrl = png })).ReadAsync<IntakeDto>()).Photos);

        // A sensor fitted: its serial, the old one's, 3 months' warranty on it, and the company wants the old one back.
        var part = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/jobs/{jobId}/material", new { id = part, productId = sensor, quantity = 1m, newPartSerial = "uv-778", oldPartSerial = "UV-102", partWarrantyMonths = 3, returnOldPart = true }))
            .EnsureSuccessStatusCode();
        var line = (await shop.GetJsonAsync<JobDetail>($"/api/v1/jobs/{jobId}")).Entries.Single(e => e.Id == part);
        Assert.Equal(("UV-778", "UV-102", OldPartStatus.AwaitingReturn, today.AddMonths(3).AddDays(-1)), (line.NewPartSerial, line.OldPartSerial, line.OldPartStatus, line.PartWarrantyUntil!.Value));
        Assert.Single(await shop.GetJsonAsync<List<OldPartDto>>("/api/v1/jobs/old-parts"));
        (await shop.PostJsonAsync($"/api/v1/jobs/{jobId}/parts/{part}/old-part", new { status = "credit_received" })).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<OldPartDto>>("/api/v1/jobs/old-parts"));

        // The claim on the company is linked to the machine.
        (await shop.PostJsonAsync("/api/v1/claims", new { id = Guid.CreateVersion7(), supplierId = supplier, jobId, labour = 300m })).EnsureSuccessStatusCode();

        // A status only with a reason; in stock / sold can't be set by hand.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/serials/{unit.Id}/status", new { status = "defective" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/serials/{unit.Id}/status", new { status = "in_stock", note = "x" })).StatusCode);

        var history = await shop.GetJsonAsync<List<HistoryItem>>($"/api/v1/serials/{unit.Id}/history");
        Assert.Equal(["received", "sold", "installed", "job", "claim"], history.Select(h => h.Kind));
        Assert.Contains("Kores India", history[0].Title);
        Assert.Contains("UV-778", history.Single(h => h.Kind == "job").Detail);
        Assert.Contains("Warranty", history.Single(h => h.Kind == "job").Detail);
    }
}
