using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Admins hear about admin changes at once, and the monthly review is recorded.</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminAlertTests(ApiFactory api)
{
    [Fact]
    public async Task Every_admin_is_emailed_about_a_role_change_and_the_monthly_review_is_logged()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Alert Admin Shop", phone);
        var email = $"alert{Guid.NewGuid():N}"[..14] + "@example.com";
        var (_, target) = await api.SignUpAsync("Alert Target Shop");
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now()), (gen_random_uuid(), '{target.User.Id}', 'support', now(), now())", db).ExecuteNonQueryAsync();
            await new NpgsqlCommand($"UPDATE users SET email = '{email}', email_verified_at = now() WHERE id = '{auth.User.Id}'", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);

        (await admin.PutAsJsonAsync($"/api/v1/platform/admins/{target.User.Id}", new { role = "approver" })).EnsureSuccessStatusCode();
        var body = api.Services.GetRequiredService<DevEmailSender>().LastBodyFor(email);
        Assert.NotNull(body);
        Assert.Contains("Admin or role change", body);

        var review = await admin.GetJsonAsync<AdminReview>("/api/v1/platform/review");
        Assert.Contains(review.Admins, a => a.AdminUserId == auth.User.Id && a.Changes >= 1 && a.CodeSetUp);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostJsonAsync($"/api/v1/platform/review/done?month={review.Month}", new { })).StatusCode);
        Assert.NotNull((await admin.GetJsonAsync<AdminReview>("/api/v1/platform/review")).LastReviewedAt);

        // The activity list's date filter (India dates) finds today's change.
        var today = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(5.5)).ToString("yyyy-MM-dd");
        var dated = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={auth.User.Id}&from={today}&to={today}");
        Assert.Contains(dated, a => a.Action.Contains("/admins/"));
    }
}
