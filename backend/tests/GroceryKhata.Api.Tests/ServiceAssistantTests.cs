using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A sales & service shop's helpers: AI output is bounded and matched to the shop's own items, and only proposes.</summary>
public sealed class ServiceAssistantTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    [Fact]
    public void A_spoken_note_becomes_job_card_fields_with_parts_matched_to_stock()
    {
        var guess = ServiceAssistant.ParseNote("""
            {"title":"Pump repair","complaint":"Motor garam hota hai, pani kam","serialNo":"crp 77","customerName":"ramdeen",
             "parts":[{"name":"capacitor 36 mfd","quantity":1},{"name":"Mechanical seal","quantity":0},{"name":"","quantity":2}]}
            """);
        Assert.Equal(("CRP77", 2, 1m), (guess.SerialNo, guess.Parts.Count, guess.Parts[1].Quantity));

        var capacitor = Guid.NewGuid();
        var farmer = Guid.NewGuid();
        var draft = ServiceAssistant.MatchNote(guess, [(capacitor, "Capacitor 36 mfd"), (Guid.NewGuid(), "Ball bearing 6203")], [(farmer, "Ramdeen")]);
        Assert.Equal((farmer, capacitor), (draft.CustomerId!.Value, draft.Parts[0].ProductId!.Value));
        // No such item in stock: left for the technician to pick, never guessed.
        Assert.Null(draft.Parts[1].ProductId);
    }

    [Fact]
    public void Price_list_rows_are_bounded_and_matched_by_name()
    {
        var rows = ServiceAssistant.ParsePriceList("""
            {"rows":[{"name":"Capacitor 36 MFD (pack of 1)","mrp":220,"dealerPrice":150},{"name":"Kirloskar KOS-115","mrp":-5,"dealerPrice":null},{"name":" ","mrp":1,"dealerPrice":1}]}
            """);
        Assert.Equal((2, (decimal?)null), (rows.Count, rows[1].Mrp));

        var capacitor = Guid.NewGuid();
        var lines = ServiceAssistant.MatchPriceList(rows, [(capacitor, "Capacitor 36 mfd", 180m, 120m)]);
        Assert.Equal((capacitor, 180m, 220m), (lines[0].ProductId!.Value, lines[0].SellingPrice!.Value, lines[0].Mrp!.Value));
        Assert.Null(lines[1].ProductId);
    }

    [Fact]
    public async Task A_new_shop_has_no_flags_and_a_too_short_note_is_refused()
    {
        var shop = (await api.SignUpAsync()).Client;
        Assert.Empty(await shop.GetJsonAsync<List<ServiceFlag>>("/api/v1/service/flags"));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/service/job-note", new { note = "x" })).StatusCode);
    }

    [Fact]
    public async Task Money_spent_on_a_cancelled_job_a_job_billed_below_cost_and_a_costly_trip_are_flagged()
    {
        var shop = (await api.SignUpAsync()).Client;
        async Task<Guid> JobAsync(string title, decimal price)
        {
            var job = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title, price })).ReadAsync<JobDetail>();
            return job.Job.Id;
        }

        // Rewinding wages paid, then the customer took the motor away unrepaired.
        var gone = await JobAsync("Motor rewinding", 2_500m);
        (await shop.PostJsonAsync($"/api/v1/jobs/{gone}/labour", new { id = Guid.CreateVersion7(), description = "Rafiq, rewinding", amount = 900m, mode = "cash" })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/jobs/{gone}/status", new { status = "cancelled" }, ApiFactory.Json)).EnsureSuccessStatusCode();

        // Quoted 1,000, then 1,400 spent on it: billed at a loss. Another at a profit stays quiet.
        var loss = await JobAsync("Inverter board", 1_000m);
        (await shop.PostJsonAsync($"/api/v1/jobs/{loss}/other", new { id = Guid.CreateVersion7(), description = "Board from Delhi", amount = 1_400m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/jobs/{loss}/deliver", new { billId = Guid.CreateVersion7(), paidAmount = 1_000m, mode = "cash" })).EnsureSuccessStatusCode();
        var fine = await JobAsync("Fan capacitor", 600m);
        (await shop.PostJsonAsync($"/api/v1/jobs/{fine}/other", new { id = Guid.CreateVersion7(), description = "Capacitor", amount = 150m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/jobs/{fine}/deliver", new { billId = Guid.CreateVersion7(), paidAmount = 600m, mode = "cash" })).EnsureSuccessStatusCode();

        // Rampur usually costs 400-500; this time 1,200. The handed-over cash doesn't count as spending.
        async Task TripAsync(string place, decimal spent)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/trips", new { id, technician = "Suresh", place })).EnsureSuccessStatusCode();
            (await shop.PostJsonAsync($"/api/v1/trips/{id}/entries", new { id = Guid.CreateVersion7(), kind = "advance", amount = 3_000m })).EnsureSuccessStatusCode();
            (await shop.PostJsonAsync($"/api/v1/trips/{id}/entries", new { id = Guid.CreateVersion7(), kind = "travel", amount = spent })).EnsureSuccessStatusCode();
            (await shop.PostJsonAsync($"/api/v1/trips/{id}/settle", new { returned = 3_000m - spent })).EnsureSuccessStatusCode();
        }

        await TripAsync("Rampur", 400m);
        await TripAsync("rampur ", 500m);
        await TripAsync("Bilaspur", 2_000m); // first trip there: nothing to compare with
        await TripAsync("Rampur", 1_200m);

        var flags = await shop.GetJsonAsync<List<ServiceFlag>>("/api/v1/service/flags");
        Assert.Equal(900m, flags.Single(f => f.Kind == "job_cancelled_spent").Amount);
        var below = flags.Single(f => f.Kind == "job_below_cost");
        Assert.Equal((400m, true), (below.Amount, below.Text.Contains("Inverter board")));
        var trip = flags.Single(f => f.Kind == "trip_costly");
        Assert.Equal((750m, true), (trip.Amount, trip.Text.Contains("Rampur")));
    }
}
