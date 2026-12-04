using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>The claim formulas, checked against a real Diversey claim sheet (October 2026, claim DC10).</summary>
public sealed class ClaimMathTests
{
    // Rate, qty, DP, ECP → the portal's Difference, Claimed Amount, Margin Amount and NCR Claim Amount (margin 8%).
    [Theory]
    [InlineData(1889.28, 2.5, 2575, 2781, 891.72, 2229.30, 377.86, 2092.16)] // TASKI R5 2X5L
    [InlineData(1329.12, 5, 1759, 1899, 569.88, 2849.40, 531.65, 2681.05)]   // TASKI R6 2X5L
    [InlineData(1924.56, 2, 2619, 2828, 903.44, 1806.88, 307.93, 1696.81)]   // TASKI R2 2X5L
    public void Price_support_matches_the_companys_own_claim_sheet(double rate, double qty, double dp, double ecp, double difference, double claimed, double margin, double ncr)
    {
        var line = ClaimMath.PriceSupport((decimal)rate, (decimal)qty, (decimal)dp, (decimal)ecp, 8m);
        Assert.Equal(((decimal)difference, (decimal)claimed, (decimal)margin, (decimal)ncr), (line.Difference!.Value, line.ClaimedAmount!.Value, line.MarginAmount!.Value, line.Claim));
    }

    [Fact]
    public void A_rate_shown_rounded_can_leave_the_portal_a_paisa_apart()
    {
        // TASKI R4 on the same sheet: the portal shows 3365.86. Its rate carries more decimals than the 1987.10 it prints
        // (a price with GST taken out); at exactly 1987.10 the formula gives 3365.87, and at 1987.104 it gives the portal's.
        Assert.Equal(3365.87m, ClaimMath.PriceSupport(1987.10m, 1, 5194, 5609, 8).Claim);
        Assert.Equal(3365.86m, ClaimMath.PriceSupport(1987.104m, 1, 5194, 5609, 8).Claim);
    }

    [Fact]
    public void Nothing_is_claimed_at_or_above_the_list_price_or_when_the_margin_is_already_there()
    {
        Assert.Equal(0, ClaimMath.PriceSupport(2781, 1, 2575, 2781, 8).Claim);
        Assert.Equal(0, ClaimMath.PriceSupport(3000, 1, 2575, 2781, 8).Claim);
        // Sold just under the list price: 2780 × 0.92 = 2557.60 is under DP, so a little is still due.
        Assert.Equal(17.40m, ClaimMath.PriceSupport(2780, 1, 2575, 2781, 8).Claim);
        // A list price far above DP: selling at 2900 leaves 2668 after margin, above DP: nothing due.
        Assert.Equal(0, ClaimMath.PriceSupport(2900, 1, 2575, 3500, 8).Claim);
    }

    [Fact]
    public void The_other_kinds_of_scheme()
    {
        Assert.Equal(30m, ClaimMath.Percent(100, 10, 3).Claim);
        Assert.Equal(200m, ClaimMath.Unit(500, 10, 20).Claim);
        var free = ClaimMath.Free(100, 25, 10, 1, 80);
        Assert.Equal((2m, 160m), (free.FreeQuantity!.Value, free.Claim));
        Assert.Equal(0, ClaimMath.Free(100, 9, 10, 1, 80).Claim);
    }

    [Fact]
    public void A_rule_without_what_it_needs_prices_nothing()
    {
        var support = new ClaimRule { Name = "Price support", Type = ClaimMath.PriceDifference };
        Assert.Null(ClaimMath.Apply(support, 100, 1, dp: 90, listPrice: null, 8));
        Assert.Equal(2092.16m, ClaimMath.Apply(support, 1889.28m, 2.5m, 2575, 2781, 8)!.Claim);
        Assert.Null(ClaimMath.Apply(new ClaimRule { Name = "Free", Type = ClaimMath.FreeGoods, BuyQty = 10, FreeQty = 1 }, 100, 20, dp: null, listPrice: null, 8));
    }

    [Fact]
    public void A_rule_runs_between_its_dates_and_stops_from_the_day_it_is_stopped()
    {
        var rule = new ClaimRule { Name = "Diwali", Type = ClaimMath.PerUnit, PerUnit = 5, From = new(2026, 10, 1), To = new(2026, 11, 15) };
        Assert.False(rule.AppliesOn(new(2026, 9, 30)));
        Assert.True(rule.AppliesOn(new(2026, 10, 1)));
        Assert.True(rule.AppliesOn(new(2026, 11, 15)));
        Assert.False(rule.AppliesOn(new(2026, 11, 16)));
        rule.StoppedOn = new(2026, 10, 20);
        Assert.True(rule.AppliesOn(new(2026, 10, 19)));
        Assert.False(rule.AppliesOn(new(2026, 10, 20)));
    }
}
