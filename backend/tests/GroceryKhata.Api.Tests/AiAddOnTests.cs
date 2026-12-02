using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// The AI add-on: sold per shop on top of any plan, with a monthly number of AI reads. A trial gets a few to try it,
/// plans don't include it, buying it never changes the plan, and counter billing reads a list into the shop's items.
/// </summary>
public sealed class AiAddOnTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private static readonly Dictionary<string, Plan> Plans = Entitlements.DefaultPlans().ToDictionary(p => p.Code);
    private static readonly DateTimeOffset Now = new(2026, 12, 2, 10, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Plans_have_no_ai_the_add_on_and_a_trial_do()
    {
        var gold = Entitlements.Compute(new Subscription { TrialEndsAt = Now.AddDays(-40), PlanCode = "pro", PaidUntil = Now.AddMonths(6) }, Plans, Now, 7);
        Assert.Equal(0, gold.AiCallsPerMonth);
        Assert.False(gold.Has(Features.BillPhoto));

        var withAddOn = Entitlements.Compute(new Subscription { TrialEndsAt = Now.AddDays(-40), PlanCode = "basic", PaidUntil = Now.AddMonths(6), AiPaidUntil = Now.AddMonths(1) }, Plans, Now, 7);
        Assert.Equal(("basic", 300), (withAddOn.PlanCode, withAddOn.AiCallsPerMonth));
        Assert.True(withAddOn.Has(Features.BillPhoto) && withAddOn.Has(Features.Ai));

        var trial = Entitlements.Compute(new Subscription { TrialEndsAt = Now.AddDays(10) }, Plans, Now, 7, trialAiCalls: 30);
        Assert.Equal(30, trial.AiCallsPerMonth);
        Assert.True(trial.Has(Features.BillPhoto));

        var held = Entitlements.Compute(new Subscription { TrialEndsAt = Now.AddDays(-40), AiPaidUntil = Now.AddMonths(1), HoldSince = Now }, Plans, Now, 7);
        Assert.Equal(0, held.AiCallsPerMonth);

        var lapsed = Entitlements.Compute(new Subscription { TrialEndsAt = Now.AddDays(-40), AiPaidUntil = Now.AddDays(-8) }, Plans, Now, 7);
        Assert.Equal(0, lapsed.AiCallsPerMonth);
    }

    [Fact]
    public async Task The_monthly_allowance_stops_at_its_limit_and_a_failed_read_is_given_back()
    {
        using var scope = api.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var (_, auth) = await api.SignUpAsync("AI Limit Store");
        var shop = auth.ShopId!.Value;
        Assert.True(await AiAddOn.TryTakeAsync(db, shop, 202612, 2, default));
        Assert.True(await AiAddOn.TryTakeAsync(db, shop, 202612, 2, default));
        Assert.False(await AiAddOn.TryTakeAsync(db, shop, 202612, 2, default));
        await AiAddOn.GiveBackAsync(db, shop, 202612, default);
        Assert.True(await AiAddOn.TryTakeAsync(db, shop, 202612, 2, default));
        Assert.True(await AiAddOn.TryTakeAsync(db, shop, 202701, 2, default)); // a new month starts again
    }

    [Fact]
    public async Task A_shop_without_the_add_on_is_asked_to_buy_it_and_paying_opens_it_without_changing_the_plan()
    {
        var (shop, auth) = await api.SignUpAsync("AI Buyer Store");
        var shopId = auth.ShopId!.Value;
        using (var scope = api.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Subscriptions.Add(new Subscription { ShopId = shopId, TrialEndsAt = DateTimeOffset.UtcNow.AddDays(-1), CompPlanCode = "basic" });
            await db.SaveChangesAsync();
        }

        await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true });
        var refused = await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "2 kilo aata" });
        Assert.Equal(HttpStatusCode.PaymentRequired, refused.StatusCode);
        Assert.Equal("ai", JsonDocument.Parse(await refused.Content.ReadAsStringAsync()).RootElement.GetProperty("addOn").GetString());
        var before = await shop.GetJsonAsync<JsonElement>("/api/v1/ai/usage");
        Assert.Equal(0, before.GetProperty("allowance").GetInt32());
        Assert.Equal(999m, before.GetProperty("addOn").GetProperty("priceYear1").GetDecimal());
        // The shop's plan list doesn't show the add-on as a plan.
        Assert.DoesNotContain((await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).Plans, p => p.Code == "ai");

        var billing = await AdminAsync("Billing");
        var paid = await (await billing.PostJsonAsync($"/api/v1/platform/shops/{shopId}/payments", new { planCode = "ai", term = "year1", method = "upi", reference = "AI-" + Random.Shared.Next(100000, 999999) })).ReadAsync<PaymentDto>();
        Assert.Equal(999m, paid.Amount);

        var view = await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription");
        Assert.Equal((SubscriptionStatus.Complimentary, "basic"), (view.Status, view.PlanCode));
        var after = await shop.GetJsonAsync<JsonElement>("/api/v1/ai/usage");
        Assert.Equal(300, after.GetProperty("allowance").GetInt32());

        (await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "2 kilo aata" })).EnsureSuccessStatusCode();
        Assert.Equal(1, (await shop.GetJsonAsync<JsonElement>("/api/v1/ai/usage")).GetProperty("used").GetInt32());

        // Refunded: the add-on's time is taken off, the plan is untouched.
        (await billing.PostJsonAsync($"/api/v1/platform/payments/{paid.Id}/refund", new { })).EnsureSuccessStatusCode();
        Assert.Equal(0, (await shop.GetJsonAsync<JsonElement>("/api/v1/ai/usage")).GetProperty("allowance").GetInt32());
        Assert.Equal("basic", (await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).PlanCode);
    }

    [Fact]
    public async Task A_list_at_the_counter_becomes_the_shops_items_at_its_own_prices()
    {
        var (shop, _) = await api.SignUpAsync("Counter List Store");
        var aata = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = aata, name = "Aata", unit = "kg", sellingPrice = 42m })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "2 kilo aata" })).StatusCode);
        await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true });

        var draft = await (await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "2 kilo aata" })).ReadAsync<JsonElement>();
        var line = draft.GetProperty("lines")[0];
        Assert.Equal(aata, line.GetProperty("productId").GetGuid());
        Assert.Equal((2m, 42m, "kg"), (line.GetProperty("quantity").GetDecimal(), line.GetProperty("price").GetDecimal(), line.GetProperty("unit").GetString()));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "" })).StatusCode);
    }

    [Fact]
    public void Matching_uses_the_same_common_list_item_and_converts_grams()
    {
        Guid small = Guid.NewGuid(), large = Guid.NewGuid(), sugar = Guid.NewGuid();
        CounterItem[] products =
        [
            new(small, "Tata Salt 500g", 7, Catalogue.Unit.Packet, 14m, false, 5),
            new(large, "Tata Salt 1kg", 7, Catalogue.Unit.Packet, 28m, true, 5),
            new(sugar, "Cheeni", null, Catalogue.Unit.Kg, 45m, false, 10),
        ];
        Planner.ReadLine[] read =
        [
            new("namak", 7, "Salt", 1, null, Planner.ReadConfidence.High, null),
            new("500 gram cheeni", null, "Cheeni", 500, Catalogue.Unit.G, Planner.ReadConfidence.High, null),
            new("kuch aur", null, "Something", 1, null, Planner.ReadConfidence.Low, null),
        ];
        var lines = Ledger.CounterAi.Match(read, products.Select(p => new Ledger.CounterAi.ShopItem(p.Id, p.Name, p.CatalogueItemId, p.Unit, p.Price, p.IsDefault, p.Stock)).ToList());
        Assert.Equal((large, 28m, Planner.ReadConfidence.High), (lines[0].ProductId, lines[0].Price, lines[0].Confidence));
        Assert.Contains(lines[0].Choices, c => c.Id == small);
        Assert.Equal((sugar, 0.5m, Planner.ReadConfidence.Medium), (lines[1].ProductId, lines[1].Quantity, lines[1].Confidence));
        Assert.Null(lines[2].ProductId);
    }

    private sealed record CounterItem(Guid Id, string Name, int? CatalogueItemId, Catalogue.Unit Unit, decimal Price, bool IsDefault, decimal Stock);

    private async Task<HttpClient> AdminAsync(string role)
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Admin's own shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await using var insert = new NpgsqlCommand("INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), @u, @r, now(), now())", db);
            insert.Parameters.AddWithValue("u", auth.User.Id);
            insert.Parameters.AddWithValue("r", role);
            await insert.ExecuteNonQueryAsync();
        }

        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var client = api.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        return client;
    }
}
