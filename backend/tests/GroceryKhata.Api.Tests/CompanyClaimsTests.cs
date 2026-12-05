using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Shops;

namespace GroceryKhata.Api.Tests;

/// <summary>Companies (principals like Diversey) that pay the shop claims on what it sells.</summary>
[Collection(ApiCollection.Name)]
public sealed class CompanyClaimsTests(ApiFactory api)
{
    private async Task<HttpClient> ShopAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Jagdish Enterprises", fullName = "Jagdish Rao", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "hardware" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }

    [Fact]
    public async Task A_supplier_is_marked_as_a_claim_company_with_its_approval_steps()
    {
        var shop = await ShopAsync();
        var diversey = Guid.CreateVersion7();
        var other = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = diversey, name = "Diversey India" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = other, name = "Local Wholesaler" })).EnsureSuccessStatusCode();

        // New suppliers don't give claims, and are made monthly with no steps.
        var fresh = await shop.GetJsonAsync<SupplierDetail>($"/api/v1/suppliers/{diversey}");
        Assert.False(fresh.Supplier.GivesClaims);
        Assert.Equal("month", fresh.Supplier.ClaimPeriod);
        Assert.Empty(fresh.Supplier.ClaimSteps ?? []);

        // Blanks and repeats are dropped; the order is kept.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}",
            new { id = diversey, name = "Diversey India", givesClaims = true, claimSteps = new[] { " TM ", "ASM", "", "asm", "RSM", "Finance" } }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var marked = await shop.GetJsonAsync<SupplierDetail>($"/api/v1/suppliers/{diversey}");
        Assert.True(marked.Supplier.GivesClaims);
        Assert.Equal(["TM", "ASM", "RSM", "Finance"], marked.Supplier.ClaimSteps);

        // An edit that doesn't mention claims (the old app) leaves them as they are.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}", new { id = diversey, name = "Diversey India Pvt Ltd", paymentDays = 30 }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var list = await shop.GetJsonAsync<List<SupplierDto>>("/api/v1/suppliers");
        var row = Assert.Single(list, s => s.Id == diversey);
        Assert.True(row.GivesClaims);
        Assert.Equal(4, row.ClaimSteps!.Count);
        Assert.False(Assert.Single(list, s => s.Id == other).GivesClaims);

        // Quarterly works; anything else, or too many steps, is refused.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}", new { id = diversey, name = "Diversey India Pvt Ltd", claimPeriod = "quarter" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal("quarter", (await shop.GetJsonAsync<SupplierDetail>($"/api/v1/suppliers/{diversey}")).Supplier.ClaimPeriod);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}", new { id = diversey, name = "Diversey India Pvt Ltd", claimPeriod = "week" }, ApiFactory.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}",
            new { id = diversey, name = "Diversey India Pvt Ltd", claimSteps = Enumerable.Range(1, 9).Select(i => $"Step {i}").ToArray() }, ApiFactory.Json)).StatusCode);

        // Turning it off keeps the steps, ready if it is turned on again.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}", new { id = diversey, name = "Diversey India Pvt Ltd", givesClaims = false }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var off = await shop.GetJsonAsync<SupplierDetail>($"/api/v1/suppliers/{diversey}");
        Assert.False(off.Supplier.GivesClaims);
        Assert.Equal(4, off.Supplier.ClaimSteps!.Count);
    }

    [Fact]
    public async Task Another_shop_cannot_mark_a_supplier_it_does_not_have()
    {
        var mine = await ShopAsync();
        var theirs = await ShopAsync();
        var diversey = Guid.CreateVersion7();
        (await mine.PostJsonAsync("/api/v1/suppliers", new { id = diversey, name = "Diversey India" })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.NotFound, (await theirs.PutAsJsonAsync($"/api/v1/suppliers/{diversey}", new { id = diversey, name = "Diversey India", givesClaims = true }, ApiFactory.Json)).StatusCode);
        Assert.False((await mine.GetJsonAsync<SupplierDetail>($"/api/v1/suppliers/{diversey}")).Supplier.GivesClaims);
    }

    private static async Task<Guid> ItemAsync(HttpClient shop, string name, string? barcode = null)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = 3000m, openingStock = 10m, barcode })).EnsureSuccessStatusCode();
        return id;
    }

    private static async Task<Guid> CompanyAsync(HttpClient shop, string name, decimal? margin = null)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id, name })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{id}", new { id, name, givesClaims = true, defaultMarginPercent = margin }, ApiFactory.Json)).EnsureSuccessStatusCode();
        return id;
    }

    [Fact]
    public async Task Claim_prices_are_kept_per_item_and_one_item_belongs_to_one_company()
    {
        var shop = await ShopAsync();
        var r5 = await ItemAsync(shop, "TASKI R5 2X5L");
        var diversey = await CompanyAsync(shop, "Diversey India", 8m);
        var other = await CompanyAsync(shop, "Hygiene Co");
        Assert.Equal(8m, (await shop.GetJsonAsync<SupplierDetail>($"/api/v1/suppliers/{diversey}")).Supplier.DefaultMarginPercent);

        // A company that doesn't give claims can't take prices.
        var plain = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = plain, name = "Local Wholesaler" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{plain}/claim-prices/{r5}", new { dp = 2575m }, ApiFactory.Json)).StatusCode);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { dp = -1m }, ApiFactory.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { dp = 2575m, marginPercent = 60m }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { code = "HHTLEA1", dp = 2575m, listPrice = 2781m }, ApiFactory.Json)).EnsureSuccessStatusCode();

        var price = Assert.Single(await shop.GetJsonAsync<List<ClaimPriceDto>>($"/api/v1/suppliers/{diversey}/claim-prices"));
        Assert.Equal(("HHTLEA1", 2575m, 2781m, (decimal?)null, 8m), (price.Code, price.Dp!.Value, price.ListPrice!.Value, price.MarginPercent, price.Margin!.Value));

        // The same item can't go on a second company's claims until it comes off the first.
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{other}/claim-prices/{r5}", new { dp = 100m }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { dp = (decimal?)null, listPrice = (decimal?)null }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<ClaimPriceDto>>($"/api/v1/suppliers/{diversey}/claim-prices"));
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{other}/claim-prices/{r5}", new { dp = 100m, marginPercent = 5m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal(5m, Assert.Single(await shop.GetJsonAsync<List<ClaimPriceDto>>($"/api/v1/suppliers/{other}/claim-prices")).Margin);
    }

    [Fact]
    public async Task A_price_list_is_checked_line_by_line_before_anything_is_saved()
    {
        var shop = await ShopAsync();
        var r5 = await ItemAsync(shop, "TASKI R5 2X5L");
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L", barcode: "8901234567890");
        await ItemAsync(shop, "Floor Cleaner");
        await ItemAsync(shop, "floor cleaner ");
        var taken = await ItemAsync(shop, "Hand Wash");
        var diversey = await CompanyAsync(shop, "Diversey India", 8m);
        var other = await CompanyAsync(shop, "Hygiene Co");
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{other}/claim-prices/{taken}", new { dp = 50m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { code = "HHTLEA1", dp = 2500m, listPrice = 2700m }, ApiFactory.Json)).EnsureSuccessStatusCode();

        var rows = new object[]
        {
            new { code = "hhtlea1", name = "renamed in the sheet", dp = 2575m, listPrice = 2781m },  // by code (any case): changed
            new { code = "8901234567890", name = (string?)null, dp = 1759m, listPrice = 1899m },   // by barcode: new
            new { code = "X1", name = "Floor Cleaner", dp = 10m, listPrice = 12m },                // two items have this name
            new { code = "X2", name = "Hand Wash", dp = 10m, listPrice = 12m },                    // on another company's claims
            new { code = "X3", name = "Glass Cleaner", dp = 10m, listPrice = 12m },                // no such item
            new { code = "HHTLEA1", name = "", dp = 2575m, listPrice = 2781m },                    // repeat
            new { code = "X4", name = "TASKI R6 2X5L", dp = (decimal?)null, listPrice = (decimal?)null },  // no price
        };
        var check = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/import", new { rows, save = false })).ReadAsync<ClaimPriceImportResult>();
        Assert.Equal(["changed", "new", "ambiguous", "other_company", "not_found", "repeat", "bad"], check.Lines.Select(l => l.Status));
        Assert.Equal("Hygiene Co", check.Lines[3].OtherCompany);
        Assert.Equal((0 + 1, 1, 5, false), (check.New, check.Changed, check.Skipped, check.Saved));
        Assert.Equal(2500m, Assert.Single(await shop.GetJsonAsync<List<ClaimPriceDto>>($"/api/v1/suppliers/{diversey}/claim-prices")).Dp);

        var saved = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/import", new { rows, save = true })).ReadAsync<ClaimPriceImportResult>();
        Assert.True(saved.Saved);
        var list = await shop.GetJsonAsync<List<ClaimPriceDto>>($"/api/v1/suppliers/{diversey}/claim-prices");
        Assert.Equal([(r5, "HHTLEA1", 2575m), (r6, "8901234567890", 1759m)], list.Select(p => (p.ProductId, p.Code!, p.Dp!.Value)));

        // The same list again changes nothing.
        var again = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/import", new { rows, save = false })).ReadAsync<ClaimPriceImportResult>();
        Assert.Equal((0, 0, 2), (again.New, again.Changed, again.Same));
    }

    [Fact]
    public async Task Rules_work_out_a_sale_only_for_the_companys_own_items_while_they_run()
    {
        var shop = await ShopAsync();
        var r5 = await ItemAsync(shop, "TASKI R5 2X5L");
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L");
        var notTheirs = await ItemAsync(shop, "Broom");
        var diversey = await CompanyAsync(shop, "Diversey India", 8m);
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { code = "HHTLEA1", dp = 2575m, listPrice = 2781m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();

        var support = Guid.CreateVersion7();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = support, name = "Price support", type = "cashback" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = support, name = "Diwali", type = "per_unit" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules",
            new { id = support, name = "Price support", type = "price_difference", productIds = new[] { notTheirs } })).StatusCode);
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = support, name = "Price support", type = "price_difference" })).EnsureSuccessStatusCode();

        // October's line: 2.5 × TASKI R5 at 1889.28 → 2092.16, as on the portal.
        var sale = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules/try", new { productId = r5, rate = 1889.28m, quantity = 2.5m })).ReadAsync<ClaimTryResult>();
        Assert.True(sale.CompanyItem);
        Assert.Equal((2092.16m, 377.86m), (sale.Total, sale.Rules.Single().Result.MarginAmount!.Value));

        // A per-unit festival scheme on R6 only adds to R6 sales; an item not on the company's prices earns nothing.
        var diwali = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = diwali, name = "Diwali", type = "per_unit", perUnit = 20m, productIds = new[] { r6 } })).EnsureSuccessStatusCode();
        var r6Sale = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules/try", new { productId = r6, rate = 1329.12m, quantity = 5m })).ReadAsync<ClaimTryResult>();
        Assert.Equal((2681.05m + 100m, 2), (r6Sale.Total, r6Sale.Rules.Count));
        Assert.Single((await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules/try", new { productId = r5, rate = 1889.28m, quantity = 2.5m })).ReadAsync<ClaimTryResult>()).Rules);
        var broom = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules/try", new { productId = notTheirs, rate = 50m, quantity = 1m })).ReadAsync<ClaimTryResult>();
        Assert.Equal((false, 0m), (broom.CompanyItem, broom.Total));

        // The kind of a rule can't change; a stopped rule stays listed but no longer pays.
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = diwali, name = "Diwali", type = "flat_percent", percent = 2m })).StatusCode);
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules/{diwali}/stop", new { })).EnsureSuccessStatusCode();
        var rules = await shop.GetJsonAsync<List<ClaimRuleDto>>($"/api/v1/suppliers/{diversey}/claim-rules");
        Assert.Equal([(diwali, false), (support, true)], rules.Select(r => (r.Id, r.Running)));
        Assert.Equal(2681.05m, (await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules/try", new { productId = r6, rate = 1329.12m, quantity = 5m })).ReadAsync<ClaimTryResult>()).Total);

        // Another shop can't see or use these rules.
        var theirs = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await theirs.GetAsync($"/api/v1/suppliers/{diversey}/claim-rules")).StatusCode);
    }

    private static async Task<BillDto> SellAsync(HttpClient shop, Guid customer, params (Guid Product, decimal Qty, decimal Price)[] lines) =>
        await (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), customerId = customer, paidAmount = 0m, paymentMode = "cash",
            lines = lines.Select(l => new { productId = l.Product, quantity = l.Qty, unitPrice = l.Price }).ToArray(),
        })).ReadAsync<BillDto>();

    [Fact]
    public async Task A_mixed_bill_splits_between_companies_and_a_sale_is_claimed_only_once()
    {
        using var shop = await ShopAsync();
        var (diversey, phenylCo) = (await CompanyAsync(shop, "Diversey India", margin: 8m), await CompanyAsync(shop, "Phenyl Co"));
        var (r5, r6, phenyl, plain) = (await ItemAsync(shop, "TASKI R5 2X5L"), await ItemAsync(shop, "TASKI R6 2X5L"), await ItemAsync(shop, "Phenyl 1L"), await ItemAsync(shop, "Broom"));
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { code = "HHTLEA1", dp = 2575m, listPrice = 2781m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{phenylCo}/claim-prices/{phenyl}", new { dp = 80m, listPrice = 100m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = Guid.CreateVersion7(), name = "Price support", type = ClaimMath.PriceDifference })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{phenylCo}/claim-rules", new { id = Guid.CreateVersion7(), name = "₹5 a bottle", type = ClaimMath.PerUnit, perUnit = 5m })).EnsureSuccessStatusCode();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sunrise" })).ReadAsync<CustomerDto>();

        var mixed = await SellAsync(shop, customer.Id, (r5, 2m, 1889.28m), (phenyl, 4m, 90m), (plain, 1m, 50m));
        var returned = await SellAsync(shop, customer.Id, (r6, 5m, 1329.12m));
        (await shop.PostJsonAsync($"/api/v1/bills/{returned.Id}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Damaged", lines = new[] { new { lineNo = 1, quantity = 2m } } })).EnsureSuccessStatusCode();
        await SellAsync(shop, customer.Id, (r5, 1m, 2900m)); // above the list price: nothing to claim
        var cancelled = await SellAsync(shop, customer.Id, (r5, 1m, 1889.28m));
        (await shop.PostJsonAsync($"/api/v1/bills/{cancelled.Id}/cancel", new { reason = "Wrong item" })).EnsureSuccessStatusCode();

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var period = new { from = today.AddDays(-1), to = today };
        var preview = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", period)).ReadAsync<ClaimPreview>();
        Assert.Equal(2, preview.Lines.Count);
        // (2575 − 1889.28 × 0.92) × 2 and, with 2 of 5 taken back, (1759 − 1329.12 × 0.92) × 3.
        Assert.Equal([(mixed.BillNo!, (string?)"HHTLEA1", 2m, 1673.72m), (returned.BillNo!, "HHTLFA1", 3m, 1608.63m)],
            preview.Lines.Select(l => (l.BillNo, l.Code, l.Quantity, l.Claim)).ToArray());
        Assert.Equal((3282.35m, 2, 0, "Hotel Sunrise"), (preview.Amount, preview.Bills, preview.AlreadyClaimed, preview.Lines[0].Customer));

        // The same bill's phenyl goes only to its own company.
        var other = await (await shop.PostJsonAsync($"/api/v1/suppliers/{phenylCo}/claims/preview", period)).ReadAsync<ClaimPreview>();
        Assert.Equal([(mixed.BillNo!, "Phenyl 1L", 4m, 20m)], other.Lines.Select(l => (l.BillNo, l.ItemName, l.Quantity, l.Claim)).ToArray());

        var id = Guid.CreateVersion7();
        var claim = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id, period.from, period.to, companyRef = " JE/CLAIM/OCT/2026 " })).ReadAsync<CompanyClaimDto>();
        Assert.Matches(@"^CL/\d{4}-\d{2}/0001$", claim.ClaimNo);
        Assert.Equal((CompanyClaims.Draft, 3282.35m, 2, "JE/CLAIM/OCT/2026", "Diversey India"), (claim.Status, claim.Amount, claim.Lines.Count, claim.CompanyRef, claim.Company));
        // Sent twice (a retry): the same claim, not a second one.
        Assert.Equal(claim.ClaimNo, (await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id, period.from, period.to })).ReadAsync<CompanyClaimDto>()).ClaimNo);

        // Built again for the same dates: nothing new, so no double claim.
        var again = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", period)).ReadAsync<ClaimPreview>();
        Assert.Equal((0, 2), (again.Lines.Count, again.AlreadyClaimed));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id = Guid.CreateVersion7(), period.from, period.to })).StatusCode);

        // A price change later doesn't rewrite the raised claim.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { code = "HHTLEA1", dp = 2600m, listPrice = 2800m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var kept = await (await shop.GetAsync($"/api/v1/suppliers/{diversey}/claims/{id}")).ReadAsync<CompanyClaimDto>();
        Assert.Equal((2575m, 1673.72m), (kept.Lines[0].Dp!.Value, kept.Lines[0].Claim));
        var list = await shop.GetJsonAsync<List<CompanyClaimSummary>>($"/api/v1/suppliers/{diversey}/claims");
        Assert.Equal([(claim.ClaimNo, 2, 3282.35m)], list.Select(c => (c.ClaimNo, c.Lines, c.Amount)).ToArray());
        Assert.Empty(await shop.GetJsonAsync<List<CompanyClaimSummary>>($"/api/v1/suppliers/{phenylCo}/claims"));
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/suppliers/{phenylCo}/claims/{id}")).StatusCode);

        // A draft thrown away frees its sales for a new claim, at today's prices.
        Assert.Equal(HttpStatusCode.NoContent, (await shop.DeleteAsync($"/api/v1/suppliers/{diversey}/claims/{id}")).StatusCode);
        var freed = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", period)).ReadAsync<ClaimPreview>();
        Assert.Equal((2, 0), (freed.Lines.Count, freed.AlreadyClaimed));
        Assert.Equal(2600m, freed.Lines[0].Dp);
    }

    [Fact]
    public async Task A_claim_needs_sensible_dates_and_stays_in_its_own_shop()
    {
        using var shop = await ShopAsync();
        var diversey = await CompanyAsync(shop, "Diversey India", margin: 8m);
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", new { from = today, to = today.AddDays(-1) })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", new { from = today.AddDays(-200), to = today })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", new { from = today.AddDays(5), to = today.AddDays(6) })).StatusCode);
        var empty = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", new { from = today.AddDays(-30), to = today })).ReadAsync<ClaimPreview>();
        Assert.Equal((0, 0m), (empty.Lines.Count, empty.Amount));

        using var theirs = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await theirs.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", new { from = today, to = today })).StatusCode);
        Assert.Empty(await theirs.GetJsonAsync<List<CompanyClaimSummary>>($"/api/v1/suppliers/{diversey}/claims"));
    }

    /// <summary>A CSV's rows, without Excel's byte-order mark.</summary>
    private static string[] Rows(string csv) => csv.TrimStart('﻿').Split('\n', StringSplitOptions.RemoveEmptyEntries).Select(r => r.TrimEnd('\r')).ToArray();

    [Fact]
    public async Task A_claim_and_the_companys_sales_download_in_the_portals_columns()
    {
        using var shop = await ShopAsync();
        var (diversey, phenylCo) = (await CompanyAsync(shop, "Diversey India", margin: 8m), await CompanyAsync(shop, "Phenyl Co"));
        var (r6, phenyl) = (await ItemAsync(shop, "TASKI R6 2X5L"), await ItemAsync(shop, "Phenyl 1L"));
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{phenylCo}/claim-prices/{phenyl}", new { dp = 80m, listPrice = 100m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = Guid.CreateVersion7(), name = "Price support", type = ClaimMath.PriceDifference })).EnsureSuccessStatusCode();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "=Hotel, \"Sunrise\"" })).ReadAsync<CustomerDto>();
        var bill = await SellAsync(shop, customer.Id, (r6, 5m, 1329.12m), (phenyl, 2m, 90m));
        (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Damaged", lines = new[] { new { lineNo = 1, quantity = 1m } } })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var id = Guid.CreateVersion7();
        var claim = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id, from = today, to = today })).ReadAsync<CompanyClaimDto>();

        var sheet = await shop.GetAsync($"/api/v1/suppliers/{diversey}/claims/{id}/claim-sheet.csv");
        Assert.Equal("text/csv", sheet.Content.Headers.ContentType!.MediaType);
        Assert.Contains("Diversey-India", sheet.Content.Headers.ContentDisposition!.FileName);
        var rows = Rows(await sheet.Content.ReadAsStringAsync());
        Assert.StartsWith("Invoice No,Invoice Date,Party,Item Code,Item Name,Rate,ECP,Difference,Qty,Claimed Amount,DP,Margin %,Margin Amount,NCR Claim Amount", rows[0]);
        // 4 left after one came back: (1759 − 1329.12 × 0.92) × 4. The name that looks like a formula opens as text.
        var date = today.ToString("dd-MM-yyyy");
        Assert.Equal($"{bill.BillNo},{date},\"'=Hotel, \"\"Sunrise\"\"\",HHTLFA1,TASKI R6 2X5L,1329.12,1899.00,569.88,4,2279.52,1759.00,8,425.32,2144.84,Price support,", rows[1]);
        Assert.Equal("Total,,,,,,,,4,2279.52,,,425.32,2144.84,,", rows[2]);
        Assert.Equal(2144.84m, claim.Amount);

        // The portal counts this item in cases of 2: our 5 go in as 2.5 cases, at twice our rate.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}/portal-unit", new { portalUom = "case", portalFactor = 0m }, ApiFactory.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{phenylCo}/claim-prices/{r6}/portal-unit", new { portalUom = "case", portalFactor = 2m }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}/portal-unit", new { portalUom = " case ", portalFactor = 2m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var price = Assert.Single(await shop.GetJsonAsync<List<ClaimPriceDto>>($"/api/v1/suppliers/{diversey}/claim-prices"));
        Assert.Equal(("CASE", 2m), (price.PortalUom, price.PortalFactor));
        // A price list without a unit column leaves the unit as set.
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/import", new { rows = new[] { new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m } }, save = true })).EnsureSuccessStatusCode();
        Assert.Equal("CASE", Assert.Single(await shop.GetJsonAsync<List<ClaimPriceDto>>($"/api/v1/suppliers/{diversey}/claim-prices")).PortalUom);

        var sales = await shop.GetAsync($"/api/v1/suppliers/{diversey}/company-sales.csv?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}");
        var lines = Rows(await sales.Content.ReadAsStringAsync());
        Assert.StartsWith("Party,Party Phone,Party GSTIN,Invoice No,Invoice Date,Bill Total (all items),Company Invoice Total,Item Code,Item Name,HSN,GST %,Unit,Qty,Returned Qty,Master Rate", lines[0]);
        // Only Diversey's line: the phenyl on the same bill belongs to the other company. The whole bill is 6825.60;
        // Diversey's share is 4 of the 5 sold (one came back): 6645.60 × 4 / 5 = 5316.48.
        Assert.Equal(2, lines.Length);
        Assert.Contains($",{bill.BillNo},{date},6825.60,5316.48,HHTLFA1,TASKI R6 2X5L,", lines[1]);
        // Master rate is the list price 1899 (not the shop's own 3000 price): 1899 − 569.88 = 1329.12, the rate.
        Assert.EndsWith(",piece,5,1,1899.00,30.01,2849.40,1329.12,6645.60,0.00,6645.60,CASE,2.5,2658.24", lines[1]);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.GetAsync($"/api/v1/suppliers/{diversey}/company-sales.csv?from={today:yyyy-MM-dd}&to={today.AddDays(-1):yyyy-MM-dd}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/suppliers/{phenylCo}/claims/{id}/claim-sheet.csv")).StatusCode);
        using var theirs = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await theirs.GetAsync($"/api/v1/suppliers/{diversey}/claims/{id}/claim-sheet.csv")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await theirs.GetAsync($"/api/v1/suppliers/{diversey}/company-sales.csv?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}")).StatusCode);
    }

    [Fact]
    public async Task The_sales_file_keeps_every_rate_before_GST_and_shows_the_companys_own_share_of_a_mixed_bill()
    {
        using var shop = await ShopAsync();
        var settings = await shop.GetJsonAsync<ShopSettingsDto>("/api/v1/shop");
        (await shop.PutAsJsonAsync("/api/v1/shop", settings with { Gstin = "08ABCDE1234F1Z0" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var diversey = await CompanyAsync(shop, "Diversey India", margin: 8m);
        async Task<Guid> Item(string name, decimal price)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = price, openingStock = 10m, gstRate = 18m })).EnsureSuccessStatusCode();
            return id;
        }
        var (r2, soap, brush) = (await Item("TASKI R2 2X5L", 3282m), await Item("Hand wash 5L", 1180m), await Item("Toilet brush", 118m));
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r2}", new { code = "HHTLEA1", dp = 2575m, listPrice = 2781m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        // No list price from the company for the hand wash: the bill's own list price stands in, brought to before GST.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{soap}", new { code = "HW5", dp = 850m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "City Care Hospital" })).ReadAsync<CustomerDto>();
        // 2 × 2950 and 1 × 1062 with GST (2500 and 900 before it), and a brush that is nobody's claim item.
        var bill = await SellAsync(shop, customer.Id, (r2, 2m, 2950m), (soap, 1m, 1062m), (brush, 1m, 118m));
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));

        var lines = Rows(await (await shop.GetAsync($"/api/v1/suppliers/{diversey}/company-sales.csv?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}")).Content.ReadAsStringAsync());
        Assert.Equal(3, lines.Length);
        var head = lines[0].Split(',');
        int Col(string name) => Array.IndexOf(head, name);
        var r2Row = lines[1].Split(',');
        // The whole bill is 7080; Diversey's items alone are 5900 + 1062 = 6962, the figure the portal should show.
        Assert.Equal(("7080.00", "6962.00"), (r2Row[Col("Bill Total (all items)")], r2Row[Col("Company Invoice Total")]));
        // List price 2781 before GST, sold at 2500 before GST: 281 a unit off, 562 on two.
        Assert.Equal(("2781.00", "10.1", "562.00", "2500.00", "5000.00"),
            (r2Row[Col("Master Rate")], r2Row[Col("Discount %")], r2Row[Col("Discount Amt")], r2Row[Col("Rate")], r2Row[Col("Taxable Value")]));
        foreach (var row in lines.Skip(1).Select(l => l.Split(',')))
        {
            var (master, off, qty, rate) = (decimal.Parse(row[Col("Master Rate")]), decimal.Parse(row[Col("Discount Amt")]), decimal.Parse(row[Col("Qty")]), decimal.Parse(row[Col("Rate")]));
            Assert.Equal(rate, master - off / qty);
            Assert.True(master < 1100m || row[Col("Item Code")] == "HHTLEA1", "master rate is before GST");
        }
    }

    [Fact]
    public async Task A_bill_is_marked_reported_to_the_portal_before_any_claim_and_the_claim_sees_it()
    {
        using var shop = await ShopAsync();
        var (diversey, phenylCo) = (await CompanyAsync(shop, "Diversey India", margin: 8m), await CompanyAsync(shop, "Phenyl Co"));
        var (r6, phenyl, plain) = (await ItemAsync(shop, "TASKI R6 2X5L"), await ItemAsync(shop, "Phenyl 1L"), await ItemAsync(shop, "Duster"));
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{phenylCo}/claim-prices/{phenyl}", new { dp = 80m, listPrice = 100m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = Guid.CreateVersion7(), name = "Price support", type = ClaimMath.PriceDifference })).EnsureSuccessStatusCode();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sagar" })).ReadAsync<CustomerDto>();
        var mixed = await SellAsync(shop, customer.Id, (r6, 2m, 1329.12m), (phenyl, 2m, 90m));
        var second = await SellAsync(shop, customer.Id, (r6, 1m, 1400m));
        var other = await SellAsync(shop, customer.Id, (plain, 1m, 50m));
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var url = $"/api/v1/suppliers/{diversey}/portal-bills";
        var list = $"{url}?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}";

        // Only bills with Diversey's items, each still to report, with Diversey's share of the mixed bill.
        var bills = await shop.GetJsonAsync<PortalBillsDto>(list);
        Assert.Equal((2, 0, 2, 4058.24m), (bills.Bills.Count, bills.Reported, bills.ToReport, bills.ToReportAmount));
        var first = Assert.Single(bills.Bills, b => b.BillId == mixed.Id);
        Assert.Equal((2658.24m, CompanyBillReport.Pending), (first.CompanyTotal, first.Status));

        // Reported with the portal's number and total, before any claim exists.
        (await shop.PutAsJsonAsync($"{url}/{mixed.Id}", new { status = "reported", portalTrnNo = " SA261 ", portalAmount = 2658.24m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        first = Assert.Single((await shop.GetJsonAsync<PortalBillsDto>(list)).Bills, b => b.BillId == mixed.Id);
        Assert.Equal((CompanyBillReport.Reported, "SA261", 2658.24m, today, false, false), (first.Status, first.PortalTrnNo, first.SentAmount, first.ReportedOn!.Value, first.Mismatch, first.ChangedAfter));
        // The phenyl company's list doesn't see Diversey's mark on the same bill.
        var theirs = await shop.GetJsonAsync<PortalBillsDto>($"/api/v1/suppliers/{phenylCo}/portal-bills?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}");
        Assert.Equal(CompanyBillReport.Pending, Assert.Single(theirs.Bills).Status);

        // The month's claim shows the bill already ticked; ticking the other one there marks it in the list too.
        var claimId = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id = claimId, from = today, to = today })).EnsureSuccessStatusCode();
        var check = await shop.GetJsonAsync<ClaimBillsDto>($"/api/v1/suppliers/{diversey}/claims/{claimId}/bills");
        Assert.True(Assert.Single(check.Bills, b => b.BillId == mixed.Id).Entered);
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claims/{claimId}/bills/{second.Id}", new { entered = true, portalAmount = 1500m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        bills = await shop.GetJsonAsync<PortalBillsDto>(list);
        Assert.Equal((2, 0, 1), (bills.Reported, bills.ToReport, bills.Mismatches));

        // Goods taken back after reporting: the portal entry no longer matches the bill.
        (await shop.PostJsonAsync($"/api/v1/bills/{mixed.Id}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Damaged", lines = new[] { new { lineNo = 1, quantity = 1m } } })).EnsureSuccessStatusCode();
        first = Assert.Single((await shop.GetJsonAsync<PortalBillsDto>(list)).Bills, b => b.BillId == mixed.Id);
        Assert.Equal((1329.12m, true), (first.CompanyTotal, first.ChangedAfter));

        // Failed with a note, then cleared back to "to report".
        (await shop.PutAsJsonAsync($"{url}/{second.Id}", new { status = "failed", note = "Party not approved yet" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal(1, (await shop.GetJsonAsync<PortalBillsDto>(list)).Failed);
        (await shop.PutAsJsonAsync($"{url}/{second.Id}", new { status = "pending" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal(CompanyBillReport.Pending, Assert.Single((await shop.GetJsonAsync<PortalBillsDto>(list)).Bills, b => b.BillId == second.Id).Status);

        // A bill without the company's items, a made-up status, or another shop: refused.
        Assert.Equal(HttpStatusCode.NotFound, (await shop.PutAsJsonAsync($"{url}/{other.Id}", new { status = "reported" }, ApiFactory.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"{url}/{second.Id}", new { status = "done" }, ApiFactory.Json)).StatusCode);
        using var stranger = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync(list)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsJsonAsync($"{url}/{second.Id}", new { status = "reported" }, ApiFactory.Json)).StatusCode);
    }

    [Fact]
    public async Task Customers_are_linked_to_the_companys_portal_parties_from_its_party_list()
    {
        using var shop = await ShopAsync();
        var (diversey, phenylCo) = (await CompanyAsync(shop, "Diversey India", margin: 8m), await CompanyAsync(shop, "Phenyl Co"));
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L");
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        async Task<Guid> Customer(string name, string? gstin = null)
        {
            var c = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name })).ReadAsync<CustomerDto>();
            if (gstin is not null)
            {
                (await shop.PutAsJsonAsync($"/api/v1/customers/{c.Id}/gstin", new { gstin }, ApiFactory.Json)).EnsureSuccessStatusCode();
            }

            return c.Id;
        }
        var hotel = await Customer("Hotel Sagar", "27AAPFU0939F1ZV");
        var hospital = await Customer("M/s. City Care Hospital Pvt. Ltd.");
        var school = await Customer("Green Valley School");
        foreach (var c in new[] { hotel, hospital, school })
        {
            await SellAsync(shop, c, (r6, 1m, 1500m));
        }

        await SellAsync(shop, hotel, (r6, 1m, 1500m));
        var url = $"/api/v1/suppliers/{diversey}/portal-parties";
        var parties = await shop.GetJsonAsync<PortalPartiesDto>(url);
        Assert.Equal((0, 3), (parties.Linked, parties.NotLinked));
        Assert.Equal(2, Assert.Single(parties.Customers, c => c.CustomerId == hotel).Bills);

        // The portal's list: the hotel under another name but the same GSTIN, the hospital without the filler words, a stranger.
        var found = await (await shop.PostJsonAsync($"{url}/match", new
        {
            rows = new object[]
            {
                new { name = "SAGAR HOTELS (SURAT)", code = "P-101", gstin = "27aapfu0939f1zv" },
                new { name = "City Care Hospital", code = "P-102" },
                new { name = "Somebody Else", code = "P-103" },
            },
        })).ReadAsync<PortalPartyMatchDto>();
        Assert.Equal(1, found.Unmatched);
        Assert.Equal(("SAGAR HOTELS (SURAT)", "gstin"), Assert.Single(found.Matches, m => m.CustomerId == hotel) is var h ? (h.PortalName, h.By) : default);
        Assert.Equal(("City Care Hospital", "name"), Assert.Single(found.Matches, m => m.CustomerId == hospital) is var m2 ? (m2.PortalName, m2.By) : default);

        // Confirmed, linked together; the school by hand, still waiting for the company's approval.
        (await shop.PostJsonAsync($"{url}/links", new { links = found.Matches.Select(m => new { m.CustomerId, m.PortalName, m.PortalCode, m.PortalGstin }) })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"{url}/{school}", new { portalName = "  Green  Valley School ", approved = false }, ApiFactory.Json)).EnsureSuccessStatusCode();
        parties = await shop.GetJsonAsync<PortalPartiesDto>(url);
        Assert.Equal((3, 0, 1), (parties.Linked, parties.NotLinked, parties.WaitingApproval));
        Assert.Equal("Green Valley School", Assert.Single(parties.Customers, c => c.CustomerId == school).PortalName);

        // The portal sales list shows each bill's party; the school's bill still needs an approved party.
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var bills = await shop.GetJsonAsync<PortalBillsDto>($"/api/v1/suppliers/{diversey}/portal-bills?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}");
        Assert.Equal(1, bills.NeedParty);
        Assert.All(bills.Bills.Where(b => b.CustomerId == hotel), b => Assert.Equal("SAGAR HOTELS (SURAT)", b.PortalParty));

        // Each company keeps its own list; an empty name takes the link off; bad input and other shops are refused.
        Assert.Equal(0, (await shop.GetJsonAsync<PortalPartiesDto>($"/api/v1/suppliers/{phenylCo}/portal-parties")).Linked);
        (await shop.PutAsJsonAsync($"{url}/{school}", new { portalName = "" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal(2, (await shop.GetJsonAsync<PortalPartiesDto>(url)).Linked);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"{url}/{school}", new { portalName = "X" }, ApiFactory.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/links", new { links = new[] { new { customerId = school, portalName = "A School" }, new { customerId = school, portalName = "B School" } } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/match", new { rows = Array.Empty<object>() })).StatusCode);
        using var stranger = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsJsonAsync($"{url}/{school}", new { portalName = "Green Valley School" }, ApiFactory.Json)).StatusCode);
    }

    [Fact]
    public async Task The_portal_feed_gives_each_invoice_as_the_portal_wants_it_and_says_why_the_rest_cannot_go()
    {
        using var shop = await ShopAsync();
        var settings = await shop.GetJsonAsync<ShopSettingsDto>("/api/v1/shop");
        (await shop.PutAsJsonAsync("/api/v1/shop", settings with { Gstin = "08ABCDE1234F1Z0" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var diversey = await CompanyAsync(shop, "Diversey India", margin: 8m);
        async Task<Guid> Item(string name, string code, string? uom)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = 1180m, openingStock = 20m, gstRate = 18m, hsnCode = "34029051" })).EnsureSuccessStatusCode();
            (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{id}", new { code, dp = 900m, listPrice = 1000m }, ApiFactory.Json)).EnsureSuccessStatusCode();
            if (uom is not null)
            {
                (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{id}/portal-unit", new { portalUom = uom, portalFactor = 2m }, ApiFactory.Json)).EnsureSuccessStatusCode();
            }

            return id;
        }
        var (r6, floor) = (await Item("TASKI R6 2X5L", "HHTLFA1", "case"), await Item("Floor cleaner 5L", "FLC5", null));
        var hotel = (await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sagar" })).ReadAsync<CustomerDto>()).Id;
        var school = (await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Green Valley School" })).ReadAsync<CustomerDto>()).Id;
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/portal-parties/{hotel}", new { portalName = "SAGAR HOTELS", portalCode = "P-101" }, ApiFactory.Json)).EnsureSuccessStatusCode();

        // Hotel: 4 cans with its PO, sent by transporter. School: not a portal party yet. Hotel again, on its order, an item with no portal unit.
        var first = await (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), customerId = hotel, paidAmount = 0m, paymentMode = "cash", fields = new[] { new { label = "PO no.", value = "PO-77" } },
            lines = new[] { new { productId = r6, quantity = 4m, unitPrice = 1180m } },
        })).ReadAsync<BillDto>();
        (await shop.PutAsJsonAsync($"/api/v1/dispatch/bill/{first.Id}", new { mode = "transport", status = "in_transit", transporter = "VRL", lrNo = "LR-551" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var second = await SellAsync(shop, school, (r6, 1m, 1180m));
        var order = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/sale-orders", new { id = order, customerId = hotel, lines = new[] { new { productId = floor, quantity = 1m, unitPrice = 1180m } } })).EnsureSuccessStatusCode();
        var third = await SellAsync(shop, hotel, (floor, 1m, 1180m));
        (await shop.PostJsonAsync($"/api/v1/sale-orders/{order}/delivered", new { billId = third.Id })).EnsureSuccessStatusCode();

        // The company's fixed values; only a proper https address is taken.
        var url = $"/api/v1/suppliers/{diversey}/portal-settings";
        Assert.Equal("PO no.", (await shop.GetJsonAsync<PortalSettings>(url)).PoLabel);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync(url, new { url = "http://diversey.example" }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync(url, PortalSettings.Defaults with { Url = "https://diversey.ebizwiz.example/login", SalesPerson = " Ramesh ", PoLabel = "PO No" }, ApiFactory.Json))
            .EnsureSuccessStatusCode();
        Assert.Equal("Ramesh", (await shop.GetJsonAsync<PortalSettings>(url)).SalesPerson);

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var feed = $"/api/v1/suppliers/{diversey}/portal-sales?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}";
        var sales = await shop.GetJsonAsync<PortalSalesDto>(feed);
        var sale = Assert.Single(sales.Ready);
        Assert.Equal((first.Id, PortalSales.Fresh, "SAGAR HOTELS", "P-101", "PO-77"), (sale.BillId, sale.SalesType, sale.PortalParty, sale.PortalPartyCode, sale.PoNo));
        Assert.Equal(("Road", "VRL", "LR-551", "Ramesh", $"Our bill {first.BillNo}"), (sale.DispatchMode, sale.DispatchThrough, sale.LrNo, sale.SalesPerson, sale.Remarks));
        Assert.Equal((4000m, 720m, 4720m), (sale.Taxable, sale.Gst, sale.CompanyTotal));
        // 4 cans of a 2-can case: 2 cases at twice the rate before GST.
        var line = Assert.Single(sale.Lines);
        Assert.Equal(("HHTLFA1", "CASE", 2m, 2000m, "S & C GST 18% HSN 34029051"), (line.ItemCode, line.Uom, line.Quantity, line.Rate, line.TaxSet));
        Assert.Equal(2, sales.Blocked.Count);
        Assert.Equal(["notLinked"], Assert.Single(sales.Blocked, b => b.BillId == second.Id).Problems);
        var ordered = Assert.Single(sales.Blocked, b => b.BillId == third.Id);
        Assert.Equal((PortalSales.AgainstOrder, "noUnit"), (ordered.SalesType, Assert.Single(ordered.Problems)));

        // Once the helper reports it, the pending feed leaves it out.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/portal-sales/{first.Id}", new { status = "reported", portalTrnNo = "SA300", portalAmount = 4720m }, ApiFactory.Json))
            .EnsureSuccessStatusCode();
        Assert.Empty((await shop.GetJsonAsync<PortalSalesDto>($"{feed}&status=pending")).Ready);
        Assert.Equal(("reported", "SA300"), Assert.Single((await shop.GetJsonAsync<PortalSalesDto>(feed)).Ready) is var done ? (done.Status, done.PortalTrnNo) : default);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.GetAsync($"{feed}&status=maybe")).StatusCode);
        Assert.Equal("S & C GST 18% HSN 34029051", PortalSales.TaxSet(18m, "34029051", interstate: false));
        Assert.Equal("IGST 12% HSN 3402", PortalSales.TaxSet(12m, " 3402 ", interstate: true));

        using var stranger = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync(feed)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PutAsJsonAsync(url, PortalSettings.Defaults, ApiFactory.Json)).StatusCode);
    }

    [Fact]
    public async Task A_helper_pairs_with_a_code_reads_only_its_companys_feed_and_stops_when_switched_off()
    {
        using var shop = await ShopAsync();
        var (diversey, phenylCo) = (await CompanyAsync(shop, "Diversey India", margin: 8m), await CompanyAsync(shop, "Phenyl Co"));
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L");
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var hotel = (await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sagar" })).ReadAsync<CustomerDto>()).Id;
        var bill = await SellAsync(shop, hotel, (r6, 1m, 1500m));

        // Only companies that give claims, and a name.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/helpers", new { name = "Office PC", supplierIds = Array.Empty<Guid>() })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/helpers", new { name = "X", supplierIds = new[] { diversey } })).StatusCode);
        var made = await (await shop.PostJsonAsync("/api/v1/helpers", new { name = "Office PC", supplierIds = new[] { diversey } })).ReadAsync<HelperDeviceCreated>();
        Assert.Equal(PortalHelpers.CodeLength, made.Code.Length);
        Assert.True(Assert.Single(await shop.GetJsonAsync<List<HelperDeviceDto>>("/api/v1/helpers")).Waiting);

        // The helper has no login: a wrong code is refused, the right one (typed loosely) gives its key, once.
        using var helper = api.CreateClient();
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync("/api/helper/v1/pair", new { code = "ABCD2345" })).StatusCode);
        var typed = $" {made.Code[..4].ToLowerInvariant()}-{made.Code[4..]} ";
        var paired = await (await helper.PostJsonAsync("/api/helper/v1/pair", new { code = typed })).ReadAsync<HelperPaired>();
        Assert.StartsWith(PortalHelpers.KeyStart, paired.Key);
        Assert.Equal(("Jagdish Enterprises", "Diversey India"), (paired.Shop, Assert.Single(paired.Companies).Name));
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync("/api/helper/v1/pair", new { code = made.Code })).StatusCode);

        // With its key it reads this company's feed and marks a bill; never another company's, never another route.
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var feed = $"/api/helper/v1/suppliers/{diversey}/portal-sales?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}";
        Assert.Equal(HttpStatusCode.Unauthorized, (await helper.GetAsync(feed)).StatusCode);
        helper.DefaultRequestHeaders.Add(PortalHelpers.KeyHeader, paired.Key);
        var sales = await helper.GetJsonAsync<PortalSalesDto>(feed);
        Assert.Equal(bill.Id, Assert.Single(sales.Blocked).BillId);
        Assert.Equal(HttpStatusCode.Forbidden, (await helper.GetAsync(feed.Replace(diversey.ToString(), phenylCo.ToString()))).StatusCode);
        (await helper.PutAsJsonAsync($"/api/helper/v1/suppliers/{diversey}/portal-sales/{bill.Id}", new { status = "filled" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var marked = Assert.Single((await shop.GetJsonAsync<PortalBillsDto>($"/api/v1/suppliers/{diversey}/portal-bills?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}")).Bills);
        Assert.Equal(("filled", "By helper: Office PC"), (marked.Status, marked.Note));
        using var keyOnly = api.CreateClient();
        keyOnly.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", paired.Key);
        Assert.Equal(HttpStatusCode.Unauthorized, (await keyOnly.GetAsync($"/api/v1/suppliers/{diversey}/portal-sales?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await keyOnly.GetAsync("/api/v1/customers")).StatusCode);
        // A normal login does not open helper routes.
        Assert.Equal(HttpStatusCode.Unauthorized, (await shop.GetAsync(feed)).StatusCode);

        // Another shop can't see or switch it off; the owner switches it off and the next call is refused.
        var device = Assert.Single(await shop.GetJsonAsync<List<HelperDeviceDto>>("/api/v1/helpers"));
        Assert.Equal((false, "Office PC"), (device.Waiting, device.Name));
        using var stranger = await ShopAsync();
        Assert.Empty(await stranger.GetJsonAsync<List<HelperDeviceDto>>("/api/v1/helpers"));
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PostAsync($"/api/v1/helpers/{device.Id}/revoke", null)).StatusCode);
        (await shop.PostAsync($"/api/v1/helpers/{device.Id}/revoke", null)).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await helper.GetAsync(feed)).StatusCode);
    }

    [Fact]
    public async Task The_helper_reports_each_run_and_the_owner_sees_it_exports_it_and_retries_the_failed_bills()
    {
        using var shop = await ShopAsync();
        var diversey = await CompanyAsync(shop, "Diversey India", margin: 8m);
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L");
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var hotel = (await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sagar" })).ReadAsync<CustomerDto>()).Id;
        var (a, b, c) = (await SellAsync(shop, hotel, (r6, 1m, 1500m)), await SellAsync(shop, hotel, (r6, 1m, 1500m)), await SellAsync(shop, hotel, (r6, 1m, 1500m)));
        var made = await (await shop.PostJsonAsync("/api/v1/helpers", new { name = "Office PC", supplierIds = new[] { diversey } })).ReadAsync<HelperDeviceCreated>();
        using var helper = api.CreateClient();
        var paired = await (await helper.PostJsonAsync("/api/helper/v1/pair", new { code = made.Code })).ReadAsync<HelperPaired>();
        helper.DefaultRequestHeaders.Add(PortalHelpers.KeyHeader, paired.Key);

        // The helper marked the last bill failed during the run, then reports the run as a whole (twice: kept once).
        (await helper.PutAsJsonAsync($"/api/helper/v1/suppliers/{diversey}/portal-sales/{c.Id}", new { status = "failed" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var runId = Guid.CreateVersion7();
        var started = DateTimeOffset.UtcNow.AddMinutes(-5);
        object Run() => new
        {
            id = runId, startedAt = started, endedAt = started.AddMinutes(4), testMode = false, helperVersion = "0.1.0",
            items = new object[]
            {
                new { billId = a.Id, result = "reported", portalTrnNo = "SA300" },
                new { billId = b.Id, result = "alreadyInPortal", portalTrnNo = "SA261" },
                new { billId = c.Id, result = "failed", stop = "lookup" },
                new { billId = Guid.NewGuid(), result = "reported" },
            },
        };
        var url = $"/api/helper/v1/suppliers/{diversey}/portal-runs";
        (await helper.PostJsonAsync(url, Run())).EnsureSuccessStatusCode();
        (await helper.PostJsonAsync(url, Run())).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync(url, new { id = Guid.CreateVersion7(), startedAt = started, endedAt = started, items = new[] { new { billId = a.Id, result = "maybe" } } })).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await shop.PostJsonAsync(url, Run())).StatusCode);

        // "1 entered, 1 already there, 1 needs attention (lookup)"; a bill not of this shop is dropped.
        var run = Assert.Single(await shop.GetJsonAsync<List<PortalRunDto>>($"/api/v1/suppliers/{diversey}/portal-runs"));
        Assert.Equal((1, 1, 1, "Office PC"), (run.Entered, run.AlreadyThere, run.NeedAttention, run.Device));
        var attention = Assert.Single(run.Attention);
        Assert.Equal((c.BillNo, "Hotel Sagar", "lookup"), (attention.BillNo, attention.Customer, attention.Stop));

        var csv = Rows(await shop.GetStringAsync($"/api/v1/suppliers/{diversey}/portal-runs/{runId}/items.csv"));
        Assert.Equal("Invoice No,Invoice Date,Party,Result,Portal Trn No,Reason", csv[0]);
        Assert.Equal(4, csv.Length);
        Assert.Contains(csv, r => r.StartsWith(a.BillNo!, StringComparison.Ordinal) && r.Contains(",reported,SA300,", StringComparison.Ordinal));

        // Retry failed: the failed mark goes, so the next run takes it again; the reported ones are untouched.
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var marks = $"/api/v1/suppliers/{diversey}/portal-bills?from={today:yyyy-MM-dd}&to={today:yyyy-MM-dd}";
        Assert.Equal("failed", (await shop.GetJsonAsync<PortalBillsDto>(marks)).Bills.Single(x => x.BillId == c.Id).Status);
        (await shop.PostAsync($"/api/v1/suppliers/{diversey}/portal-runs/{runId}/retry-failed", null)).EnsureSuccessStatusCode();
        Assert.Equal("pending", (await shop.GetJsonAsync<PortalBillsDto>(marks)).Bills.Single(x => x.BillId == c.Id).Status);

        using var stranger = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/api/v1/suppliers/{diversey}/portal-runs")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.GetAsync($"/api/v1/suppliers/{diversey}/portal-runs/{runId}/items.csv")).StatusCode);
    }

    [Fact]
    public async Task The_helper_gets_draft_claims_with_unreported_bills_and_marks_one_raised_with_the_portals_dc_number()
    {
        using var shop = await ShopAsync();
        var diversey = await CompanyAsync(shop, "Diversey India", margin: 8m);
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L");
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = Guid.CreateVersion7(), name = "Price support", type = ClaimMath.PriceDifference })).EnsureSuccessStatusCode();
        var hotel = (await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sagar" })).ReadAsync<CustomerDto>()).Id;
        var (a, b) = (await SellAsync(shop, hotel, (r6, 1m, 1500m)), await SellAsync(shop, hotel, (r6, 1m, 1500m)));
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var claimId = Guid.CreateVersion7();
        var made = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id = claimId, from = today, to = today, note = "Dec price support" })).ReadAsync<CompanyClaimDto>();

        var device = await (await shop.PostJsonAsync("/api/v1/helpers", new { name = "Office PC", supplierIds = new[] { diversey } })).ReadAsync<HelperDeviceCreated>();
        using var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Add(PortalHelpers.KeyHeader, (await (await helper.PostJsonAsync("/api/helper/v1/pair", new { code = device.Code })).ReadAsync<HelperPaired>()).Key);
        (await helper.PutAsJsonAsync($"/api/helper/v1/suppliers/{diversey}/portal-sales/{a.Id}", new { status = "reported", portalTrnNo = "SA300" }, ApiFactory.Json)).EnsureSuccessStatusCode();

        // The header the portal needs, and the one bill the portal doesn't have yet (its claim money would be lost).
        var url = $"/api/helper/v1/suppliers/{diversey}/claims";
        var claim = Assert.Single(await helper.GetJsonAsync<List<PortalClaimDto>>(url));
        Assert.Equal((made.ClaimNo, today, today, made.Amount, "Dec price support"), (claim.RefNo, claim.From, claim.To, claim.Amount, claim.Remarks));
        Assert.Equal((b.Id, b.BillNo, "Hotel Sagar"), (Assert.Single(claim.Unreported).BillId, claim.Unreported[0].BillNo, claim.Unreported[0].Customer));
        Assert.Equal(b.Id, Assert.Single((await shop.GetJsonAsync<CompanyClaimDto>($"/api/v1/suppliers/{diversey}/claims/{claimId}")).Unreported!).BillId);
        Assert.Equal(HttpStatusCode.Unauthorized, (await shop.GetAsync(url)).StatusCode);

        // The dealer clicked "Claim Is Sent": Raised with the DC number; sent again, the same; another number is refused.
        var sent = $"{url}/{claimId}/sent";
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync(sent, new { dcNo = " " })).StatusCode);
        (await helper.PostJsonAsync(sent, new { dcNo = "DC2612001" })).EnsureSuccessStatusCode();
        (await helper.PostJsonAsync(sent, new { dcNo = "DC2612001" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await helper.PostJsonAsync(sent, new { dcNo = "DC9" })).StatusCode);
        var raised = await shop.GetJsonAsync<CompanyClaimDto>($"/api/v1/suppliers/{diversey}/claims/{claimId}");
        Assert.Equal((CompanyClaims.Raised, "DC2612001", today, made.Amount), (raised.Status, raised.CompanyRef, raised.RaisedOn, raised.Amount));
        Assert.Contains(raised.Events!, e => e.Kind == "raised" && e.Note == "In the portal by helper: Office PC");
        Assert.Empty(await helper.GetJsonAsync<List<PortalClaimDto>>(url));

        // A helper that may only read can't raise; another shop's helper can't see it.
        var reader = await (await shop.PostJsonAsync("/api/v1/helpers", new { name = "Reader PC", supplierIds = new[] { diversey }, canReport = false })).ReadAsync<HelperDeviceCreated>();
        using var readOnly = api.CreateClient();
        readOnly.DefaultRequestHeaders.Add(PortalHelpers.KeyHeader, (await (await readOnly.PostJsonAsync("/api/helper/v1/pair", new { code = reader.Code })).ReadAsync<HelperPaired>()).Key);
        Assert.Equal(HttpStatusCode.Forbidden, (await readOnly.PostJsonAsync(sent, new { dcNo = "DC2612001" })).StatusCode);
    }

    [Fact]
    public async Task An_order_goes_to_the_portal_only_with_codes_and_units_in_the_portals_units_and_gets_its_order_number_once()
    {
        using var shop = await ShopAsync();
        var diversey = await CompanyAsync(shop, "Diversey India", margin: 8m);
        var (r6, r2) = (await ItemAsync(shop, "TASKI R6 2X5L"), await ItemAsync(shop, "TASKI R2 1L"));
        // R6 comes 2 cans to a case in the portal; R2 has no company code yet.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}/portal-unit", new { portalUom = "case", portalFactor = 2m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var orderId = Guid.CreateVersion7();
        var order = await (await shop.PostJsonAsync("/api/v1/suppliers/orders", new
        {
            id = orderId, supplierId = diversey, note = "Urgent", lines = new[] { new { productId = r6, quantity = 5m }, new { productId = r2, quantity = 3m } },
        })).ReadAsync<PurchaseOrderDto>();
        var ask = $"/api/v1/suppliers/orders/{orderId}/send-to-portal";

        // No portal address yet, then an item with no code: both refused, the item named.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostAsync(ask, null)).StatusCode);
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/portal-settings", PortalSettings.Defaults with { Url = "https://indiacrm.solenis.com/", OrderTo = "Mumbai WH", OrderType = "Regular" },
            ApiFactory.Json)).EnsureSuccessStatusCode();
        var gap = await shop.PostAsync(ask, null);
        Assert.Equal(HttpStatusCode.BadRequest, gap.StatusCode);
        Assert.Contains("TASKI R2 1L", await gap.Content.ReadAsStringAsync(), StringComparison.Ordinal);

        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r2}", new { code = "HHR2", dp = 300m, listPrice = 350m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r2}/portal-unit", new { portalUom = "pcs" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostAsync(ask, null)).EnsureSuccessStatusCode();

        var device = await (await shop.PostJsonAsync("/api/v1/helpers", new { name = "Office PC", supplierIds = new[] { diversey } })).ReadAsync<HelperDeviceCreated>();
        using var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Add(PortalHelpers.KeyHeader, (await (await helper.PostJsonAsync("/api/helper/v1/pair", new { code = device.Code })).ReadAsync<HelperPaired>()).Key);
        var url = $"/api/helper/v1/suppliers/{diversey}/portal-orders";
        var sent = Assert.Single(await helper.GetJsonAsync<List<PortalOrderDto>>(url));
        Assert.Equal((PortalOrders.PoNo(order.Number), "Mumbai WH", "Regular", "Fresh", "Urgent"), (sent.PoNo, sent.OrderTo, sent.OrderType, sent.OrderPlType, sent.Remarks));
        var caseLine = sent.Lines.Single(l => l.Code == "HHTLFA1");
        // 5 cans = 2.5 cases at 2 × 1759 a case; 3 R2 pieces at 300.
        Assert.Equal(("CASE", 2.5m, 3518m), (caseLine.Uom, caseLine.Quantity, caseLine.Rate));
        Assert.Equal(2.5m * 3518m + 3 * 300m, sent.Total);
        Assert.Equal(HttpStatusCode.Unauthorized, (await shop.GetAsync(url)).StatusCode);

        // Submitted: the portal's order number on ours, Sent via the portal; again the same, fine; another number refused.
        var placed = $"{url}/{orderId}/placed";
        (await helper.PostJsonAsync(placed, new { orderNo = "SO2612077" })).EnsureSuccessStatusCode();
        (await helper.PostJsonAsync(placed, new { orderNo = "SO2612077" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await helper.PostJsonAsync(placed, new { orderNo = "SO1" })).StatusCode);
        var mine = (await shop.GetJsonAsync<List<PurchaseOrderDto>>("/api/v1/suppliers/orders")).Single(o => o.Id == orderId);
        Assert.Equal(("SO2612077", "sent"), (mine.PortalOrderNo, mine.Stage));
        Assert.Empty(await helper.GetJsonAsync<List<PortalOrderDto>>(url));

        // Status read back from the portal (read only there): under transit → Dispatched with the lorry, noted once.
        var due = $"{url}/status-due";
        Assert.Equal(orderId, Assert.Single(await helper.GetJsonAsync<List<PortalStatusDueDto>>(due)).Id);
        var status = $"{url}/{orderId}/status";
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync(status, new { status = "shipped" })).StatusCode);
        (await helper.PostJsonAsync(status, new { status = "notReceived" })).EnsureSuccessStatusCode();
        Assert.Empty(await helper.GetJsonAsync<List<PortalStatusDueDto>>(due));
        Assert.Equal("sent", (await shop.GetJsonAsync<List<PurchaseOrderDto>>("/api/v1/suppliers/orders")).Single(o => o.Id == orderId).Stage);
        (await helper.PostJsonAsync(status, new { status = "partInTransit", transporter = "VRL", lrNo = "LR-551", vehicleNo = "mh04ab1234" })).EnsureSuccessStatusCode();
        (await helper.PostJsonAsync(status, new { status = "fullInTransit", transporter = "VRL", lrNo = "LR-551" })).EnsureSuccessStatusCode();
        var coming = (await shop.GetJsonAsync<List<ComingOrderDto>>("/api/v1/goods-to-come")).Single(o => o.Id == orderId);
        Assert.Equal(("dispatched", "fullInTransit", "SO2612077"), (coming.Stage, coming.PortalStatus, coming.PortalOrderNo));
        Assert.Equal(("VRL", "LR-551", "MH04AB1234"), (Assert.Single(coming.Shipments).Transporter, coming.Shipments[0].LrNo, coming.Shipments[0].VehicleNo));

        // Cancelled in the portal: flagged for the owner, our order stays open.
        (await helper.PostJsonAsync(status, new { status = "cancelled" })).EnsureSuccessStatusCode();
        var flagged = (await shop.GetJsonAsync<List<PurchaseOrderDto>>("/api/v1/suppliers/orders")).Single(o => o.Id == orderId);
        Assert.Equal((PurchaseOrderStatus.Open, "cancelled"), (flagged.Status, flagged.PortalStatus));

        using var stranger = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await stranger.PostAsync(ask, null)).StatusCode);
    }

    [Fact]
    public async Task A_claim_moves_through_the_companys_steps_and_its_money_lowers_only_that_companys_balance()
    {
        using var shop = await ShopAsync();
        var (diversey, phenylCo) = (await CompanyAsync(shop, "Diversey India", margin: 8m), await CompanyAsync(shop, "Phenyl Co"));
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}", new { id = diversey, name = "Diversey India", claimSteps = new[] { "TM", "ASM", "Finance" } }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L");
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = Guid.CreateVersion7(), name = "Price support", type = ClaimMath.PriceDifference })).EnsureSuccessStatusCode();
        // The shop owes both companies ₹10,000 to begin with.
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/opening", new { id = Guid.CreateVersion7(), amount = 10000m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{phenylCo}/opening", new { id = Guid.CreateVersion7(), amount = 10000m })).EnsureSuccessStatusCode();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sunrise" })).ReadAsync<CustomerDto>();
        await SellAsync(shop, customer.Id, (r6, 5m, 1329.12m));
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var id = Guid.CreateVersion7();
        var made = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id, from = today, to = today })).ReadAsync<CompanyClaimDto>();
        Assert.Equal(2681.05m, made.Amount);
        var url = $"/api/v1/suppliers/{diversey}/claims/{id}";

        // A draft can't be passed or paid yet.
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"{url}/step", new { step = "TM" })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"{url}/receive", new { id = Guid.CreateVersion7(), amount = 100m })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/raise", new { on = today.AddDays(1) })).StatusCode);
        var raised = await (await shop.PostJsonAsync($"{url}/raise", new { companyRef = "JE/CLAIM/DEC/2026" })).ReadAsync<CompanyClaimDto>();
        Assert.Equal((CompanyClaims.Raised, today, "JE/CLAIM/DEC/2026"), (raised.Status, raised.RaisedOn!.Value, raised.CompanyRef));
        Assert.Equal(HttpStatusCode.Conflict, (await shop.DeleteAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"{url}/raise", new { })).StatusCode);

        // Steps as the company named them; the ASM cuts it; the last step approves it at that amount.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/step", new { step = "RSM" })).StatusCode);
        (await shop.PostJsonAsync($"{url}/step", new { step = "tm" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"{url}/step", new { step = "TM" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/step", new { step = "ASM", approvedAmount = 9999m })).StatusCode);
        var cut = await (await shop.PostJsonAsync($"{url}/step", new { step = "ASM", approvedAmount = 2500m, note = "One bill without PO" })).ReadAsync<CompanyClaimDto>();
        Assert.Equal((CompanyClaims.Raised, 2500m), (cut.Status, cut.ApprovedAmount!.Value));
        var approved = await (await shop.PostJsonAsync($"{url}/step", new { step = "Finance" })).ReadAsync<CompanyClaimDto>();
        Assert.Equal((CompanyClaims.Approved, 2500m, 2500m), (approved.Status, approved.ApprovedAmount!.Value, approved.Expected));
        Assert.Equal(["TM", "ASM", "Finance"], approved.StepsDone!);
        Assert.Equal(["raised", "step", "step", "step", "approved"], approved.Events!.Select(e => e.Kind).ToArray());
        Assert.Equal("Jagdish Rao", approved.Events![0].By);

        // Paid in part on a credit note: open for the rest; a retry of the same payment counts once.
        var pay = Guid.CreateVersion7();
        var part = await (await shop.PostJsonAsync($"{url}/receive", new { id = pay, amount = 2000m, creditNoteNo = "CN/88" })).ReadAsync<CompanyClaimDto>();
        await shop.PostJsonAsync($"{url}/receive", new { id = pay, amount = 2000m, creditNoteNo = "CN/88" });
        Assert.Equal((CompanyClaims.PartReceived, 2000m, 0m), (part.Status, part.ReceivedAmount, part.Short));
        var open = await shop.GetJsonAsync<OpenClaimsDto>("/api/v1/company-claims/open");
        Assert.Equal([(diversey, 1, 500m, 500m, 0)], open.Companies.Select(c => (c.SupplierId, c.Claims, c.Outstanding, c.Days0To30, c.OldestDays)).ToArray());
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/receive", new { id = Guid.CreateVersion7(), amount = 700m })).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"{url}/reject", new { reason = "Late" })).StatusCode);

        // Nothing more will come: closed ₹500 short.
        var closed = await (await shop.PostJsonAsync($"{url}/receive", new { id = Guid.CreateVersion7(), amount = 0m, close = true })).ReadAsync<CompanyClaimDto>();
        Assert.Equal((CompanyClaims.Received, 2000m, 500m, "CN/88", today), (closed.Status, closed.ReceivedAmount, closed.Short, closed.CreditNoteNo, closed.SettledOn!.Value));
        open = await shop.GetJsonAsync<OpenClaimsDto>("/api/v1/company-claims/open");
        Assert.Equal((0, 0m, 500m), (open.Companies.Count, open.Outstanding, open.ShortThisYear));
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"{url}/receive", new { id = Guid.CreateVersion7(), amount = 100m })).StatusCode);

        // Only Diversey's khata came down, by the ₹2,000 it credited.
        var suppliers = await shop.GetJsonAsync<List<SupplierDto>>("/api/v1/suppliers");
        Assert.Equal((8000m, 10000m), (suppliers.Single(s => s.Id == diversey).Due, suppliers.Single(s => s.Id == phenylCo).Due));
        var list = await shop.GetJsonAsync<List<CompanyClaimSummary>>($"/api/v1/suppliers/{diversey}/claims");
        Assert.Equal([(CompanyClaims.Received, 2000m, "Finance")], list.Select(c => (c.Status, c.ReceivedAmount, c.LastStep)).ToArray());
    }

    [Fact]
    public async Task A_rejected_claim_is_short_in_full_and_another_shop_cannot_touch_it()
    {
        using var shop = await ShopAsync();
        var diversey = await CompanyAsync(shop, "Diversey India", margin: 8m);
        var r6 = await ItemAsync(shop, "TASKI R6 2X5L");
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = Guid.CreateVersion7(), name = "Price support", type = ClaimMath.PriceDifference })).EnsureSuccessStatusCode();
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sunrise" })).ReadAsync<CustomerDto>();
        await SellAsync(shop, customer.Id, (r6, 1m, 1329.12m));
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id, from = today, to = today })).EnsureSuccessStatusCode();
        var url = $"/api/v1/suppliers/{diversey}/claims/{id}";
        // No steps set for this company: it is approved in one go.
        (await shop.PostJsonAsync($"{url}/raise", new { })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/step", new { step = "TM" })).StatusCode);

        using var theirs = await ShopAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await theirs.PostJsonAsync($"{url}/reject", new { reason = "Mine now" })).StatusCode);
        Assert.Empty((await theirs.GetJsonAsync<OpenClaimsDto>("/api/v1/company-claims/open")).Companies);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{url}/reject", new { reason = " " })).StatusCode);
        var rejected = await (await shop.PostJsonAsync($"{url}/reject", new { reason = "Sold below the floor price" })).ReadAsync<CompanyClaimDto>();
        Assert.Equal((CompanyClaims.Rejected, rejected.Amount, "Sold below the floor price"), (rejected.Status, rejected.Short, rejected.RejectReason));
        // Its sales stay claimed: the company has seen them.
        var again = await (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/preview", new { from = today, to = today })).ReadAsync<ClaimPreview>();
        Assert.Equal((0, 1), (again.Lines.Count, again.AlreadyClaimed));
    }

    [Fact]
    public async Task The_bill_gets_hints_the_portal_check_flags_a_wrong_total_and_the_dashboard_shows_every_company()
    {
        using var shop = await ShopAsync();
        var (diversey, phenylCo, quiet) = (await CompanyAsync(shop, "Diversey India", margin: 8m), await CompanyAsync(shop, "Phenyl Co"), await CompanyAsync(shop, "No Rules Co"));
        var (r5, r6, phenyl, broom) = (await ItemAsync(shop, "TASKI R5 2X5L"), await ItemAsync(shop, "TASKI R6 2X5L"), await ItemAsync(shop, "Phenyl 1L"), await ItemAsync(shop, "Broom"));
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r5}", new { code = "HHTLEA1", dp = 2575m, listPrice = 2781m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{diversey}/claim-prices/{r6}", new { code = "HHTLFA1", dp = 1759m, listPrice = 1899m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{phenylCo}/claim-prices/{phenyl}", new { dp = 80m, listPrice = 100m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{quiet}/claim-prices/{broom}", new { dp = 40m, listPrice = 50m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claim-rules", new { id = Guid.CreateVersion7(), name = "Price support", type = ClaimMath.PriceDifference })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{phenylCo}/claim-rules", new { id = Guid.CreateVersion7(), name = "₹5 a bottle", type = ClaimMath.PerUnit, perUnit = 5m })).EnsureSuccessStatusCode();

        // Hints: only items whose company has a rule running today; the item without rules gets none.
        var hints = await shop.GetJsonAsync<List<ClaimHint>>("/api/v1/company-claims/hints");
        Assert.Equal([(phenyl, "Phenyl Co", 0m), (r5, "Diversey India", 8m), (r6, "Diversey India", 8m)],
            hints.Select(h => (h.ProductId, h.Company, h.Margin)).OrderBy(h => h.Company == "Phenyl Co" ? 0 : 1).ThenBy(h => h.ProductId == r5 ? 0 : 1).ToArray());
        Assert.Equal(ClaimMath.PriceDifference, hints.Single(h => h.ProductId == r5).Rules.Single().Type);

        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Hotel Sunrise" })).ReadAsync<CustomerDto>();
        var mixed = await SellAsync(shop, customer.Id, (r5, 2m, 1889.28m), (phenyl, 4m, 90m), (broom, 1m, 50m));
        var second = await SellAsync(shop, customer.Id, (r6, 5m, 1329.12m));
        (await shop.PostJsonAsync($"/api/v1/bills/{second.Id}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Damaged", lines = new[] { new { lineNo = 1, quantity = 1m } } })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var month = today.ToString("yyyy-MM");

        // Dashboard before any claim: the month's claim money is all unclaimed.
        var board = await shop.GetJsonAsync<ClaimDashboardDto>($"/api/v1/company-claims/dashboard?month={month}");
        var d = board.Companies.Single(c => c.SupplierId == diversey);
        // R5: (2575 − 1889.28 × 0.92) × 2 = 1673.72; R6 with 1 of 5 back: (1759 − 1329.12 × 0.92) × 4 = 2144.84.
        Assert.Equal((3818.56m, 0m, 0m), (d.Unclaimed, d.Draft, d.Waiting));
        // Sales 3778.56 + 4 × 1329.12 = 9095.04; DP 2 × 2575 + 4 × 1759 = 12186; profit −3090.96 + 3818.56.
        Assert.Equal((9095.04m, 12186m, 3818.56m, 727.60m), (d.Sales, d.DpCost, d.ClaimsEarned, d.ProfitAfterClaims));
        Assert.Equal(20m, board.Companies.Single(c => c.SupplierId == phenylCo).Unclaimed);
        Assert.Equal(["Diversey India", "No Rules Co", "Phenyl Co"], board.Companies.Select(c => c.Company).ToArray());

        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims", new { id, from = today, to = today })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/suppliers/{diversey}/claims/{id}/raise", new { })).EnsureSuccessStatusCode();
        board = await shop.GetJsonAsync<ClaimDashboardDto>($"/api/v1/company-claims/dashboard?month={month}");
        d = board.Companies.Single(c => c.SupplierId == diversey);
        Assert.Equal((0m, 0m, 3818.56m, 1, 3818.56m), (d.Unclaimed, d.Draft, d.Waiting, d.OpenClaims, d.ClaimsEarned));
        Assert.Equal((20m, 3818.56m), (board.Unclaimed, board.Waiting));

        // The portal check: what Diversey's items came to on each bill, not the whole bill.
        var url = $"/api/v1/suppliers/{diversey}/claims/{id}/bills";
        var check = await shop.GetJsonAsync<ClaimBillsDto>(url);
        Assert.Equal([(mixed.BillNo!, 4188.56m, 3778.56m, false), (second.BillNo!, 6645.60m, 5316.48m, false)],
            check.Bills.Select(b => (b.BillNo, b.BillTotal, b.CompanyTotal, b.Entered)).ToArray());
        (await shop.PutAsJsonAsync($"{url}/{mixed.Id}", new { entered = true, portalAmount = 3778.56m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"{url}/{second.Id}", new { entered = true, portalAmount = 6645.60m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        check = await shop.GetJsonAsync<ClaimBillsDto>(url);
        Assert.Equal((2, 1), (check.Entered, check.Mismatches));
        Assert.Equal([false, true], check.Bills.Select(b => b.Mismatch).ToArray());
        (await shop.PutAsJsonAsync($"{url}/{second.Id}", new { entered = true, portalAmount = 5316.80m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal(0, (await shop.GetJsonAsync<ClaimBillsDto>(url)).Mismatches);
        (await shop.PutAsJsonAsync($"{url}/{second.Id}", new { entered = false }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal(1, (await shop.GetJsonAsync<ClaimBillsDto>(url)).Entered);
        // A bill not in this claim, and another company's claim, can't be marked.
        Assert.Equal(HttpStatusCode.NotFound, (await shop.PutAsJsonAsync($"{url}/{Guid.CreateVersion7()}", new { entered = true }, ApiFactory.Json)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/suppliers/{phenylCo}/claims/{id}/bills")).StatusCode);

        using var theirs = await ShopAsync();
        Assert.Empty(await theirs.GetJsonAsync<List<ClaimHint>>("/api/v1/company-claims/hints"));
        Assert.Empty((await theirs.GetJsonAsync<ClaimDashboardDto>("/api/v1/company-claims/dashboard")).Companies);
        Assert.Equal(HttpStatusCode.NotFound, (await theirs.GetAsync(url)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.GetAsync("/api/v1/company-claims/dashboard?month=2099-01")).StatusCode);
    }
}
