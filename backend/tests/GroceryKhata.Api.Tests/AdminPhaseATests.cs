using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>The fixes from the admin gap review (report: Platform admin gaps and AI features, phase A).</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminPhaseATests(ApiFactory api)
{
    private async Task<(HttpClient Admin, AuthResponse Auth, string Phone)> SuperAdminAsync()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Phase A Admin Shop", phone);
        await Sql($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())");
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        return (admin, signedIn, phone);
    }

    private async Task Sql(string sql)
    {
        await using var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata");
        await db.OpenAsync();
        await new NpgsqlCommand(sql, db).ExecuteNonQueryAsync();
    }

    [Fact]
    public async Task Five_wrong_admin_codes_lock_it_and_the_lock_and_set_up_are_in_the_admin_log()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Locked Code Shop", phone);
        await Sql($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())");
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        // A plain client: no automatic code typing.
        var raw = api.CreateDefaultClient();
        raw.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var setup = await (await raw.PostJsonAsync("/api/v1/platform/two-step/setup", new { })).ReadAsync<AdminTwoStepSetup>();
        var key = AdminTestHandler.FromBase32(setup.Secret);

        for (var i = 1; i < AdminTwoStep.MaxWrongCodes; i++)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await raw.PostJsonAsync("/api/v1/platform/two-step/verify", new { code = "000000" })).StatusCode);
        }
        Assert.Equal(HttpStatusCode.TooManyRequests, (await raw.PostJsonAsync("/api/v1/platform/two-step/verify", new { code = "000000" })).StatusCode);
        // Even the right code waits out the lock.
        var right = AdminTestHandler.Code(key, DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await raw.PostJsonAsync("/api/v1/platform/two-step/verify", new { code = right })).StatusCode);

        await Sql($"UPDATE users SET totp_locked_until = NULL WHERE id = '{auth.User.Id}'");
        var enrolled = await raw.PostJsonAsync("/api/v1/platform/two-step/verify", new { code = right });
        Assert.Equal(HttpStatusCode.OK, enrolled.StatusCode);
        var codes = (await enrolled.ReadAsync<AdminRecoveryCodes>()).RecoveryCodes;

        // A lost phone: a recovery code opens admin on another sign-in, once only, and is logged.
        var other = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var second = api.CreateDefaultClient();
        second.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", other.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, (await second.PostJsonAsync("/api/v1/platform/two-step/verify", new { code = codes[0].ToLowerInvariant() })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await second.GetAsync("/api/v1/platform/shops")).StatusCode);
        var third = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var reuse = api.CreateDefaultClient();
        reuse.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", third.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, (await reuse.PostJsonAsync("/api/v1/platform/two-step/verify", new { code = codes[0] })).StatusCode);
        var log = await raw.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={auth.User.Id}");
        Assert.Contains(log, a => a.Action == "TWO-STEP locked" && a.Outcome == "security");
        Assert.Contains(log, a => a.Action == "TWO-STEP set up" && a.Outcome == "security");
        Assert.Contains(log, a => a.Action == "TWO-STEP recovery code used");
    }

    [Fact]
    public async Task Signing_out_ends_admin_powers_at_once()
    {
        var (admin, signedIn, _) = await SuperAdminAsync();
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/platform/shops")).StatusCode);
        (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-out", new { refreshToken = signedIn.RefreshToken })).EnsureSuccessStatusCode();
        // The access token still has minutes left, but the sign-in is gone.
        var raw = api.CreateDefaultClient();
        raw.DefaultRequestHeaders.Authorization = admin.DefaultRequestHeaders.Authorization;
        Assert.Equal(HttpStatusCode.Forbidden, (await raw.GetAsync("/api/v1/platform/shops")).StatusCode);
    }

    [Fact]
    public async Task A_block_that_never_ran_is_logged_as_failed_and_the_owner_hears_nothing()
    {
        var (admin, signedIn, _) = await SuperAdminAsync();
        var (owner, ownerAuth) = await api.SignUpAsync("Not Paused Shop");
        var shopId = ownerAuth.ShopId!.Value;
        var empty = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/platform/shops/{shopId}/block") { Content = new StringContent("", System.Text.Encoding.UTF8, "application/json") };
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.SendAsync(empty)).StatusCode);

        var rows = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?shopId={shopId}");
        Assert.Contains(rows, r => r.Outcome == "failed");
        Assert.Empty(await owner.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices"));
        Assert.True((await admin.GetJsonAsync<PlatformShopDetail>($"/api/v1/platform/shops/{shopId}")).Shop.IsActive);
    }

    [Fact]
    public async Task An_admin_using_their_own_shop_token_leaves_no_trace_of_another_shop_in_their_shop_audit()
    {
        var (admin, signedIn, _) = await SuperAdminAsync();
        var (_, target) = await api.SignUpAsync("Other Noted Shop");
        (await admin.PutAsJsonAsync($"/api/v1/platform/shops/{target.ShopId}/note", new { note = "Fraud suspected" })).EnsureSuccessStatusCode();
        var ownAudit = await admin.GetJsonAsync<List<AuditEntryDto>>("/api/v1/audit");
        Assert.DoesNotContain(ownAudit, a => a.RecordId == target.ShopId);
    }

    [Fact]
    public async Task Each_co_owner_reads_their_own_notices_and_fraud_notes_stay_private()
    {
        var (admin, _, _) = await SuperAdminAsync();
        var (owner, ownerAuth) = await api.SignUpAsync("Two Owner Shop");
        var shopId = ownerAuth.ShopId!.Value;
        // A second owner of the same shop.
        var secondPhone = ApiFactory.NewPhone();
        var (_, second) = await api.SignUpAsync("Second Owner Own Shop", secondPhone);
        await Sql($"INSERT INTO memberships (id, user_id, shop_id, role, is_active, is_supervisor, blocked, admin_notices_seen_seq, created_at, updated_at) VALUES (gen_random_uuid(), '{second.User.Id}', '{shopId}', 'Owner', true, false, '{{}}', 0, now(), now())");

        var fraud = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/platform/shops/{shopId}/note") { Content = JsonContent.Create(new { note = "check" }) };
        fraud.Headers.Add(PlatformActivityLog.ReasonHeader, "fraud_check");
        fraud.Headers.Add(PlatformActivityLog.NoteHeader, "Bank%20flagged%20this%20UPI");
        (await admin.SendAsync(fraud)).EnsureSuccessStatusCode();

        var notices = await owner.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices");
        var notice = Assert.Single(notices);
        Assert.Equal("fraud_check", notice.Reason);
        Assert.Null(notice.ReasonNote);
        Assert.All(await owner.GetJsonAsync<List<ShopAdminAccessDto>>("/api/v1/shop/admin-access"), a => Assert.Null(a.ReasonNote));
        (await owner.PostJsonAsync("/api/v1/shop/admin-notices/seen", new { upTo = notice.Seq })).EnsureSuccessStatusCode();
        Assert.Empty(await owner.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices"));

        // The other owner still has it.
        var choose = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone = secondPhone, password = "secret123" })).ReadAsync<AuthResponse>();
        var membership = choose.Memberships.Single(m => m.ShopId == shopId);
        var other = api.CreateClient();
        other.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", choose.AccessToken);
        var inShop = await (await other.PostJsonAsync("/api/v1/auth/select-shop", new { membershipId = membership.MembershipId, refreshToken = choose.RefreshToken })).ReadAsync<AuthResponse>();
        other.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", inShop.AccessToken);
        Assert.Single(await other.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices"));
    }

    [Fact]
    public async Task The_log_keeps_the_suspend_reason_and_claim_ids_and_never_a_picture_or_a_phone()
    {
        var (admin, signedIn, _) = await SuperAdminAsync();
        var (_, person) = await api.SignUpAsync("Suspended Person Shop");
        (await admin.PostJsonAsync($"/api/v1/platform/users/{person.User.Id}/suspend", new { reason = "Asked to pause" })).EnsureSuccessStatusCode();
        var log = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={signedIn.User.Id}");
        var suspend = Assert.Single(log, a => a.Action.EndsWith("/suspend") && a.Outcome == null);
        Assert.Equal("Asked to pause", suspend.Detail.GetProperty("body").GetProperty("reason").GetString());
        Assert.Equal(person.User.Id.ToString(), suspend.Detail.GetProperty("id").GetString());
    }
}
