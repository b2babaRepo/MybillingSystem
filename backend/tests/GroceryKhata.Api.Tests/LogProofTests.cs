using System.Net.Http.Headers;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Report B1, B2, B4: the app login can't touch the log's locks, releases are recorded, the fingerprint is emailed.</summary>
[Collection(ApiCollection.Name)]
public sealed class LogProofTests(ApiFactory api)
{
    private async Task Sql(string connection, string sql)
    {
        await using var db = new NpgsqlConnection(connection);
        await db.OpenAsync();
        await new NpgsqlCommand(sql, db).ExecuteNonQueryAsync();
    }

    [Fact]
    public async Task The_app_login_may_add_and_read_log_rows_but_never_change_them_or_drop_the_lock()
    {
        _ = api.CreateClient(); // the database exists and is migrated
        var super = api.AdminConnectionString + ";Database=grocery_khata";
        var role = "split_app_" + Guid.NewGuid().ToString("N")[..6];
        await Sql(super, $"CREATE ROLE {role} LOGIN PASSWORD 'split-test'; GRANT CONNECT ON DATABASE grocery_khata TO {role};");
        await Sql(super, DatabaseRoles.GrantsSql(role));
        var app = new NpgsqlConnectionStringBuilder(super) { Username = role, Password = "split-test" }.ConnectionString;

        await Sql(app, "SELECT count(*) FROM platform_activities");
        await Sql(app, $"INSERT INTO platform_activities (id, admin_user_id, action, detail, created_at, updated_at) VALUES (gen_random_uuid(), '{Guid.Empty}', 'TEST row', '{{}}', now(), now())");
        var denied = await Assert.ThrowsAsync<PostgresException>(() => Sql(app, "UPDATE platform_activities SET action = 'x' WHERE action = 'TEST row'"));
        Assert.Equal("42501", denied.SqlState); // permission denied, before the trigger is even asked
        Assert.Equal("42501", (await Assert.ThrowsAsync<PostgresException>(() => Sql(app, "DELETE FROM platform_activities WHERE action = 'TEST row'"))).SqlState);
        Assert.Equal("42501", (await Assert.ThrowsAsync<PostgresException>(() => Sql(app, "TRUNCATE platform_activities"))).SqlState);
        Assert.Equal("42501", (await Assert.ThrowsAsync<PostgresException>(() => Sql(app, "ALTER TABLE platform_activities DISABLE TRIGGER platform_activities_no_change"))).SqlState);
        // Shop data stays fully usable.
        await Sql(app, "UPDATE shops SET updated_at = updated_at WHERE false");
    }

    [Fact]
    public async Task A_new_release_is_written_to_the_admin_log_once_and_the_nightly_fingerprint_is_emailed()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Proof Admin Shop", phone);
        var email = $"proof{Guid.NewGuid():N}"[..14] + "@example.com";
        await Sql(api.AdminConnectionString + ";Database=grocery_khata",
            $"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now()); UPDATE users SET email = '{email}', email_verified_at = now() WHERE id = '{auth.User.Id}';");

        var release = "rel" + Guid.NewGuid().ToString("N")[..7];
        using var app = api.WithWebHostBuilder(b => b.UseSetting("App:Release", release));
        var anchors = app.Services.GetRequiredService<LogAnchors>();
        await anchors.RecordReleaseAsync(CancellationToken.None);
        await anchors.RecordReleaseAsync(CancellationToken.None);

        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var log = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={Guid.Empty}");
        var deploy = Assert.Single(log, a => a.Action == $"DEPLOY {release}");
        Assert.Equal("System", deploy.Admin);
        Assert.Contains("New release running", app.Services.GetRequiredService<DevEmailSender>().LastBodyFor(email));

        await anchors.SendFingerprintAsync(CancellationToken.None);
        var fingerprint = app.Services.GetRequiredService<DevEmailSender>().LastBodyFor(email);
        Assert.Contains("Fingerprint:", fingerprint);
    }
}
