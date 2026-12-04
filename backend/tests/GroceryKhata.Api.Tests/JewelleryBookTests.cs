using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Girvi loans, savings schemes, orders and repairs, and approval memos at a jewellery shop.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryBookTests(ApiFactory api)
{
    private static readonly DateOnly Jan1 = new(2026, 1, 1);

    [Fact]
    public void Girvi_interest_counts_full_months_or_days()
    {
        // Month-wise: any part of a month is a whole month.
        Assert.Equal(200m, GirviMath.Interest(10_000m, 2m, false, Jan1, new DateOnly(2026, 1, 10), []));
        Assert.Equal(200m, GirviMath.Interest(10_000m, 2m, false, Jan1, new DateOnly(2026, 2, 1), []));
        Assert.Equal(400m, GirviMath.Interest(10_000m, 2m, false, Jan1, new DateOnly(2026, 2, 2), []));
        // Day-wise: 45 days is a month and a half.
        Assert.Equal(300m, GirviMath.Interest(10_000m, 2m, true, Jan1, Jan1.AddDays(45), []));
        // ₹5,000 of principal paid back on day 30: the rest of the time runs on ₹5,000.
        Assert.Equal(250m, GirviMath.Interest(10_000m, 2m, true, Jan1, Jan1.AddDays(45), [(Jan1.AddDays(30), 5_000m)]));
    }

    [Fact]
    public void Compound_girvi_adds_unpaid_interest_to_the_principal_each_year()
    {
        // ₹10,000 at 2% a month, month-wise, two years: year one earns ₹2,400, added; year two earns 2% on ₹12,400.
        Assert.Equal((2_976m, 2_400m), GirviMath.Compound(10_000m, 2m, false, Jan1, Jan1.AddYears(2), []));
        // ₹1,000 of interest paid in year one: only ₹1,400 is added, and year two runs on ₹11,400 (₹2,736). The interest
        // not added is that ₹1,000 plus ₹2,736; less the ₹1,000 paid, ₹2,736 is still owed.
        Assert.Equal((3_736m, 1_400m), GirviMath.Compound(10_000m, 2m, false, Jan1, Jan1.AddYears(2), [(Jan1.AddMonths(6), 1_000m, 0m)]));
        var loan = new GirviLoan { Items = "Chain", Metal = "gold", Principal = 10_000m, RatePerMonth = 2m, PledgedOn = Jan1, CompoundYearly = true };
        var paid = new GirviPayment { PaidOn = Jan1.AddMonths(6), Amount = 1_000m, InterestPart = 1_000m };
        Assert.Equal((2_736m, 11_400m, 1_400m), JewelleryBookEndpoints.Owed(loan, [paid], Jan1.AddYears(2)));
        // Inside the first year it is the same as simple interest.
        Assert.Equal((1_200m, 0m), GirviMath.Compound(10_000m, 2m, false, Jan1, Jan1.AddMonths(6), []));
    }

    [Fact]
    public async Task A_top_up_lends_more_on_the_same_pledge_up_to_its_value()
    {
        var (shop, _) = await api.SignUpGstAsync("Annapurna Sarafa");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        var customer = await Customer(shop, "Gopal");
        // 20 g at 91.6% = 18.32 g fine × ₹10,000 = ₹1,83,200 pledge value.
        var loan = await (await shop.PostJsonAsync("/api/v1/jewellery/girvi", new { customerId = customer, items = "Bangles", metal = "gold", gross = 20m, reading = 91.6m, principal = 100_000m, ratePerMonth = 1m, compoundYearly = true }))
            .ReadAsync<GirviDto>();
        Assert.True(loan.CompoundYearly);

        var more = await (await shop.PostJsonAsync($"/api/v1/jewellery/girvi/{loan.Id}/top-up", new { amount = 50_000m, mode = "cash" })).ReadAsync<GirviDto>();
        Assert.Equal(150_000m, more.PrincipalLeft);
        Assert.Equal(-50_000m, more.Payments.Single().Amount);
        var tooMuch = await shop.PostJsonAsync($"/api/v1/jewellery/girvi/{loan.Id}/top-up", new { amount = 40_000m, mode = "cash" });
        Assert.Equal(HttpStatusCode.BadRequest, tooMuch.StatusCode);

        // Both amounts left the drawer.
        var drawer = await shop.GetJsonAsync<CashCountDto>("/api/v1/cash-count");
        Assert.Equal(-150_000m, drawer.CashIn - drawer.CashOut);
    }

    [Fact]
    public async Task A_girvi_is_watched_against_todays_gold_value_and_cannot_start_above_it()
    {
        var (shop, _) = await api.SignUpGstAsync("Lakshmi Sarafa");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        var customer = await Customer(shop, "Mohan");
        // 10 g at 100% = 10 g fine × ₹10,000 = ₹1,00,000: lending more than that is refused.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/girvi",
            new { customerId = customer, items = "Coin", metal = "gold", gross = 10m, reading = 100m, principal = 100_001m, ratePerMonth = 0m })).StatusCode);
        var loan = await (await shop.PostJsonAsync("/api/v1/jewellery/girvi",
            new { customerId = customer, items = "Coin", metal = "gold", gross = 10m, reading = 100m, principal = 80_000m, ratePerMonth = 0m })).ReadAsync<GirviDto>();
        Assert.Equal((100_000m, 80m), (loan.ValueToday, loan.CoverPercent));

        // Gold falls to ₹7,500 a gram: the same ₹80,000 is now more than the gold is worth.
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 7_500m } } });
        var now = (await shop.GetJsonAsync<List<GirviDto>>("/api/v1/jewellery/girvi")).Single(g => g.Id == loan.Id);
        Assert.Equal((75_000m, 106.7m), (now.ValueToday, now.CoverPercent));
    }

    [Fact]
    public void A_scheme_instalment_counts_as_missed_a_week_after_its_date()
    {
        var start = new DateOnly(2026, 1, 10);
        // Second instalment falls on 10 Feb: still fine on 17 Feb, missed from 18 Feb.
        Assert.Equal(0, JewelleryBookEndpoints.MissedInstalments(start, 11, 1, new DateOnly(2026, 2, 17)));
        Assert.Equal(1, JewelleryBookEndpoints.MissedInstalments(start, 11, 1, new DateOnly(2026, 2, 18)));
        Assert.Equal(0, JewelleryBookEndpoints.MissedInstalments(start, 11, 2, new DateOnly(2026, 2, 18)));
        Assert.Equal(10, JewelleryBookEndpoints.MissedInstalments(start, 11, 1, new DateOnly(2027, 6, 1)));
    }

    [Fact]
    public async Task A_scheme_ends_within_a_year_and_girvi_cash_stays_under_the_shops_limit()
    {
        var (shop, _) = await api.SignUpGstAsync("Ganesh Sarafa");
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/schemes", new { name = "Gold 12", months = 12, instalment = 5_000m })).StatusCode);
        (await shop.PostJsonAsync("/api/v1/jewellery/schemes", new { name = "Gold 11", months = 11, instalment = 5_000m })).EnsureSuccessStatusCode();

        // A lower cash limit for the test: ₹50,000.
        (await shop.PutJsonAsync("/api/v1/shop", new { name = "Ganesh Sarafa", cashReceiptLimit = 50_000m })).EnsureSuccessStatusCode();
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        var customer = await Customer(shop, "Ramesh");
        var loan = await (await shop.PostJsonAsync("/api/v1/jewellery/girvi", new { customerId = customer, items = "Kada", metal = "gold", gross = 20m, reading = 100m, principal = 100_000m, ratePerMonth = 0m }))
            .ReadAsync<GirviDto>();
        (await shop.PostJsonAsync($"/api/v1/jewellery/girvi/{loan.Id}/payments", new { amount = 40_000m, mode = "cash" })).EnsureSuccessStatusCode();
        // Another ₹10,000 in cash today makes ₹50,000: refused; by UPI it is fine.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/jewellery/girvi/{loan.Id}/payments", new { amount = 10_000m, mode = "cash" })).StatusCode);
        (await shop.PostJsonAsync($"/api/v1/jewellery/girvi/{loan.Id}/payments", new { amount = 10_000m, mode = "upi" })).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Gujarat_rules_warn_about_the_licence_the_interest_cap_and_notice_before_sale()
    {
        var (shop, _) = await api.SignUpGstAsync("Surat Sarafa");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        var customer = await Customer(shop, "Kanu");
        var loan = await (await shop.PostJsonAsync("/api/v1/jewellery/girvi", new { customerId = customer, items = "Chain", metal = "gold", gross = 10m, reading = 100m, principal = 50_000m, ratePerMonth = 2m }))
            .ReadAsync<GirviDto>();
        Assert.Empty(loan.Warnings!);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync("/api/v1/shop", new { name = "Surat Sarafa", girviState = "atlantis" })).StatusCode);
        (await shop.PutJsonAsync("/api/v1/shop", new { name = "Surat Sarafa", girviState = "gujarat", girviMaxYearlyRate = 18m })).EnsureSuccessStatusCode();
        var warned = (await shop.GetJsonAsync<List<GirviDto>>("/api/v1/jewellery/girvi")).Single();
        Assert.Equal(["no_licence:Gujarat Money-Lenders Act, 2011", "over_cap:24:18"], warned.Warnings!);

        (await shop.PutJsonAsync("/api/v1/shop", new { name = "Surat Sarafa", girviLicence = "ML/AHD/1234", girviMaxYearlyRate = 0m })).EnsureSuccessStatusCode();
        Assert.Empty((await shop.GetJsonAsync<List<GirviDto>>("/api/v1/jewellery/girvi")).Single().Warnings!);
        // Past the due date, the notice before sale is shown.
        Assert.Equal(["notice:15"], GirviRules.Warnings(new GirviRuleSet(GirviRules.States["gujarat"], "ML/1", null, 15), 1m, overdue: true));
    }

    [Fact]
    public async Task A_scheme_bonus_is_at_most_one_instalment()
    {
        var (shop, _) = await api.SignUpGstAsync("Bonus Sarafa");
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/schemes", new { name = "Too generous", months = 2, instalment = 100m, bonus = 100_000m })).StatusCode);
        (await shop.PostJsonAsync("/api/v1/jewellery/schemes", new { name = "Pay 11 get 1", months = 11, instalment = 5_000m, bonus = 5_000m })).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task The_price_page_lists_the_jewellery_plan_without_signing_in()
    {
        var plans = await api.CreateClient().GetJsonAsync<List<GroceryKhata.Api.Billing.PublicPlanDto>>("/api/v1/plans/public");
        var jewellery = plans.Single(p => p.Code == "jewellery");
        Assert.Equal((4999m, (int?)null), (jewellery.PriceYear1, jewellery.MaxCustomers));
    }

    private static async Task<Guid> Customer(HttpClient shop, string name)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id, name })).EnsureSuccessStatusCode();
        return id;
    }

    [Fact]
    public async Task A_girvi_loan_leaves_the_drawer_and_closes_when_paid_back()
    {
        var (shop, _) = await api.SignUpGstAsync("Lakshmi Sarafa");
        var customer = await Customer(shop, "Ramu");
        var loan = await (await shop.PostJsonAsync("/api/v1/jewellery/girvi", new { customerId = customer, items = "Gold chain", metal = "gold", gross = 10m, reading = 91.6m, principal = 30_000m, ratePerMonth = 1.5m }))
            .ReadAsync<GirviDto>();
        Assert.Equal((1, 9.160m, 30_000m), (loan.Number, loan.Fine, loan.PrincipalLeft));
        Assert.Equal(450m, loan.InterestDue); // the first month counts in full at once

        var paid = await (await shop.PostJsonAsync($"/api/v1/jewellery/girvi/{loan.Id}/payments", new { amount = 30_450m, mode = "cash" })).ReadAsync<GirviDto>();
        Assert.NotNull(paid.ClosedOn);
        Assert.Equal((450m, 30_000m), (paid.Payments[0].InterestPart, paid.Payments[0].PrincipalPart));

        // The drawer: ₹30,000 out, ₹30,450 back.
        var drawer = await shop.GetJsonAsync<CashCountDto>("/api/v1/cash-count");
        Assert.Equal(450m, drawer.CashIn - drawer.CashOut);

        var tooMuch = await shop.PostJsonAsync($"/api/v1/jewellery/girvi/{loan.Id}/payments", new { amount = 10m });
        Assert.Equal(HttpStatusCode.BadRequest, tooMuch.StatusCode);
    }

    [Fact]
    public async Task A_gram_scheme_saves_gold_at_each_days_rate_and_the_rise_comes_off_the_bill()
    {
        var (shop, _) = await api.SignUpGstAsync("Swarna Bachat");
        async Task Rate(decimal r) => await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m }, new { metal = "gold", purity = 916, sellPerGram = r } } });
        var customer = await Customer(shop, "Kavita");
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/schemes", new { name = "Gold 3", months = 3, instalment = 7_000m, kind = "grams" })).StatusCode);
        var plan = await (await shop.PostJsonAsync("/api/v1/jewellery/schemes", new { name = "Gold 3", months = 3, instalment = 7_000m, kind = "grams", purity = 916 })).ReadAsync<SchemePlanDto>();
        Assert.Equal(("grams", 916), (plan.Kind, plan.Purity));
        var member = await (await shop.PostJsonAsync("/api/v1/jewellery/schemes/members", new { planId = plan.Id, customerId = customer })).ReadAsync<SchemeMemberDto>();

        // ₹7,000 at ₹7,000/g = 1 g; at ₹7,000/g again = 1 g; at ₹8,750/g = 0.8 g: 2.8 g for ₹21,000.
        foreach (var r in new[] { 7_000m, 7_000m, 8_750m })
        {
            await Rate(r);
            member = await (await shop.PostJsonAsync($"/api/v1/jewellery/schemes/members/{member.Id}/instalments", new { entryId = Guid.CreateVersion7(), mode = "upi" })).ReadAsync<SchemeMemberDto>();
        }

        Assert.Equal((true, 2.8m, 21_000m), (member.Complete, member.Grams, member.PaidTotal));
        // Today 22K is ₹9,000/g: 2.8 g is worth ₹25,200, ₹4,200 more than paid. It comes off the making (₹5,000) first.
        await Rate(9_000m);
        var chain = new { name = "Chain", metal = "gold", purity = 916, gross = 10m, makingType = "per_gram", makingValue = 500m, huid = "GS12CH" };
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId = customer, lines = new[] { chain }, schemeMemberId = member.Id })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal((4_200m, 800m, 90_800m), (quote.SchemeDiscount, quote.Lines[0].MakingAmount, quote.Taxable));

        // Gold falls below what was paid: nothing extra comes off, and the ₹21,000 on the khata still pays.
        await Rate(6_000m);
        var down = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId = customer, lines = new[] { chain }, schemeMemberId = member.Id })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal((0m, 21_000m), (down.SchemeDiscount, down.KhataAdvance));
    }

    [Fact]
    public async Task A_finished_scheme_takes_its_bonus_off_making_and_the_instalments_pay_the_bill()
    {
        var (shop, _) = await api.SignUpGstAsync("Ganesh Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        var customer = await Customer(shop, "Sunita");
        var plan = await (await shop.PostJsonAsync("/api/v1/jewellery/schemes", new { name = "Swarna 3", months = 3, instalment = 10_000m, bonus = 2_000m })).ReadAsync<SchemePlanDto>();
        var member = await (await shop.PostJsonAsync("/api/v1/jewellery/schemes/members", new { planId = plan.Id, customerId = customer })).ReadAsync<SchemeMemberDto>();
        for (var i = 0; i < 3; i++)
        {
            member = await (await shop.PostJsonAsync($"/api/v1/jewellery/schemes/members/{member.Id}/instalments", new { entryId = Guid.CreateVersion7(), mode = "cash" })).ReadAsync<SchemeMemberDto>();
        }

        Assert.True(member.Complete);
        var ring = new { name = "Ring", metal = "gold", purity = 999, gross = 3m, makingType = "per_piece", makingValue = 3_000m, huid = "RR11SS" };
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId = customer, lines = new[] { ring }, schemeMemberId = member.Id })).ReadAsync<JewelleryQuoteDto>();
        // 3 g × ₹10,000 = ₹30,000 + making ₹3,000 − bonus ₹2,000 = ₹31,000 taxable; ₹930 GST.
        Assert.Equal((2_000m, 31_000m, 31_930m, 30_000m), (quote.SchemeDiscount, quote.Taxable, quote.Total, quote.KhataAdvance));

        var bill = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId = customer, lines = new[] { ring }, schemeMemberId = member.Id, moneyPaid = 1_930m, mode = "cash" });
        Assert.Equal(HttpStatusCode.OK, bill.StatusCode);
        var after = (await shop.GetJsonAsync<List<SchemeMemberDto>>("/api/v1/jewellery/schemes/members?status=all")).Single();
        Assert.NotNull(after.RedeemedBillId);
        var again = await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId = customer, lines = new[] { ring }, schemeMemberId = member.Id });
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);
    }

    [Fact]
    public async Task A_repair_is_billed_at_18_percent_and_an_order_takes_an_advance()
    {
        var (shop, _) = await api.SignUpGstAsync("Kundan Jewellers");
        var customer = await Customer(shop, "Asha");
        var due = DateTime.UtcNow.AddHours(5.5).AddDays(5).ToString("yyyy-MM-dd");
        var order = await (await shop.PostJsonAsync("/api/v1/jewellery/orders", new { kind = "order", customerId = customer, description = "Mangalsutra, 22K", metal = "gold", purity = 916, weight = 12m, dueOn = due })).ReadAsync<JewelleryOrderDto>();
        order = await (await shop.PostJsonAsync($"/api/v1/jewellery/orders/{order.Id}/advance", new { entryId = Guid.CreateVersion7(), amount = 20_000m, mode = "upi" })).ReadAsync<JewelleryOrderDto>();
        Assert.Equal(20_000m, order.Advance);

        var repair = await (await shop.PostJsonAsync("/api/v1/jewellery/orders", new { kind = "repair", customerId = customer, description = "Payal hook", metal = "silver", weight = 40m, dueOn = due })).ReadAsync<JewelleryOrderDto>();
        var done = await (await shop.PostJsonAsync($"/api/v1/jewellery/orders/{repair.Id}/deliver-repair", new { billId = Guid.CreateVersion7(), weightOut = 40.2m, charge = 200m, moneyPaid = 236m, mode = "cash" })).ReadAsync<JewelleryOrderDto>();
        Assert.Equal(("delivered", 40.200m), (done.Status, done.WeightOut!.Value));
        var bill = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{done.BillId}")).Bill;
        Assert.Equal(236m, bill.Total);
    }

    [Fact]
    public async Task Pieces_on_approval_come_back_weighed_or_get_billed()
    {
        var (shop, _) = await api.SignUpGstAsync("Shree Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        async Task<JewelleryPieceDto> Piece(string name) => await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name, metal = "gold", purity = 916, gross = 5m, huid = $"HU{name.Length:00}{name[0]}X" })).ReadAsync<JewelleryPieceDto>();
        var a = await Piece("Bangle");
        var b = await Piece("Earring");
        var memo = await (await shop.PostJsonAsync("/api/v1/jewellery/approvals", new { party = "Mrs Kapoor", pieceIds = new[] { a.Id, b.Id }, days = 2 })).ReadAsync<ApprovalDto>();
        Assert.Equal(2, memo.Items.Count);
        Assert.All(await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces"), p => Assert.True(p.OnApproval));

        // One comes back lighter: flagged. The other is bought: the memo closes.
        memo = await (await shop.PostJsonAsync($"/api/v1/jewellery/approvals/{memo.Id}/return", new { pieceId = a.Id, grossBack = 4.98m })).ReadAsync<ApprovalDto>();
        Assert.True(memo.Items.Single(i => i.PieceId == a.Id).WeightDiffers);
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = b.Id } }, moneyPaid = 47_174m, mode = "upi" })).EnsureSuccessStatusCode();
        var closed = (await shop.GetJsonAsync<List<ApprovalDto>>("/api/v1/jewellery/approvals?status=all")).Single();
        Assert.NotNull(closed.ClosedOn);
        Assert.True(closed.Items.Single(i => i.PieceId == b.Id).Sold);
    }
}
