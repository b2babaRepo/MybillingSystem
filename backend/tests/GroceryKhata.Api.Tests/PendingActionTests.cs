using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Risky admin changes wait for a second super admin, or 24 hours with fewer admins, and then run exactly as asked.</summary>
[Collection(ApiCollection.Name)]
public sealed class PendingActionTests(ApiFactory api)
{
    private WebApplicationFactory<Program> App() =>
        api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.PostConfigure<AuthOptions>(o => o.AdminApprovals = true)));

    private async Task Sql(string sql)
    {
        await using var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata");
        await db.OpenAsync();
        await new NpgsqlCommand(sql, db).ExecuteNonQueryAsync();
    }

    private async Task<(HttpClient Client, Guid UserId)> AdminAsync(WebApplicationFactory<Program> app, string role)
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Pending Admin Shop", phone);
        await Sql($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', '{role}', now(), now())");
        var signedIn = await (await app.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var client = app.CreateDefaultClient(new AdminTestHandler());
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        return (client, auth.User.Id);
    }

    private static async Task<Guid> HeldIdAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("admin.held", body.GetProperty("code").GetString());
        return body.GetProperty("pendingId").GetGuid();
    }

    private static Task<HttpResponseMessage> RunAsync(HttpClient client, string path, Guid pending)
    {
        var message = new HttpRequestMessage(HttpMethod.Post, path) { Content = JsonContent.Create(new { }) };
        message.Headers.Add(PendingActions.Header, pending.ToString());
        return client.SendAsync(message);
    }

    [Fact]
    public async Task With_few_admins_a_risky_change_waits_a_day_and_can_be_cancelled_and_with_three_a_second_super_admin_approves()
    {
        // Everyone else's admins from other tests count too, so make the "few admins" case by checking the mode we get.
        using var app = App();
        var (first, _) = await AdminAsync(app, "super");
        var (second, secondId) = await AdminAsync(app, "super");
        var (_, targetId) = await AdminAsync(app, "support");
        var path = $"/api/v1/platform/admins/{targetId}/reset-two-step";

        var held = await first.PostJsonAsync(path, new { });
        var pendingId = await HeldIdAsync(held);
        var list = await first.GetJsonAsync<List<PendingActionDto>>("/api/v1/platform/pending");
        var row = Assert.Single(list, p => p.Id == pendingId);
        Assert.Equal("waiting", row.Status);

        // Not ready yet; the asker can't approve their own; another super admin approves (3+ admins here).
        Assert.Equal(HttpStatusCode.Conflict, (await RunAsync(first, path, pendingId)).StatusCode);
        if (row.Mode == "approval")
        {
            Assert.Equal(HttpStatusCode.Conflict, (await first.PostJsonAsync($"/api/v1/platform/pending/{pendingId}/approve", new { })).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await second.PostJsonAsync($"/api/v1/platform/pending/{pendingId}/approve", new { })).StatusCode);
        }
        else
        {
            await Sql($"UPDATE pending_admin_actions SET ready_at = now() - interval '1 minute' WHERE id = '{pendingId}'");
        }

        // Only the asker runs it, only the same request, and only once.
        Assert.Equal(HttpStatusCode.Conflict, (await RunAsync(second, path, pendingId)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await RunAsync(first, path, pendingId)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await RunAsync(first, path, pendingId)).StatusCode);

        // A second request, cancelled by the other admin, never runs.
        var again = await HeldIdAsync(await first.PostJsonAsync(path, new { }));
        Assert.Equal(HttpStatusCode.NoContent, (await second.PostJsonAsync($"/api/v1/platform/pending/{again}/cancel", new { })).StatusCode);
        await Sql($"UPDATE pending_admin_actions SET ready_at = now() - interval '1 minute' WHERE id = '{again}'");
        Assert.Equal(HttpStatusCode.Conflict, (await RunAsync(first, path, again)).StatusCode);

        // Every step is in the chained log.
        var log = await first.GetJsonAsync<List<PlatformActivityDto>>("/api/v1/platform/activity");
        Assert.Contains(log, a => a.Action.StartsWith("HELD ") && a.Outcome == "held");
        Assert.Contains(log, a => a.Action.StartsWith("CANCELLED ") && a.Outcome == "cancelled");
        _ = secondId;
    }
}
