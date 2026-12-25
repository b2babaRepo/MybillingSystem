using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class ScheduleXTests(ApiFactory api)
{
    [Fact]
    public async Task A_Schedule_X_medicine_sells_without_the_date_a_prescription_is_filled_once_and_the_drug_keeps_its_own_register_page()
    {
        var (shop, _) = await api.SignUpAsync("Schedule X Store");
        var drug = Guid.CreateVersion7();
        await (await shop.PostJsonAsync("/api/v1/products", new { id = drug, name = "Ketamine inj (test)", unit = "piece", sellingPrice = 100m, schedule = "x" })).ReadAsync<JsonElement>();
        (await shop.PostJsonAsync("/api/v1/stock-movements", new { id = Guid.CreateVersion7(), productId = drug, kind = "purchase", quantity = 10m })).EnsureSuccessStatusCode();
        var rx = new { doctorName = "Dr Mehta", doctorAddress = "MG Road, Pune", doctorRegNo = "MMC 123", patientName = "Asha Patil", patientAddress = "Kothrud", prescribedOn = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd") };
        object Bill(object prescription) => new { id = Guid.CreateVersion7(), lines = new[] { new { productId = drug, quantity = 2m, unitPrice = 100m } }, paidAmount = 200m, paymentMode = "cash", prescription };

        // No date on the prescription: a reminder on the screen, not a stop.
        (await shop.PostJsonAsync("/api/v1/bills", Bill(new { rx.doctorName, rx.doctorAddress, rx.patientName }))).EnsureSuccessStatusCode();

        // Dispensed once; the same prescription again is refused, in any letter case.
        (await shop.PostJsonAsync("/api/v1/bills", Bill(rx))).EnsureSuccessStatusCode();
        var again = await shop.PostJsonAsync("/api/v1/bills", Bill(rx with { doctorName = "DR MEHTA" }));
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);
        Assert.Contains("already dispensed", await again.Content.ReadAsStringAsync());

        // A new prescription (another date) sells.
        (await shop.PostJsonAsync("/api/v1/bills", Bill(rx with { prescribedOn = DateTime.UtcNow.ToString("yyyy-MM-dd") }))).EnsureSuccessStatusCode();

        // Its page: 10 in, then three sales of 2 → 4 left, with the doctor and patient on the sales.
        var pages = await shop.GetJsonAsync<JsonElement>("/api/v1/pharmacy/x-register");
        var page = pages.EnumerateArray().Single();
        var rows = page.GetProperty("rows").EnumerateArray().ToList();
        Assert.Equal(4, rows.Count);
        Assert.Equal(4m, rows[^1].GetProperty("balance").GetDecimal());
        Assert.Equal("Asha Patil", rows[1].GetProperty("patient").GetString());
        Assert.Equal("Dr Mehta", rows[1].GetProperty("doctor").GetString());
    }
}
