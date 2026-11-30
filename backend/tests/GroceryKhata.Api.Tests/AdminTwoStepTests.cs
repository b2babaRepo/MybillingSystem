using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using GroceryKhata.Api.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Platform admins type an authenticator code on each sign-in before admin powers work.</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminTwoStepTests(ApiFactory api)
{
    [Fact]
    public async Task An_admin_needs_the_authenticator_code_on_each_sign_in_and_a_super_admin_can_reset_it()
    {
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.PostConfigure<AuthOptions>(o => o.AdminTwoStep = true)));
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Two Step Admin Shop", phone);
        await MakeAdminAsync(auth.User.Id, "super");
        var (admin, adminRefresh) = await SignInAsync(app, phone);

        // Password alone: no admin powers, only setting up the code.
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/api/v1/platform/shops")).StatusCode);
        var status = await admin.GetJsonAsync<AdminTwoStepStatus>("/api/v1/platform/two-step");
        Assert.True(status.Required);
        Assert.False(status.Enrolled);
        Assert.Null(status.VerifiedUntil);

        var setup = await (await admin.PostJsonAsync("/api/v1/platform/two-step/setup", new { })).ReadAsync<AdminTwoStepSetup>();
        Assert.StartsWith("otpauth://totp/", setup.OtpAuthUri);
        var key = FromBase32(setup.Secret);

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostJsonAsync("/api/v1/platform/two-step/verify", new { code = "000000" })).StatusCode);
        var code = Code(key, DateTimeOffset.UtcNow);
        var first = await admin.PostJsonAsync("/api/v1/platform/two-step/verify", new { code });
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var recovery = (await first.ReadAsync<AdminRecoveryCodes>()).RecoveryCodes;
        Assert.Equal(8, recovery.Count);
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/v1/platform/shops")).StatusCode);
        // The same code can't be used again, and the key can't be swapped once set up.
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostJsonAsync("/api/v1/platform/two-step/verify", new { code })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PostJsonAsync("/api/v1/platform/two-step/setup", new { })).StatusCode);

        // Another sign-in (another phone) has to type a code of its own.
        var (other, _) = await SignInAsync(app, phone);
        Assert.Equal(HttpStatusCode.Forbidden, (await other.GetAsync("/api/v1/platform/shops")).StatusCode);
        Assert.True((await other.GetJsonAsync<AdminTwoStepStatus>("/api/v1/platform/two-step")).Enrolled);

        // Refreshing the token keeps the code on that sign-in.
        var refreshed = await (await app.CreateClient().PostJsonAsync("/api/v1/auth/refresh", new { refreshToken = adminRefresh })).ReadAsync<AuthResponse>();
        var renewed = app.CreateClient();
        renewed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", refreshed.AccessToken);
        Assert.Equal(HttpStatusCode.OK, (await renewed.GetAsync("/api/v1/platform/shops")).StatusCode);

        // A lost phone: a super admin resets it; this admin's sign-ins lose admin powers and set up again.
        var helperPhone = ApiFactory.NewPhone();
        var (_, helperAuth) = await api.SignUpAsync("Helper Admin Shop", helperPhone);
        await MakeAdminAsync(helperAuth.User.Id, "support");
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostJsonAsync($"/api/v1/platform/admins/{helperAuth.User.Id}/reset-two-step", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostJsonAsync($"/api/v1/platform/admins/{auth.User.Id}/reset-two-step", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/api/v1/platform/shops")).StatusCode);
        Assert.False((await admin.GetJsonAsync<AdminTwoStepStatus>("/api/v1/platform/two-step")).Enrolled);

        // A shopkeeper can't reach any of it.
        var (shop, _) = await api.SignUpAsync("Plain Shop");
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.GetAsync("/api/v1/platform/two-step")).StatusCode);
    }

    private static async Task<(HttpClient Client, string Refresh)> SignInAsync(Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program> app, string phone)
    {
        var signedIn = await (await app.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var client = app.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        client.DefaultRequestHeaders.Add("X-Admin-Reason", "fix_mistake");
        return (client, signedIn.RefreshToken);
    }

    private async Task MakeAdminAsync(Guid userId, string role)
    {
        await using var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata");
        await db.OpenAsync();
        await using var insert = new NpgsqlCommand("INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), @u, @r, now(), now())", db);
        insert.Parameters.AddWithValue("u", userId);
        insert.Parameters.AddWithValue("r", role);
        await insert.ExecuteNonQueryAsync();
    }

    private static string Code(byte[] key, DateTimeOffset now)
    {
        var counter = BitConverter.GetBytes(now.ToUnixTimeSeconds() / 30);
        if (BitConverter.IsLittleEndian) Array.Reverse(counter);
        var hash = HMACSHA1.HashData(key, counter);
        var o = hash[^1] & 0x0f;
        var n = ((hash[o] & 0x7f) << 24) | (hash[o + 1] << 16) | (hash[o + 2] << 8) | hash[o + 3];
        return (n % 1_000_000).ToString("D6");
    }

    private static byte[] FromBase32(string text)
    {
        const string alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        var bytes = new List<byte>();
        int buffer = 0, bits = 0;
        foreach (var c in text)
        {
            buffer = (buffer << 5) | alphabet.IndexOf(c);
            bits += 5;
            if (bits >= 8)
            {
                bytes.Add((byte)(buffer >> (bits - 8)));
                bits -= 8;
            }
        }
        return bytes.ToArray();
    }
}
