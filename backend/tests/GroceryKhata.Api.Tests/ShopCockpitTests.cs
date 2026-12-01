using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Report C3: the shop page's attention strip, merged timeline, and a message the owner reads.</summary>
[Collection(ApiCollection.Name)]
public sealed class ShopCockpitTests(ApiFactory api)
{
    [Fact]
    public async Task The_shop_page_shows_what_needs_attention_and_the_owner_reads_the_teams_message()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Cockpit Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var (owner, shop) = await api.SignUpAsync("Cockpit Shop");
        var id = shop.ShopId!.Value;

        // A new shop isn't approved yet, and an open case shows too.
        (await admin.PostJsonAsync("/api/v1/platform/cases", new { type = "support", shopId = id, title = "Printer help" })).EnsureSuccessStatusCode();
        var attention = await admin.GetJsonAsync<List<AttentionItem>>($"/api/v1/platform/shops/{id}/attention");
        Assert.Contains(attention, a => a.Kind == "notApproved" && a.Level == "red");
        Assert.Contains(attention, a => a.Kind == "openCase" && a.Detail!.Contains("Printer help"));

        (await admin.PostJsonAsync($"/api/v1/platform/shops/{id}/message", new { text = "We fixed your printer. Please check." })).EnsureSuccessStatusCode();
        var notice = Assert.Single(await owner.GetJsonAsync<List<ShopNoticeDto>>("/api/v1/shop/admin-notices"), n => n.Action.EndsWith("/message"));
        Assert.Equal("We fixed your printer. Please check.", notice.Message);

        var timeline = await admin.GetJsonAsync<List<TimelineItem>>($"/api/v1/platform/shops/{id}/timeline");
        Assert.Contains(timeline, e => e.Kind == "case" && e.Title.Contains("Printer help"));
        Assert.Contains(timeline, e => e.Kind == "change" && e.Title.EndsWith("/message"));
    }
}
