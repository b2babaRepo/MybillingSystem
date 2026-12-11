using System.Net;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>Interest (byaj) on udhaar left unpaid past its credit days.</summary>
[Collection(ApiCollection.Name)]
public sealed class KhataInterestTests(ApiFactory api)
{
    [Fact]
    public async Task Interest_runs_from_the_due_date_by_the_day_and_never_before_the_rate_was_set()
    {
        var (shop, auth) = await api.SignUpAsync("Interest Store");
        var customer = await KhataTests.CreateCustomerAsync(shop, "Late Payer");
        (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-days", new { creditDays = 15 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "credit", amount = 1000m })).EnsureSuccessStatusCode();
        var set = await (await shop.PutJsonAsync($"/api/v1/customers/{customer}/interest-rate", new { rate = 1.5m })).ReadAsync<InterestDto>();
        Assert.Equal((1.5m, 0m), (set.Rate!.Value, set.Interest));

        // Nothing due today, so nothing to post.
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"/api/v1/customers/{customer}/interest/post", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/customers/{customer}/interest-rate", new { rate = 9m })).StatusCode);

        // 45 days on: due after 15 days, so 30 days late: ₹1,000 × 1.5% = ₹15.
        using var scope = api.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(auth.ShopId!.Value);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var later = await KhataInterest.WorkOutAsync(customer, db, today.AddDays(45), CancellationToken.None);
        var piece = Assert.Single(later!.Pieces);
        Assert.Equal((30, 15m, 15m), (piece.Days, piece.Interest, later.Interest));
    }
}
