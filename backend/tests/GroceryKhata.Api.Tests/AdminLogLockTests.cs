using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>The admin activity log only grows, is written before each change, and any change to it shows.</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminLogLockTests(ApiFactory api)
{
    [Fact]
    public async Task The_admin_log_is_written_first_cannot_be_edited_and_a_tampered_row_is_found()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Log Lock Admin Shop", phone);
        await Sql(api.AdminConnectionString + ";Database=grocery_khata", $"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())");
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var (_, shopAuth) = await api.SignUpAsync("Log Lock Shop");
        var shopId = shopAuth.ShopId!.Value;

        // A change that works, and one that doesn't (no such shop): both logged, the second with a "failed" row.
        (await admin.PutAsJsonAsync($"/api/v1/platform/shops/{shopId}/note", new { note = "Checked by phone" })).EnsureSuccessStatusCode();
        var missing = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsJsonAsync($"/api/v1/platform/shops/{missing}/note", new { note = "x" })).StatusCode);
        // (The admin code set-up is logged too, as a security row: left out here.)
        var mine = (await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={auth.User.Id}")).Where(a => a.Outcome != "security").ToList();
        Assert.Equal(3, mine.Count);
        Assert.Equal("failed", mine[0].Outcome);
        Assert.True(mine[0].Seq > mine[1].Seq && mine[1].Seq > mine[2].Seq);
        var done = mine[2];
        Assert.Equal(shopId, done.ShopId);

        // Paging: rows before a number.
        var older = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={auth.User.Id}&before={mine[1].Seq}");
        Assert.Equal(done.Id, Assert.Single(older, a => a.Outcome != "security").Id);

        // The app's own database login can't change, delete or empty the log.
        await Assert.ThrowsAsync<PostgresException>(() => Sql(api.AppConnectionString, $"UPDATE platform_activities SET reason_note = 'edited' WHERE seq = {done.Seq}"));
        await Assert.ThrowsAsync<PostgresException>(() => Sql(api.AppConnectionString, $"DELETE FROM platform_activities WHERE seq = {done.Seq}"));
        await Assert.ThrowsAsync<PostgresException>(() => Sql(api.AppConnectionString, "TRUNCATE platform_activities"));
        Assert.Null((await admin.GetJsonAsync<PlatformLogCheck>("/api/v1/platform/activity/check")).FirstBroken);

        // Someone with full database power switches the guard off and edits a row: the check finds that row.
        var superuser = api.AdminConnectionString + ";Database=grocery_khata";
        await Sql(superuser, $"ALTER TABLE platform_activities DISABLE TRIGGER platform_activities_no_change; UPDATE platform_activities SET action = 'PUT /edited' WHERE seq = {done.Seq}; ALTER TABLE platform_activities ENABLE TRIGGER platform_activities_no_change;");
        Assert.Equal(done.Seq, (await admin.GetJsonAsync<PlatformLogCheck>("/api/v1/platform/activity/check")).FirstBroken);
        await Sql(superuser, $"ALTER TABLE platform_activities DISABLE TRIGGER platform_activities_no_change; UPDATE platform_activities SET action = '{done.Action}' WHERE seq = {done.Seq}; ALTER TABLE platform_activities ENABLE TRIGGER platform_activities_no_change;");
        Assert.Null((await admin.GetJsonAsync<PlatformLogCheck>("/api/v1/platform/activity/check")).FirstBroken);
    }

    private static async Task Sql(string connection, string sql)
    {
        await using var db = new NpgsqlConnection(connection);
        await db.OpenAsync();
        await new NpgsqlCommand(sql, db).ExecuteNonQueryAsync();
    }
}
