using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Report C1, C2: numbered support cases, a case number on admin changes, and one queue of waiting work.</summary>
[Collection(ApiCollection.Name)]
public sealed class CaseQueueTests(ApiFactory api)
{
    [Fact]
    public async Task A_case_is_numbered_queued_linked_to_changes_and_closed()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Case Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var (_, shop) = await api.SignUpAsync("Case Shop");

        var made = await (await admin.PostJsonAsync("/api/v1/platform/cases", new { type = "support", shopId = shop.ShopId, title = "Bills not printing", priority = "urgent", note = "Owner called" })).ReadAsync<JsonElement>();
        var number = made.GetProperty("number").GetString()!;
        Assert.Matches("^CASE-[0-9]{6}$", number);

        var queue = await admin.GetJsonAsync<List<QueueItem>>("/api/v1/platform/queue");
        var queued = Assert.Single(queue, q => q.Ref == number);
        Assert.Equal("Case Shop", queued.ShopName);
        Assert.True(queued.DueAt <= DateTimeOffset.UtcNow.AddHours(4.1));

        // A change made for the case carries its number into the locked log.
        var note = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/platform/shops/{shop.ShopId}/note") { Content = JsonContent.Create(new { note = "Printer reset" }) };
        note.Headers.Add(Cases.Header, number);
        (await admin.SendAsync(note)).EnsureSuccessStatusCode();
        var log = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?shopId={shop.ShopId}");
        Assert.Contains(log, a => a.Outcome == null && a.Detail.TryGetProperty("case", out var c) && c.GetString() == number);

        var id = made.GetProperty("id").GetGuid();
        (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{id}", new { note = "Fixed", status = "done" })).EnsureSuccessStatusCode();
        var closed = Assert.Single(await admin.GetJsonAsync<List<CaseDto>>("/api/v1/platform/cases?status=all"), c => c.Id == id);
        Assert.Equal("done", closed.Status);
        Assert.Contains("Fixed", closed.Notes);
        Assert.DoesNotContain(await admin.GetJsonAsync<List<QueueItem>>("/api/v1/platform/queue"), q => q.Ref == number);
    }
}
