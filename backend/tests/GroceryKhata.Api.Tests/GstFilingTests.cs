using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// From the BUSY GSTR-1 dashboard review: a month marked filed with its ARN; a bill of that month cancelled afterwards is
/// counted as a change needing an amendment; a month can't be marked before it starts; undo clears it.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class GstFilingTests(ApiFactory api)
{
    [Fact]
    public async Task Filed_month_counts_bills_changed_after_filing()
    {
        var (shop, _) = await api.SignUpAsync("GST Kirana");
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill, paidAmount = 100m, lines = new[] { new { name = "Sugar", quantity = 1m, unit = "kg", unitPrice = 100m } } })).EnsureSuccessStatusCode();
        var month = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(5.5)).ToString("yyyy-MM");

        var filed = await (await shop.PostJsonAsync("/api/v1/gst/filings", new { month, arn = "aa0712261234567" })).ReadAsync<GstFilingDto>();
        Assert.Equal(("AA0712261234567", 0), (filed.Arn, filed.ChangedAfter));

        (await shop.PostJsonAsync($"/api/v1/bills/{bill}/cancel", new { reason = "wrong" })).EnsureSuccessStatusCode();
        var list = await shop.GetJsonAsync<List<GstFilingDto>>("/api/v1/gst/filings");
        Assert.Equal(1, Assert.Single(list).ChangedAfter);

        // Marked again (say, to fix the ARN): one row, changes counted from the new mark.
        await shop.PostJsonAsync("/api/v1/gst/filings", new { month, arn = "AA0712269999999" });
        Assert.Equal(("AA0712269999999", 0), (Assert.Single(await shop.GetJsonAsync<List<GstFilingDto>>("/api/v1/gst/filings")) is var f ? (f.Arn, f.ChangedAfter) : default));

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/gst/filings", new { month = "2099-01" })).StatusCode);
        (await shop.DeleteAsync($"/api/v1/gst/filings/{month}")).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<GstFilingDto>>("/api/v1/gst/filings"));
    }
}
