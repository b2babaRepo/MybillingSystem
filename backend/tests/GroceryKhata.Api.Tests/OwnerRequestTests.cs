using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Report C5, C6: reply templates for the team, and owners asking for help and following their requests.</summary>
[Collection(ApiCollection.Name)]
public sealed class OwnerRequestTests(ApiFactory api)
{
    [Fact]
    public async Task An_owner_asks_for_help_the_team_picks_it_up_and_the_owner_follows_its_status()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Request Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var (owner, _) = await api.SignUpAsync("Asking Shop");

        // Templates: the team keeps replies in three languages.
        (await admin.PostJsonAsync("/api/v1/platform/templates", new { title = "Printer fixed", en = "We fixed your printer.", hi = "आपका प्रिंटर ठीक कर दिया।", whatsAppApproved = true })).EnsureSuccessStatusCode();
        Assert.Contains(await admin.GetJsonAsync<List<ReplyTemplateDto>>("/api/v1/platform/templates"), t => t.Title == "Printer fixed" && t.WhatsAppApproved);

        // The owner asks; it is "received" and in the team's queue.
        var made = await (await owner.PostJsonAsync("/api/v1/shop/requests", new { text = "Bill printer is not working" })).ReadAsync<JsonElement>();
        var number = made.GetProperty("number").GetString()!;
        var mine = await owner.GetJsonAsync<List<OwnerRequestDto>>("/api/v1/shop/requests");
        Assert.Equal("received", Assert.Single(mine, r => r.Ref == number).Status);
        Assert.Contains(await admin.GetJsonAsync<List<QueueItem>>("/api/v1/platform/queue"), q => q.Ref == number);

        // The team picks it up, asks the shop something, then closes it.
        var id = (await admin.GetJsonAsync<List<CaseDto>>("/api/v1/platform/cases")).Single(c => c.Number == number).Id;
        (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{id}", new { assignedTo = auth.User.Id })).EnsureSuccessStatusCode();
        Assert.Equal("working", (await owner.GetJsonAsync<List<OwnerRequestDto>>("/api/v1/shop/requests")).Single(r => r.Ref == number).Status);
        (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{id}", new { status = "waiting_shop" })).EnsureSuccessStatusCode();
        Assert.Equal("waiting_you", (await owner.GetJsonAsync<List<OwnerRequestDto>>("/api/v1/shop/requests")).Single(r => r.Ref == number).Status);
        (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{id}", new { status = "done" })).EnsureSuccessStatusCode();
        Assert.Equal("done", (await owner.GetJsonAsync<List<OwnerRequestDto>>("/api/v1/shop/requests")).Single(r => r.Ref == number).Status);

        // At most 5 open requests a shop.
        for (var i = 0; i < 5; i++) (await owner.PostJsonAsync("/api/v1/shop/requests", new { text = $"Question number {i}" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.TooManyRequests, (await owner.PostJsonAsync("/api/v1/shop/requests", new { text = "One more question" })).StatusCode);
    }
}
