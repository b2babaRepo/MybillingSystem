using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>A new item from a supplier bill gets a selling price from the shop's own margins; shops can rate AI results.</summary>
public sealed class AiPricingAndFeedbackTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private static NewItemSuggestion Item(string? category) => new("Thing", Catalogue.Unit.Piece, category, 18, null, null, null);

    [Fact]
    public void A_new_item_is_priced_at_cost_plus_the_shops_usual_margin_and_never_above_mrp()
    {
        var margins = ShopMargins.From([("Paint", 100m, 125m), ("Paint", 100m, 130m), ("paint", 200m, 250m), ("Tools", 100m, 110m), ("Tools", 50m, 55m), ("X", 0m, 10m)]);
        Assert.Equal(0.25m, margins.ByCategory["paint"]);
        Assert.Equal(0.25m, margins.Overall);

        // ₹100 rate, 10% off, 18% GST → ₹106.20 landed; +25% → ₹132.75 → ₹133.
        var line = new InvoiceLineGuess("Wall Putty 1kg", null, null, null, 1, null, 100, 10, 18);
        var priced = InvoicePhotos.PriceFor(line, Item("Paint"), margins, medical: false);
        Assert.Equal((133m, 25m), (priced.SellingPrice, priced.MarginPercent));
        Assert.Equal(120m, InvoicePhotos.PriceFor(line with { Mrp = 120 }, Item("Paint"), margins, false).SellingPrice);

        // A medicine sells at its MRP; with no margins to go by, the MRP or nothing.
        Assert.Equal((90m, (decimal?)null), (InvoicePhotos.PriceFor(line with { Mrp = 90 }, Item(null), margins, true) is var m ? (m.SellingPrice, m.MarginPercent) : default));
        Assert.Null(InvoicePhotos.PriceFor(line, Item(null), ShopMargins.None, false).SellingPrice);
    }

    [Fact]
    public async Task A_shop_rates_an_ai_result_and_the_team_sees_it_per_feature()
    {
        var (shop, _) = await api.SignUpAsync("Feedback Store");
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/ai/feedback", new { feature = "counter", good = true })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/ai/feedback", new { feature = "counter", good = false, note = "Read cheeni as chana" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/ai/feedback", new { feature = "nope", good = true })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.GetAsync("/api/v1/platform/ai/quality")).StatusCode);

        var admin = await AdminAsync();
        var quality = await admin.GetJsonAsync<JsonElement>("/api/v1/platform/ai/quality");
        var counter = quality.GetProperty("features").EnumerateArray().First(f => f.GetProperty("feature").GetString() == "counter");
        Assert.True(counter.GetProperty("good").GetInt32() >= 1 && counter.GetProperty("bad").GetInt32() >= 1);
        Assert.Contains(counter.GetProperty("recent").EnumerateArray(), n => n.GetProperty("note").GetString() == "Read cheeni as chana" && n.GetProperty("shopName").GetString() == "Feedback Store");
    }

    [Fact]
    public async Task What_shops_keep_or_correct_after_an_ai_read_is_counted_per_field()
    {
        var (shop, _) = await api.SignUpAsync("Outcome Store");
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/ai/outcome",
            new { feature = "purchaseBill", read = 10, kept = 7, changed = 2, removed = 1, added = 1, fields = new { quantity = 1, rate = 2, secret = 9 } })).StatusCode);
        (await shop.PostJsonAsync("/api/v1/ai/outcome", new { feature = "purchaseBill", read = 10, kept = 10, changed = 0, removed = 0, added = 0 })).EnsureSuccessStatusCode();
        // The counts must add up.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/ai/outcome", new { feature = "purchaseBill", read = 3, kept = 3, changed = 1, removed = 0, added = 0 })).StatusCode);

        var quality = await (await AdminAsync()).GetJsonAsync<JsonElement>("/api/v1/platform/ai/quality");
        var bills = quality.GetProperty("outcomes").EnumerateArray().First(o => o.GetProperty("feature").GetString() == "purchaseBill");
        Assert.True(bills.GetProperty("read").GetInt32() >= 20 && bills.GetProperty("keptPercent").GetInt32() > 0);
        Assert.True(bills.GetProperty("fields").GetProperty("rate").GetInt32() >= 2);
        Assert.False(bills.GetProperty("fields").TryGetProperty("secret", out _));
    }

    private async Task<HttpClient> AdminAsync()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Admin's own shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await using var insert = new NpgsqlCommand("INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), @u, 'Super', now(), now())", db);
            insert.Parameters.AddWithValue("u", auth.User.Id);
            await insert.ExecuteNonQueryAsync();
        }

        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var client = api.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        return client;
    }
}
