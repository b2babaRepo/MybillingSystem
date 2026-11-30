using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>A shop owner sees every time a platform admin opened or changed their shop, and why.</summary>
[Collection(ApiCollection.Name)]
public sealed class ShopAdminAccessTests(ApiFactory api)
{
    [Fact]
    public async Task The_owner_sees_admins_opening_and_changing_their_shop_and_no_one_else_does()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Access Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);

        var (owner, ownerAuth) = await api.SignUpAsync("Watched Shop");
        var (other, _) = await api.SignUpAsync("Other Shop");
        var shopId = ownerAuth.ShopId!.Value;
        Assert.Empty(await owner.GetJsonAsync<List<ShopAdminAccessDto>>("/api/v1/shop/admin-access"));

        (await admin.GetAsync($"/api/v1/platform/shops/{shopId}")).EnsureSuccessStatusCode();
        (await admin.GetAsync($"/api/v1/platform/shops/{shopId}/billing")).EnsureSuccessStatusCode();
        var change = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/platform/shops/{shopId}/note") { Content = JsonContent.Create(new { note = "Called owner" }) };
        change.Headers.Add(PlatformActivityLog.ReasonHeader, "shop_asked");
        change.Headers.Add(PlatformActivityLog.NoteHeader, "Ticket%207");
        (await admin.SendAsync(change)).EnsureSuccessStatusCode();

        var seen = await owner.GetJsonAsync<List<ShopAdminAccessDto>>("/api/v1/shop/admin-access");
        Assert.Equal(3, seen.Count);
        Assert.Equal("Ramesh Sharma", seen[0].Admin);
        Assert.Equal("shop_asked", seen[0].Reason);
        Assert.Equal("Ticket 7", seen[0].ReasonNote);
        Assert.EndsWith("/note", seen[0].Action);
        Assert.Equal(["viewed", "viewed"], seen.Skip(1).Select(s => s.Outcome));
        Assert.Contains("/billing", seen[1].Action);

        // Another shop sees nothing of it.
        Assert.Empty(await other.GetJsonAsync<List<ShopAdminAccessDto>>("/api/v1/shop/admin-access"));

        // Notices: the note change is unread news (looks aren't); once read, it goes.
        var notices = await owner.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices");
        Assert.EndsWith("/note", Assert.Single(notices).Action);
        (await owner.PostJsonAsync("/api/v1/shop/admin-notices/seen", new { upTo = notices[0].Seq })).EnsureSuccessStatusCode();
        Assert.Empty(await owner.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices"));
    }

    [Fact]
    public async Task A_blocked_shop_gets_a_notice_and_an_email_with_the_reason()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Notice Admin Shop", phone);
        var email = $"owner{Guid.NewGuid():N}@example.com"[..30];
        var (owner, ownerAuth) = await api.SignUpAsync("Paused Shop");
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())", db).ExecuteNonQueryAsync();
            await new NpgsqlCommand($"UPDATE users SET email = '{email}', email_verified_at = now() WHERE id = '{ownerAuth.User.Id}'", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var shopId = ownerAuth.ShopId!.Value;

        var block = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/platform/shops/{shopId}/block") { Content = JsonContent.Create(new { reason = "Fake bills reported" }) };
        block.Headers.Add(PlatformActivityLog.ReasonHeader, "fraud_check");
        (await admin.SendAsync(block)).EnsureSuccessStatusCode();
        var body = api.Services.GetRequiredService<DevEmailSender>().LastBodyFor(email);
        Assert.NotNull(body);
        Assert.Contains("paused your shop", body);
        Assert.Contains("fraud check", body);

        // Unblocked again: the owner reads both changes in the app.
        var unblock = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/platform/shops/{shopId}/unblock") { Content = JsonContent.Create(new { }) };
        unblock.Headers.Add(PlatformActivityLog.ReasonHeader, "fix_mistake");
        (await admin.SendAsync(unblock)).EnsureSuccessStatusCode();
        Assert.Contains("opened your shop again", api.Services.GetRequiredService<DevEmailSender>().LastBodyFor(email));
        var notices = await owner.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices");
        Assert.Equal(["fix_mistake", "fraud_check"], notices.Select(n => n.Reason));
    }
}
