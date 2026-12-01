using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Every admin change says why; the reason is kept in the admin activity log.</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminReasonTests(ApiFactory api)
{
    [Fact]
    public async Task An_admin_change_without_a_reason_is_refused_and_one_with_a_reason_is_logged_with_it()
    {
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.PostConfigure<AuthOptions>(o => o.AdminReasonRequired = true)));
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Reason Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await using var insert = new NpgsqlCommand("INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), @u, 'super', now(), now())", db);
            insert.Parameters.AddWithValue("u", auth.User.Id);
            await insert.ExecuteNonQueryAsync();
        }

        var signedIn = await (await app.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        // Types the admin code like a real admin, but sends no reason of its own: this test is about reasons.
        var admin = app.CreateDefaultClient(new AdminTestHandler(addReason: false));
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var (_, shopAuth) = await api.SignUpAsync($"Reason Shop {Guid.NewGuid():N}"[..24]);
        var shopId = shopAuth.ShopId!.Value;
        var path = $"/api/v1/platform/shops/{shopId}/note";

        // No reason, an unknown one, or "other" with no words: refused, and nothing is changed.
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutAsJsonAsync(path, new { note = "first" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(admin, path, new { note = "x" }, "because", null)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Send(admin, path, new { note = "x" }, "other", null)).StatusCode);
        Assert.Null((await admin.GetJsonAsync<PlatformShopDetail>($"/api/v1/platform/shops/{shopId}")).AdminNote);

        // A reason, with a note in Hindi: done and logged.
        Assert.Equal(HttpStatusCode.OK, (await Send(admin, path, new { note = "Owner called" }, "shop_asked", "टिकट 42")).StatusCode);
        var log = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?shopId={shopId}");
        var row = Assert.Single(log, a => a.Outcome == null);
        Assert.Equal("shop_asked", row.Reason);
        Assert.Equal("टिकट 42", row.ReasonNote);
    }

    private static Task<HttpResponseMessage> Send(HttpClient client, string path, object body, string reason, string? note)
    {
        var message = new HttpRequestMessage(HttpMethod.Put, path) { Content = System.Net.Http.Json.JsonContent.Create(body) };
        message.Headers.Add(PlatformActivityLog.ReasonHeader, reason);
        if (note is not null) message.Headers.Add(PlatformActivityLog.NoteHeader, Uri.EscapeDataString(note));
        return client.SendAsync(message);
    }
}
