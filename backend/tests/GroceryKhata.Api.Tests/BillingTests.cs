using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Identity;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Shop subscriptions: trial, paying by UPI with an offer, Free limits, free grants, holds, refunds, the admin agent.</summary>
[Collection(ApiCollection.Name)]
public sealed class BillingTests(ApiFactory api)
{
    [Fact]
    public async Task A_new_shop_starts_on_a_30_day_pro_trial_and_sees_the_plans()
    {
        var (shop, _) = await api.SignUpAsync();
        var view = await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription");
        Assert.Equal((SubscriptionStatus.Trial, "pro"), (view.Status, view.PlanCode));
        Assert.InRange(view.DaysLeft!.Value, 29, 30);
        Assert.Equal(["free", "basic", "silver", "pro", "jewellery"], view.Plans.Select(p => p.Code));
        Assert.Equal(["Free", "Basic", "Silver", "Gold", "Jewellery"], view.Plans.Select(p => p.Name));
        Assert.Equal(499m, view.Plans.Single(p => p.Code == "basic").PriceYear1);
    }

    [Fact]
    public async Task A_shop_pays_by_upi_with_the_welcome_offer_and_a_billing_admin_confirms_it()
    {
        var (shop, auth) = await api.SignUpAsync();
        var quote = await (await shop.PostJsonAsync("/api/v1/subscription/quote", new { planCode = "basic", term = "year1", offerCode = "welcome299" })).ReadAsync<Quote>();
        Assert.Equal((299m, "WELCOME299", (string?)null), (quote.Amount, quote.OfferCode, quote.Error));

        var utr = "4" + Random.Shared.NextInt64(10_000_000_000, 99_999_999_999);
        var claim = await (await shop.PostJsonAsync("/api/v1/subscription/claims", new { planCode = "basic", term = "year1", offerCode = "WELCOME299", upiRef = utr })).ReadAsync<ClaimDto>();
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync("/api/v1/subscription/claims", new { planCode = "basic", term = "year1", upiRef = utr })).StatusCode);

        // Nothing changes until someone who handles money checks it. Support can't; billing can.
        var support = await AdminAsync("Support");
        Assert.Equal(HttpStatusCode.Forbidden, (await support.PostJsonAsync($"/api/v1/platform/claims/{claim.Id}/confirm", new { })).StatusCode);
        var billing = await AdminAsync("Billing");
        var payment = await (await billing.PostJsonAsync($"/api/v1/platform/claims/{claim.Id}/confirm", new { })).ReadAsync<PaymentDto>();
        Assert.Equal(299m, payment.Amount);
        Assert.StartsWith("GK/", payment.InvoiceNo);

        var view = await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription");
        Assert.Equal((SubscriptionStatus.Active, "basic"), (view.Status, view.PlanCode));
        Assert.InRange(view.DaysLeft!.Value, 394, 396); // a year after the 30-day trial it paid during

        // The welcome price is for the first payment only.
        var again = await (await shop.PostJsonAsync("/api/v1/subscription/quote", new { planCode = "basic", term = "year1", offerCode = "WELCOME299" })).ReadAsync<Quote>();
        Assert.NotNull(again.Error);

        // Refund within 7 days takes the year back off.
        Assert.Equal(HttpStatusCode.NoContent, (await billing.PostJsonAsync($"/api/v1/platform/payments/{payment.Id}/refund", new { })).StatusCode);
        Assert.NotEqual(SubscriptionStatus.Active, (await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).Status);
        _ = auth;
    }

    [Fact]
    public async Task After_the_trial_a_shop_on_free_keeps_its_khata_but_not_reports_or_trade_features()
    {
        var (shop, auth) = await api.SignUpAsync();
        await EndTrialAsync(auth.ShopId!.Value);

        var view = await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription");
        Assert.Equal(SubscriptionStatus.Free, view.Status);
        var month = await shop.GetAsync($"/api/v1/reports/month?month={DateTime.UtcNow:yyyy-MM}");
        Assert.Equal(HttpStatusCode.PaymentRequired, month.StatusCode);
        Assert.Equal(HttpStatusCode.PaymentRequired, (await shop.GetAsync("/api/v1/challans")).StatusCode);

        // The shop's own khata keeps working on Free.
        var customer = await KhataTests.CreateCustomerAsync(shop, "Anita");
        await KhataTests.AddEntryAsync(shop, customer, "credit", 200m);
        Assert.Equal(HttpStatusCode.OK, (await shop.GetAsync("/api/v1/reports/dues")).StatusCode);
    }

    [Fact]
    public async Task Free_access_and_holds_follow_the_admin_roles()
    {
        var (shop, auth) = await api.SignUpAsync();
        var shopId = auth.ShopId!.Value;
        await EndTrialAsync(shopId);
        var approver = await AdminAsync("Approver");
        var super = await AdminAsync("Super");

        Assert.Equal(HttpStatusCode.Forbidden, (await approver.PostJsonAsync($"/api/v1/platform/shops/{shopId}/complimentary", new { planCode = "pro", months = 12, reason = "Pilot shop" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await approver.PostJsonAsync($"/api/v1/platform/shops/{shopId}/complimentary", new { planCode = "pro", months = 3, reason = "Pilot shop" })).StatusCode);
        Assert.Equal(SubscriptionStatus.Complimentary, (await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).Status);
        Assert.Equal(HttpStatusCode.NoContent, (await super.PostJsonAsync($"/api/v1/platform/shops/{shopId}/complimentary", new { planCode = "pro", reason = "Founding shop, free for life" })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await approver.PostJsonAsync($"/api/v1/platform/shops/{shopId}/hold", new { reason = "Disputed payment" })).StatusCode);
        var held = await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription");
        Assert.Equal((SubscriptionStatus.OnHold, "Disputed payment"), (held.Status, held.HoldReason));
        Assert.Equal(HttpStatusCode.PaymentRequired, (await shop.GetAsync("/api/v1/challans")).StatusCode);

        await approver.PostJsonAsync($"/api/v1/platform/shops/{shopId}/release", new { });
        Assert.Equal(SubscriptionStatus.Complimentary, (await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).Status);
    }

    [Fact]
    public async Task The_agent_suggests_extending_a_busy_shops_trial_and_only_an_approver_carries_it_out()
    {
        var (shop, auth) = await api.SignUpAsync("Busy Kirana");
        var shopId = auth.ShopId!.Value;
        for (var i = 0; i < 10; i++)
        {
            await shop.PostJsonAsync("/api/v1/bills", new
            {
                id = Guid.CreateVersion7(), lines = new[] { new { name = "Atta", quantity = 1m, unit = "kg", unitPrice = 45m } }, paidAmount = 45m,
            });
        }

        await EndTrialAsync(shopId, daysAgo: 3);
        var super = await AdminAsync("Super");
        await super.PostJsonAsync("/api/v1/platform/agent/run", new { });
        var suggestion = Assert.Single(await super.GetJsonAsync<List<ProposalDto>>("/api/v1/platform/agent/suggestions"), p => p.ShopId == shopId);
        Assert.Equal((ProposalKind.ExtendTrial, 14), (suggestion.Kind, suggestion.Days));

        var support = await AdminAsync("Support");
        Assert.Equal(HttpStatusCode.Forbidden, (await support.PostJsonAsync($"/api/v1/platform/agent/suggestions/{suggestion.Id}/approve", new { })).StatusCode);
        var approver = await AdminAsync("Approver");
        Assert.Equal(HttpStatusCode.NoContent, (await approver.PostJsonAsync($"/api/v1/platform/agent/suggestions/{suggestion.Id}/approve", new { })).StatusCode);
        Assert.Equal(SubscriptionStatus.Trial, (await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).Status);

        var briefing = await super.GetJsonAsync<Briefing>("/api/v1/platform/agent/briefing");
        Assert.True(briefing.Trials >= 1);
    }

    /// <summary>Moves a shop's trial end into the past (as if 30 days went by).</summary>
    private async Task EndTrialAsync(Guid shopId, int daysAgo = 1)
    {
        await using var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata");
        await db.OpenAsync();
        await using var upsert = new NpgsqlCommand("""
            INSERT INTO subscriptions (id, shop_id, trial_ends_at, referral_rewarded, created_at, updated_at)
            VALUES (gen_random_uuid(), @s, now() - make_interval(days => @d), false, now(), now())
            ON CONFLICT (shop_id) DO UPDATE SET trial_ends_at = now() - make_interval(days => @d)
            """, db);
        upsert.Parameters.AddWithValue("s", shopId);
        upsert.Parameters.AddWithValue("d", daysAgo);
        await upsert.ExecuteNonQueryAsync();
    }

    [Fact]
    public async Task A_billing_admin_opens_a_shop_for_a_shopkeeper_who_then_signs_in_with_the_one_time_password()
    {
        var support = await AdminAsync("Support");
        var phone = ApiFactory.NewPhone();
        var body = new { shopName = "Gupta Kirana", ownerName = "Ramesh Gupta", phone, area = "Lalpur", type = "Kirana", language = "hi" };
        Assert.Equal(HttpStatusCode.Forbidden, (await support.PostJsonAsync("/api/v1/platform/shops", body)).StatusCode);

        var approver = await AdminAsync("Billing");
        var created = await (await approver.PostJsonAsync("/api/v1/platform/shops", body)).ReadAsync<GroceryKhata.Api.Shops.CreatedShop>();
        Assert.True(created.NewAccount);
        Assert.Matches(@"^GKS-\d{6,}$", created.ShopCode);
        var found = await approver.GetJsonAsync<List<GroceryKhata.Api.Shops.PlatformShopRow>>($"/api/v1/platform/shops?status=all&q={created.ShopCode}");
        // The search matches part of a code (GKS-000012 also finds GKS-0000120 in a full test run), so pick the exact one.
        var exact = Assert.Single(found, s => s.ShopCode == created.ShopCode);
        Assert.Equal(created.ShopId, exact.Id);
        Assert.NotNull(created.TempPassword);

        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = created.TempPassword })).ReadAsync<AuthResponse>();
        Assert.Equal(created.ShopId, signedIn.ShopId);
        var owner = api.CreateClient();
        owner.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        Assert.Equal(SubscriptionStatus.Trial, (await owner.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).Status);

        // The same number again: refused until an SMS code proves it, or whoever opened the account would get the shop.
        Assert.Equal(HttpStatusCode.BadRequest, (await approver.PostJsonAsync("/api/v1/platform/shops", body)).StatusCode);
        var sms = api.CreateClient();
        await sms.PostJsonAsync("/api/v1/auth/otp/send", new { phone });
        var code = api.Services.GetRequiredService<GroceryKhata.Api.Identity.DevSmsSender>().LastCodeFor(GroceryKhata.Api.Common.PhoneNumber.Normalize(phone)!);
        (await sms.PostJsonAsync("/api/v1/auth/otp/verify", new { phone, code })).EnsureSuccessStatusCode();

        // Then a second shop for the same owner, no new password.
        var second = await (await approver.PostJsonAsync("/api/v1/platform/shops", body)).ReadAsync<GroceryKhata.Api.Shops.CreatedShop>();
        Assert.False(second.NewAccount);
        Assert.Null(second.TempPassword);
    }

    [Fact]
    public async Task A_billing_admin_adds_a_plan_takes_it_off_sale_and_moves_a_paid_shop_to_another_plan()
    {
        var billing = await AdminAsync("Billing");
        var name = "Platinum" + Random.Shared.Next(1000, 9999);
        var body = new { name, priceMonthly = 299m, priceYear1 = 2999m, priceYear3 = 6999m, priceYear5 = 9999m, features = new[] { "reports", "staff" }, maxCustomers = (int?)null, maxStaff = 10, whatsAppPerMonth = 1000 };
        var plans = await (await billing.PostJsonAsync("/api/v1/platform/plans", body)).ReadAsync<List<PlanDto>>();
        var added = plans.Single(p => p.Name == name);
        Assert.True(added.IsActive);
        Assert.Equal(HttpStatusCode.Conflict, (await billing.PostJsonAsync("/api/v1/platform/plans", body)).StatusCode);

        // Off sale: no longer offered to shops. Free can't be taken off.
        await billing.PostJsonAsync($"/api/v1/platform/plans/{added.Code}/active?active=false", new { });
        var (shop, auth) = await api.SignUpAsync();
        Assert.DoesNotContain((await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription")).Plans, p => p.Code == added.Code);
        Assert.Equal(HttpStatusCode.Conflict, (await billing.PostJsonAsync("/api/v1/platform/plans/free/active?active=false", new { })).StatusCode);

        // A shop on trial has nothing to move; once paid for Basic it moves to Silver and keeps its dates.
        Assert.Equal(HttpStatusCode.Conflict, (await billing.PostJsonAsync($"/api/v1/platform/shops/{auth.ShopId}/plan", new { planCode = "silver", reason = "Plan correction" })).StatusCode);
        var recorded = await (await billing.PostJsonAsync($"/api/v1/platform/shops/{auth.ShopId}/payments", new { planCode = "basic", term = "year1", method = "cash", reference = "R-77" })).ReadAsync<PaymentDto>();

        // The bill opens from its link without signing in; a wrong link shows nothing.
        var anyone = api.CreateClient();
        var bill = await anyone.GetJsonAsync<InvoiceView>($"/api/v1/bills/plan/{recorded.Id}?t={recorded.BillToken}");
        Assert.Equal((recorded.InvoiceNo, "Basic", 499m, "R-77"), (bill.InvoiceNo, bill.PlanName, bill.Amount, bill.Reference));
        Assert.Matches("^GKS-", bill.ShopCode);
        Assert.Equal(HttpStatusCode.NotFound, (await anyone.GetAsync($"/api/v1/bills/plan/{recorded.Id}?t=0000")).StatusCode);
        var before = await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription");
        Assert.Equal(HttpStatusCode.NoContent, (await billing.PostJsonAsync($"/api/v1/platform/shops/{auth.ShopId}/plan", new { planCode = "silver", reason = "Plan correction" })).StatusCode);
        var after = await shop.GetJsonAsync<SubscriptionView>("/api/v1/subscription");
        Assert.Equal(("silver", "Silver", before.EndsAt), (after.PlanCode, after.PlanName, after.EndsAt));
        Assert.Contains("staff", after.Features);

        // The shop list filters by plan.
        var silverShops = await billing.GetJsonAsync<List<GroceryKhata.Api.Shops.PlatformShopRow>>("/api/v1/platform/shops?status=all&plan=silver");
        Assert.Contains(silverShops, r => r.Id == auth.ShopId);
        Assert.All(silverShops, r => Assert.Equal("silver", r.PlanCode));
        var paid = await billing.GetJsonAsync<List<GroceryKhata.Api.Shops.PlatformShopRow>>("/api/v1/platform/shops?status=all&plan=paid");
        var row = paid.Single(r => r.Id == auth.ShopId);
        Assert.Equal((SubscriptionStatus.Active, after.EndsAt), (row.PlanStatus, row.PlanEndsAt));
    }

    /// <summary>A new account given a platform-admin role directly in the database, then signed in.</summary>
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
