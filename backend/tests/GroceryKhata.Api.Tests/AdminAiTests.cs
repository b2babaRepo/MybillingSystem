using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Phase D: the admin AI helper reads and drafts, hides numbers, and is an accountable actor in the log.</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminAiTests(ApiFactory api)
{
    /// <summary>A stand-in for Claude: a fixed answer per feature, and it keeps what it was sent.</summary>
    private sealed class FakeModel : IAdminAiModel
    {
        public List<string> Inputs { get; } = [];
        public string Name => "fake-model";

        public Task<string> AskAsync(string feature, string instructions, string schema, string input, CancellationToken ct)
        {
            Inputs.Add(input);
            return Task.FromResult(feature switch
            {
                "brief" => """{"odd":["Nothing odd"],"changed":["A note"],"waiting":[]}""",
                "draft" => """{"message":"आपका प्रिंटर ठीक है।","english":"Your printer is fine."}""",
                "claims-check" => """{"verdicts":[{"utr":"123456789012","looks":"check","why":"Same UTR used twice"}]}""",
                _ => """{"summary":"ok","open":[],"ask":[]}""",
            });
        }
    }

    private async Task<(HttpClient Admin, Guid AdminId)> SuperAsync(WebApplicationFactory<Program> app)
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("AI Admin Shop", phone);
        await Sql($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())");
        var signedIn = await (await app.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = app.CreateDefaultClient(new AdminTestHandler());
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        return (admin, auth.User.Id);
    }

    private async Task Sql(string sql)
    {
        await using var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata");
        await db.OpenAsync();
        await new NpgsqlCommand(sql, db).ExecuteNonQueryAsync();
    }

    [Fact]
    public async Task The_helper_is_off_until_switched_on()
    {
        var (admin, _) = await SuperAsync(api);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await admin.PostJsonAsync("/api/v1/platform/ai/brief", new { })).StatusCode);
    }

    [Fact]
    public async Task Answers_are_logged_as_Claude_numbers_are_hidden_claims_use_the_codes_facts_and_feedback_is_kept()
    {
        var fake = new FakeModel();
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IAdminAiModel>(fake)));
        var (admin, adminId) = await SuperAsync(app);
        var (_, shop) = await api.SignUpAsync("AI Shop");

        var brief = await (await admin.PostJsonAsync("/api/v1/platform/ai/brief", new { })).ReadAsync<AiAnswer>();
        Assert.Equal("Nothing odd", brief.Answer.GetProperty("odd")[0].GetString());

        // A phone number and an email in the request never reach the model.
        var draft = await (await admin.PostJsonAsync("/api/v1/platform/ai/draft", new { purpose = "Tell them to call 9876543210 or mail owner@example.com", language = "hi", shopId = shop.ShopId })).ReadAsync<AiAnswer>();
        Assert.Equal("Your printer is fine.", draft.Answer.GetProperty("english").GetString());
        Assert.DoesNotContain("9876543210", fake.Inputs[^1]);
        Assert.DoesNotContain("owner@example.com", fake.Inputs[^1]);

        // Payment claims: the facts come from the code (a UTR used by two shops), Claude only explains.
        var (_, other) = await api.SignUpAsync("AI Other Shop");
        await Sql($"INSERT INTO payment_claims (id, shop_id, plan_code, term, amount, upi_ref, status, claimed_by_user_id, created_at, updated_at) VALUES (gen_random_uuid(), '{shop.ShopId}', 'basic', 'Year1', 3500, '123456789012', 'Pending', '{adminId}', now(), now()), (gen_random_uuid(), '{other.ShopId}', 'basic', 'Year1', 3500, '123456789012', 'Pending', '{adminId}', now(), now())");
        var check = await (await admin.PostJsonAsync($"/api/v1/platform/ai/shops/{shop.ShopId}/claims-check", new { })).ReadAsync<AiAnswer>();
        Assert.Equal("check", check.Answer.GetProperty("verdicts")[0].GetProperty("looks").GetString());
        Assert.Contains("\"sameUtrShops\":2", fake.Inputs[^1]);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PostJsonAsync($"/api/v1/platform/ai/runs/{brief.RunId}/feedback", new { good = true })).StatusCode);

        // Each run is its own row in the locked log, by "Claude (AI)", with fingerprints only.
        var log = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={AdminAi.Actor}");
        var row = Assert.Single(log, a => a.Action == "AI draft");
        Assert.Equal("Claude (AI)", row.Admin);
        Assert.Equal(64, row.Detail.GetProperty("input").GetString()!.Length);
        Assert.DoesNotContain("9876543210", row.Detail.ToString());
    }

    [Fact]
    public async Task One_feature_can_be_switched_off_on_its_own()
    {
        using var app = api.WithWebHostBuilder(b => b.UseSetting("AdminAi:Off:brief", "true")
            .ConfigureTestServices(s => s.AddSingleton<IAdminAiModel>(new FakeModel())));
        var (admin, _) = await SuperAsync(app);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await admin.PostJsonAsync("/api/v1/platform/ai/brief", new { })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await admin.PostJsonAsync("/api/v1/platform/ai/draft", new { purpose = "Your printer is fixed now", language = "en" })).StatusCode);
    }
}
