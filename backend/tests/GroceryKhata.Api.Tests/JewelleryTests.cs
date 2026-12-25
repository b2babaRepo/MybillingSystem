using System.Net;
using System.Net.Http.Headers;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>Jewellery billing by weight and purity: the worked bills from the research, rates, tags, old gold, PAN and the cash limit.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryTests(ApiFactory api)
{
    // IBJA 24K, 27 Oct 2026: ₹1,41,082 per 10 g.
    private const decimal Pure = 14_108.20m;

    [Fact]
    public void Every_IS_2112_2025_silver_grade_can_be_stocked()
    {
        foreach (var grade in new[] { 999, 990, 970, 958, 925, 900, 800 })
            Assert.True(JewelleryMath.ValidPurity("silver", grade), $"silver {grade}");
        Assert.False(JewelleryMath.ValidPurity("silver", 916));
        Assert.Equal(76m, JewelleryMath.Derive(95m, 800));
    }

    [Fact]
    public void A_22K_chain_is_worked_out_like_the_shop_does_it()
    {
        var rate = JewelleryMath.Derive(Pure, 916);
        Assert.Equal(12_923.11m, rate);
        var line = JewelleryMath.Line(1, null, null, "Chain", "gold", 916, 20.450m, 0, rate, 8m, "per_gram", 350m, 0, 0, "AB12CD", null);
        Assert.Equal((264_277.60m, 21_142.21m, 7_157.50m), (line.MetalValue, line.WastageValue, line.MakingAmount));
        Assert.Equal((292_577.31m, 8_777.32m), (line.Taxable, line.Gst));
        var (_, _, roundOff, total) = JewelleryMath.Sum([line]);
        Assert.Equal((301_355m, 0.37m), (total, roundOff));
    }

    [Fact]
    public void An_18K_diamond_ring_and_old_gold_taken_against_it()
    {
        var line = JewelleryMath.Line(1, null, null, "Ring", "gold", 750, 4.200m, 0.060m, JewelleryMath.Derive(Pure, 750), 0, "percent", 15m, 18_000m, 0, "XY34ZQ", null);
        Assert.Equal(4.140m, line.Net);
        Assert.Equal((43_805.96m, 6_570.89m, 68_376.85m, 2_051.31m), (line.MetalValue, line.MakingAmount, line.Taxable, line.Gst));
        var old = JewelleryMath.Old("Old bangle", "gold", 5.000m, 87.5m, Pure, 2m);
        Assert.Equal((4.375m, 1_234.47m, 60_488.91m), (old.Fine, old.Deduction, old.Value));
    }

    [Fact]
    public void Silver_payal_pays_3_percent_gst_on_the_whole_value()
    {
        var line = JewelleryMath.Line(1, null, null, "Payal pair", "silver", 925, 120m, 0, 235m, 0, "per_gram", 20m, 0, 0, null, null);
        Assert.Equal((30_600m, 918m), (line.Taxable, line.Gst));
    }

    [Fact]
    public async Task Tagged_pieces_show_online_priced_like_the_bill_once_the_owner_turns_it_on()
    {
        var (shop, auth) = await api.SignUpGstAsync("Online Jewellers");
        await MakeJewelleryShopAsync(auth.ShopId!.Value);
        var slug = auth.Memberships.Single().ShopSlug;
        var guest = api.CreateClient();
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var chain = new { name = "Chain", metal = "gold", purity = 916, gross = 20.45m, wastagePercent = 8m, makingType = "per_gram", makingValue = 350m, huid = "AB12CD", category = "Chains" };
        (await shop.PostJsonAsync("/api/v1/jewellery/pieces", chain)).EnsureSuccessStatusCode();
        var sold = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", chain with { huid = "ZZ99ZZ" })).ReadAsync<JewelleryPieceDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = sold.Id } }, moneyPaid = 301_355m, mode = "upi", pan = "ABCDE1234F" })).EnsureSuccessStatusCode();

        Assert.Null((await guest.GetJsonAsync<GroceryKhata.Api.Planner.StoreDto>($"/api/v1/store/{slug}")).Pieces);
        (await shop.PutJsonAsync("/api/v1/jewellery/settings/show-online", new { show = true })).EnsureSuccessStatusCode();
        var pieces = (await guest.GetJsonAsync<GroceryKhata.Api.Planner.StoreDto>($"/api/v1/store/{slug}")).Pieces!;
        // Only the unsold one, at the same ₹3,01,355 the counter bills (see the 22K chain above).
        var piece = Assert.Single(pieces);
        Assert.Equal(("Chain", "22K", null, 301_355m), (piece.Name, piece.Karat, piece.Huid, piece.Price)); // the HUID goes on the bill, not the public store
    }

    [Fact]
    public async Task The_shop_page_shows_todays_gold_and_silver_rates()
    {
        var (shop, auth) = await api.SignUpGstAsync("Rate Jewellers");
        await MakeJewelleryShopAsync(auth.ShopId!.Value);
        var slug = auth.Memberships.Single().ShopSlug;
        var guest = api.CreateClient();
        Assert.Null((await guest.GetJsonAsync<GroceryKhata.Api.Planner.StoreDto>($"/api/v1/store/{slug}")).Rates);

        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new object[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m }, new { metal = "silver", purity = 999, sellPerGram = 240m } } });
        var rates = (await guest.GetJsonAsync<GroceryKhata.Api.Planner.StoreDto>($"/api/v1/store/{slug}")).Rates!;
        // 24K, 22K and 18K (worked out from the pure rate) and silver; the buying rate is never shown.
        Assert.Equal([("gold", 999, 10_000m), ("gold", 916, 9_160m), ("gold", 750, 7_500m), ("silver", 999, 240m)], rates.Select(r => (r.Metal, r.Purity, r.PerGram)).ToArray());
    }

    [Fact]
    public async Task Money_paid_is_what_the_bill_takes_never_the_note_handed_over()
    {
        var (shop, _) = await api.SignUpGstAsync("Change Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        // 2 g of 22K at 9,160 + ₹500 making = 18,820, with 3% GST 19,384.60: ₹19,385 to pay.
        var ring = new { name = "Ring", metal = "gold", purity = 916, gross = 2m, makingType = "per_piece", makingValue = 500m };

        var overpaid = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { ring }, moneyPaid = 20_000m, mode = "cash" });
        Assert.Equal(HttpStatusCode.BadRequest, overpaid.StatusCode);
        Assert.Contains("19,385", await overpaid.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.OK, (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { ring }, moneyPaid = 19_385m, mode = "cash" })).StatusCode);
    }

    [Fact]
    public async Task A_typed_line_on_a_bill_needs_a_proper_HUID_like_a_tagged_piece()
    {
        var (shop, _) = await api.SignUpGstAsync("Huid Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        object Ring(string huid) => new { name = "Ring", metal = "gold", purity = 916, gross = 2m, makingType = "per_piece", makingValue = 500m, huid };

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { Ring("abc") } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { Ring("abc") }, moneyPaid = 19_385m, mode = "upi" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { Ring("ab12cd") }, moneyPaid = 19_385m, mode = "upi" })).StatusCode);
    }

    [Fact]
    public async Task Two_counters_cannot_sell_the_same_piece_at_the_same_moment()
    {
        var (shop, _) = await api.SignUpGstAsync("Twin Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m } } });
        var piece = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ring", metal = "gold", purity = 916, gross = 2m, makingType = "per_piece", makingValue = 500m, fixedPrice = 5_000m })).ReadAsync<JewelleryPieceDto>();

        var tries = await Task.WhenAll(Enumerable.Range(0, 6).Select(_ =>
            shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = piece.Id } }, moneyPaid = 5_150m, mode = "upi" })));
        Assert.Equal(1, tries.Count(r => r.IsSuccessStatusCode));
        Assert.All(tries.Where(r => !r.IsSuccessStatusCode), r => Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode));
    }

    [Fact]
    public async Task A_piece_is_found_by_every_word_of_its_name_in_any_order()
    {
        var (shop, _) = await api.SignUpGstAsync("Name Jewellers");
        foreach (var name in new[] { "Gents ring", "Ladies ring", "Jhumka" })
            await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name, metal = "gold", purity = 916, gross = 2m, makingType = "per_piece", makingValue = 500m });

        async Task<string> Find(string q) => string.Join(", ", (await shop.GetJsonAsync<List<JewelleryPieceDto>>($"/api/v1/jewellery/pieces?q={Uri.EscapeDataString(q)}")).Select(p => p.Name).Order());
        Assert.Equal("Gents ring, Ladies ring", await Find("ring"));
        Assert.Equal("Gents ring", await Find("RING gents"));
        Assert.Equal("Jhumka", await Find("jhum"));
        Assert.Equal("Ladies ring", await Find("J-2"));
        Assert.Equal("", await Find("ring silver"));
    }

    [Fact]
    public async Task The_owner_dates_a_bill_back_within_this_month_only()
    {
        var (shop, _) = await api.SignUpGstAsync("Late Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 10_000m, buyPerGram = 10_000m } } });
        object Body(DateTimeOffset at, Guid id) => new
        {
            billId = id, moneyPaid = 545m, mode = "cash", occurredAt = at,
            lines = new[] { new { name = "Coin", metal = "gold", purity = 999, gross = 1m, fixedPrice = 1_500m } }, oldMetal = new[] { new { metal = "gold", gross = 0.1m, reading = 100m } },
        };

        var now = DateTimeOffset.UtcNow;
        var today = DateOnly.FromDateTime(now.ToOffset(TimeSpan.FromHours(5.5)).DateTime);
        var monthStart = new DateTimeOffset(today.Year, today.Month, 1, 0, 0, 0, TimeSpan.FromHours(5.5));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/bills", Body(monthStart.AddMinutes(-1), Guid.CreateVersion7()))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/bills", Body(now.AddDays(1), Guid.CreateVersion7()))).StatusCode);

        // The bill and the old gold it took both belong to that day.
        var id = Guid.CreateVersion7();
        var saved = await shop.PostJsonAsync("/api/v1/jewellery/bills", Body(monthStart, id));
        Assert.True(saved.IsSuccessStatusCode, await saved.Content.ReadAsStringAsync());
        Assert.Equal(monthStart, (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{id}")).Bill.OccurredAt);
        Assert.Equal(1_000m, (await shop.GetJsonAsync<ExpensePageDto>($"/api/v1/expenses?date={monthStart:yyyy-MM-dd}")).Total);
    }

    [Fact]
    public async Task A_tagged_piece_sells_once_and_old_gold_pays_part_of_the_bill()
    {
        var (shop, _) = await api.SignUpGstAsync("Soni Jewellers");
        var rates = await (await shop.PostJsonAsync("/api/v1/jewellery/rates", new
        {
            rates = new object[] { new { metal = "gold", purity = 999, sellPerGram = Pure, buyPerGram = Pure }, new { metal = "silver", purity = 999, sellPerGram = 240m } },
        })).ReadAsync<MetalRatesDto>();
        // 22K was not set: it comes from the pure rate.
        Assert.Contains(rates.Current, r => r.Metal == "gold" && r.Purity == 916 && r.SellPerGram == 12_923.11m && r.Derived);

        var piece = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ring", metal = "gold", purity = 750, gross = 4.2m, stone = 0.06m, makingType = "percent", makingValue = 15m, stoneValue = 18_000m, huid = "xy34zq" }))
            .ReadAsync<JewelleryPieceDto>();
        Assert.Equal((1, 4.140m, "XY34ZQ"), (piece.TagNo, piece.Net, piece.Huid));
        // The tag's QR reads "GKJ:1".
        Assert.Single(await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces?q=GKJ:1"));

        var customer = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Meena Devi", phone = "9876501234" });
        var billId = Guid.CreateVersion7();
        var bill = await (await shop.PostJsonAsync("/api/v1/jewellery/bills", new
        {
            billId, customerId = customer, lines = new[] { new { pieceId = piece.Id } },
            oldMetal = new[] { new { description = "Old bangle", metal = "gold", gross = 5m, reading = 87.5m, deductionPercent = 2m } },
            moneyPaid = 9_939m, mode = "cash",
        })).ReadAsync<JewelleryBillDto>();
        Assert.Equal((60_488.91m, 1), (bill.OldMetalValue, bill.Lines.Count));
        Assert.Equal(68_376.85m, bill.Lines[0].Taxable);

        // The piece is sold and cannot be billed again.
        Assert.Empty(await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces"));
        var again = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = piece.Id } }, moneyPaid = 70_428m, mode = "upi" });
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);

        // The drawer: the whole bill came in, the old gold "bought" went out, so only the ₹9,939 that changed hands remains.
        var drawer = await shop.GetJsonAsync<CashCountDto>("/api/v1/cash-count");
        Assert.Equal(9_939m, drawer.CashIn - drawer.CashOut);
    }

    [Fact]
    public async Task Old_gold_bought_without_a_sale_gets_a_numbered_voucher_and_needs_PAN_from_two_lakh()
    {
        var (shop, _) = await api.SignUpGstAsync("Swarn Kala");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure, buyPerGram = 13_800m } } });
        var ring = new { description = "Old ring", metal = "gold", gross = 10m, reading = 91.6m, deductionPercent = 2m };

        var id = Guid.CreateVersion7();
        var voucher = await (await shop.PostJsonAsync("/api/v1/jewellery/old-metal-vouchers", new { id, sellerName = "Kamla Devi", sellerPhone = "9876500011", mode = "cash", oldMetal = new[] { ring } }))
            .ReadAsync<OldMetalVoucherDto>();
        // 10 g × 91.6% = 9.160 g fine × ₹13,800 = ₹1,26,408, less 2% = ₹1,23,879.84.
        Assert.Equal((1, "Kamla Devi", 123_879.84m), (voucher.Number, voucher.SellerName, voucher.Total));
        Assert.Contains(voucher.Problems, p => p.Contains("40A(3)"));
        var again = await (await shop.PostJsonAsync("/api/v1/jewellery/old-metal-vouchers", new { id, sellerName = "Kamla Devi", mode = "cash", oldMetal = new[] { ring } })).ReadAsync<OldMetalVoucherDto>();
        Assert.Equal(voucher.Id, again.Id);

        var big = new { description = "Old bangles", metal = "gold", gross = 20m, reading = 91.6m };
        var noPan = await shop.PostJsonAsync("/api/v1/jewellery/old-metal-vouchers", new { id = Guid.CreateVersion7(), sellerName = "Rani", mode = "bank", oldMetal = new[] { big } });
        Assert.Equal(HttpStatusCode.BadRequest, noPan.StatusCode);
        var withPan = await (await shop.PostJsonAsync("/api/v1/jewellery/old-metal-vouchers", new { id = Guid.CreateVersion7(), sellerName = "Rani", pan = "abcde1234f", mode = "bank", oldMetal = new[] { big } }))
            .ReadAsync<OldMetalVoucherDto>();
        Assert.Equal((2, "ABCDE1234F"), (withPan.Number, withPan.Pan));
        Assert.Empty(withPan.Problems);
        Assert.Equal(2, (await shop.GetJsonAsync<List<OldMetalVoucherDto>>("/api/v1/jewellery/old-metal-vouchers")).Count);
    }

    [Fact]
    public async Task A_rate_booked_on_an_order_protects_the_customer_when_gold_goes_up()
    {
        var (shop, _) = await api.SignUpGstAsync("Akshaya Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 916, sellPerGram = 7_000m }, new { metal = "gold", purity = 999, sellPerGram = 7_600m } } });
        var customer = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Sunita", phone = "9876501299" });
        var order = await shop.PostJsonAsync("/api/v1/jewellery/orders", new { kind = "order", customerId = customer, description = "Bridal set", metal = "gold", purity = 916, weight = 40m, fixedRate = 7_000m, dueOn = "2027-05-01" });
        Assert.Equal(HttpStatusCode.OK, order.StatusCode);

        // Gold goes up: the booked ₹7,000/g applies.
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 916, sellPerGram = 7_400m } } });
        var line = new { name = "Bridal set", metal = "gold", purity = 916, gross = 40m, huid = "BR1D4L" };
        var up = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId = customer, lines = new[] { line } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(7_000m, up.Lines[0].RatePerGram);
        Assert.Contains(up.Problems, p => p.Contains("booked rate"));

        // Gold comes down below the booking: the customer pays today's lower rate. Walk-ins pay today's rate as always.
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 916, sellPerGram = 6_800m } } });
        var down = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId = customer, lines = new[] { line } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(6_800m, down.Lines[0].RatePerGram);
        var walkIn = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { line } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(6_800m, walkIn.Lines[0].RatePerGram);
    }

    [Fact]
    public async Task Printed_tags_are_marked_and_the_price_code_needs_ten_different_letters()
    {
        var (shop, _) = await api.SignUpGstAsync("Tag Jewellers");
        var ring = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ring", metal = "gold", purity = 916, gross = 5m, makingType = "per_gram", makingValue = 400m, huid = "TG12AB" }))
            .ReadAsync<JewelleryPieceDto>();
        Assert.Null(ring.TagPrintedAt);

        var marked = await shop.PostJsonAsync("/api/v1/jewellery/pieces/tags-printed", new { ids = new[] { ring.Id } });
        marked.EnsureSuccessStatusCode();
        var pieces = await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces");
        Assert.NotNull(pieces.Single(p => p.Id == ring.Id).TagPrintedAt);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/pieces/tags-printed", new { ids = Array.Empty<Guid>() })).StatusCode);

        // Ten different letters for 1–9 and 0; a repeated letter can't be read back, so it is refused.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync("/api/v1/jewellery/settings/price-code", new { word = "JEWELRYBOX" })).StatusCode);
        Assert.Equal("JEWLORSTAX", (await (await shop.PutJsonAsync("/api/v1/jewellery/settings/price-code", new { word = "jewlorstax" })).ReadAsync<JewellerySettingsDto>()).PriceCode);
        Assert.Equal("JEWLORSTAX", (await shop.GetJsonAsync<JewellerySettingsDto>("/api/v1/jewellery/settings")).PriceCode);
        Assert.Null((await (await shop.PutJsonAsync("/api/v1/jewellery/settings/price-code", new { word = "" })).ReadAsync<JewellerySettingsDto>()).PriceCode);

        // The usual old-metal deductions: outside gold starts at 2%; each is 0–30%.
        Assert.Equal(2m, (await shop.GetJsonAsync<JewellerySettingsDto>("/api/v1/jewellery/settings")).OutsideOld);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync("/api/v1/jewellery/settings/deductions", new { buybackGold = 40m, buybackSilver = 0m, outsideOld = 2m })).StatusCode);
        var usual = await (await shop.PutJsonAsync("/api/v1/jewellery/settings/deductions", new { buybackGold = 1.5m, buybackSilver = 5m, outsideOld = 3m })).ReadAsync<JewellerySettingsDto>();
        Assert.Equal((1.5m, 5m, 3m), (usual.BuybackGold, usual.BuybackSilver, usual.OutsideOld));
    }

    [Fact]
    public async Task Staff_can_only_cut_making_and_wastage_as_far_as_the_owner_allows()
    {
        var (owner, _) = await api.SignUpGstAsync("Kundan Jewellers");
        await owner.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var piece = await (await owner.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Chain", metal = "gold", purity = 916, gross = 10m, wastagePercent = 8m, makingType = "per_gram", makingValue = 500m, huid = "KJ12AB" }))
            .ReadAsync<JewelleryPieceDto>();
        var helperPhone = ApiFactory.NewPhone();
        await owner.PostJsonAsync("/api/v1/shop/staff", new { name = "Raju", phone = helperPhone, pin = "4826" });
        var helperAuth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone = helperPhone, password = "4826" })).ReadAsync<AuthResponse>();
        var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", helperAuth.AccessToken);

        Assert.Equal(HttpStatusCode.Forbidden, (await helper.PutJsonAsync("/api/v1/jewellery/settings", new { maxOffPercent = 50m })).StatusCode);
        Assert.Equal(10m, (await (await owner.PutJsonAsync("/api/v1/jewellery/settings", new { maxOffPercent = 10m })).ReadAsync<JewellerySettingsDto>()).MaxOffPercent);

        // ₹500/g making may go down to ₹450/g for staff, not ₹400/g; the owner may give any discount.
        object Bill(decimal making) => new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = piece.Id, makingValue = making } }, moneyPaid = 0m, mode = "upi" };
        var tooMuch = await helper.PostJsonAsync("/api/v1/jewellery/bills", Bill(400m));
        Assert.Equal(HttpStatusCode.BadRequest, tooMuch.StatusCode);
        Assert.Contains("at most 10%", await tooMuch.Content.ReadAsStringAsync());
        var quote = await (await helper.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = piece.Id, makingValue = 450m } } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(HttpStatusCode.OK, (await helper.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = piece.Id, makingValue = 450m } }, moneyPaid = quote.Total, mode = "upi" })).StatusCode);
    }

    [Fact]
    public async Task Two_lakh_needs_PAN_and_cash_stops_below_two_lakh()
    {
        var (shop, _) = await api.SignUpGstAsync("Verma Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var chain = new { name = "Chain", metal = "gold", purity = 916, gross = 20.45m, wastagePercent = 8m, makingType = "per_gram", makingValue = 350m, huid = "AB12CD" };

        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { chain } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal((301_355m, true, 199_999m), (quote.Total, quote.PanNeeded, quote.CashLimit));

        var noPan = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { chain }, moneyPaid = 301_355m, mode = "upi" });
        Assert.Equal(HttpStatusCode.BadRequest, noPan.StatusCode);

        var allCash = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { chain }, moneyPaid = 301_355m, mode = "cash", pan = "ABCDE1234F" });
        Assert.Equal(HttpStatusCode.BadRequest, allCash.StatusCode);

        var ok = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { chain }, moneyPaid = 301_355m, mode = "upi", pan = "abcde1234f" });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        Assert.Equal("ABCDE1234F", (await ok.ReadAsync<JewelleryBillDto>()).Pan);
    }

    [Fact]
    public async Task A_bill_paid_part_cash_part_UPI_keeps_both_parts_and_only_the_cash_part_meets_the_limit()
    {
        var (shop, _) = await api.SignUpGstAsync("Soni Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var chain = new { name = "Chain", metal = "gold", purity = 916, gross = 20.45m, wastagePercent = 8m, makingType = "per_gram", makingValue = 350m, huid = "AB12CD" };
        var customerId = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customerId, name = "Meena" })).EnsureSuccessStatusCode();

        // Parts that don't add up, and a cash part over the limit, are refused.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId, lines = new[] { chain }, pan = "ABCDE1234F",
            moneyPaid = 301_355m, payments = new[] { new { mode = "cash", amount = 100_000m }, new { mode = "upi", amount = 100_000m } } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId, lines = new[] { chain }, pan = "ABCDE1234F",
            moneyPaid = 301_355m, payments = new[] { new { mode = "cash", amount = 200_000m }, new { mode = "upi", amount = 101_355m } } })).StatusCode);

        // ₹1 lakh cash + ₹1.5 lakh UPI, the rest on khata due in a month.
        var due = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5)).AddDays(30);
        var ok = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId, lines = new[] { chain }, pan = "ABCDE1234F", dueOn = due,
            moneyPaid = 250_000m, payments = new[] { new { mode = "cash", amount = 100_000m }, new { mode = "upi", amount = 150_000m } } });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        var bill = (await (await shop.GetAsync($"/api/v1/bills/{(await ok.ReadAsync<JewelleryBillDto>()).BillId}")).ReadAsync<BillView>()).Bill;
        Assert.Equal([(PaymentMode.Upi, 150_000m), (PaymentMode.Cash, 100_000m)], bill.Payments!.Select(p => (p.Mode, p.Amount)).ToArray());
        Assert.Equal(due, bill.DueOn);

        // Only the ₹1 lakh in cash counts toward today's limit.
        var next = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId, lines = new[] { chain with { huid = "ZZ12CD" } } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(99_999m, next.CashLimit);
    }

    [Fact]
    public async Task Old_gold_takes_off_less_weight_and_a_sold_piece_is_bought_back_by_its_tag()
    {
        var (shop, _) = await api.SignUpGstAsync("Verma Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var ring = new { name = "Ring", metal = "gold", purity = 916, gross = 5.2m, stone = 0.2m, makingType = "per_gram", makingValue = 400m, huid = "AB12CD" };
        var bangle = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", ring)).ReadAsync<JewelleryPieceDto>();
        var sale = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", ring with { huid = "CD34EF" })).ReadAsync<JewelleryPieceDto>();

        // 10 g with 0.5 g of lac, tested at 91.6% on XRF: fine 9.5 g × 91.6% = 8.702 g.
        var old = new { description = "Kada", metal = "gold", gross = 10m, lessWeight = 0.5m, reading = 91.6m, deductionPercent = 0m, testedBy = "xrf" };
        var q = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = sale.Id } }, oldMetal = new[] { old } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(8.702m, q.OldMetal[0].Fine);
        Assert.Equal("xrf", q.OldMetal[0].TestedBy);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = sale.Id } }, oldMetal = new[] { old with { lessWeight = 10m } } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = sale.Id } },
            oldMetal = new[] { new { description = "Kada", metal = "gold", gross = 10m, reading = 91.6m, ratePerGram = 8m } } })).StatusCode);

        // A piece still in stock can't be bought back; once sold, its tag gives the weight and purity.
        var buyback = new { metal = "gold", gross = 0m, reading = 0m, deductionPercent = 0m, buybackTag = bangle.TagNo };
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = sale.Id } }, oldMetal = new[] { buyback } })).StatusCode);
        var first = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = bangle.Id } } })).ReadAsync<JewelleryQuoteDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { new { pieceId = bangle.Id } }, moneyPaid = first.Total, mode = "upi" })).EnsureSuccessStatusCode();
        var back = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { pieceId = sale.Id } }, oldMetal = new[] { buyback } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Equal(4.58m, back.OldMetal[0].Fine);
        Assert.Equal(bangle.TagNo, back.OldMetal[0].BuybackTag);
        Assert.StartsWith($"Buyback J-{bangle.TagNo}", back.OldMetal[0].Description);
    }

    [Fact]
    public async Task An_estimate_locks_its_rate_and_the_bill_made_from_it_keeps_that_rate()
    {
        var (shop, _) = await api.SignUpGstAsync("Mehta Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var ring = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ring", metal = "gold", purity = 916, gross = 5m, makingType = "per_gram", makingValue = 400m, huid = "AB12CD" }))
            .ReadAsync<JewelleryPieceDto>();
        var lines = new[] { new { pieceId = ring.Id } };

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/estimates", new { id = Guid.CreateVersion7(), lines, validDays = 60 })).StatusCode);
        var est = await (await shop.PostJsonAsync("/api/v1/jewellery/estimates", new { id = Guid.CreateVersion7(), lines, validDays = 7 })).ReadAsync<JewelleryEstimateDto>();
        Assert.Equal("open", est.Status);
        var lockedRate = est.Quote.Lines[0].RatePerGram;
        Assert.Equal(lockedRate, est.Request.Lines![0].RatePerGram);

        // The day's rate goes up 10%: a plain quote moves, a bill from the estimate does not.
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure * 1.1m } } });
        var today = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines })).ReadAsync<JewelleryQuoteDto>();
        Assert.True(today.Lines[0].RatePerGram > lockedRate);
        var bill = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines, moneyPaid = est.Total, mode = "upi", estimateId = est.Id });
        Assert.Equal(HttpStatusCode.OK, bill.StatusCode);
        var saved = await bill.ReadAsync<JewelleryBillDto>();
        Assert.Equal(lockedRate, saved.Lines[0].RatePerGram);

        // Billed once: it can't be billed again.
        var again = await shop.GetJsonAsync<JewelleryEstimateDto>($"/api/v1/jewellery/estimates/{est.Id}");
        Assert.Equal("billed", again.Status);
        Assert.Equal(saved.BillId, again.BillId);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines, moneyPaid = 0m, estimateId = est.Id })).StatusCode);
    }

    [Fact]
    public async Task GST_is_added_only_by_a_registered_shop_and_it_may_make_a_bill_without_GST()
    {
        var piece = new { name = "Ring", metal = "gold", purity = 916, gross = 5m, makingType = "per_gram", makingValue = 400m, huid = "AB12CD" };
        var rates = new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } };

        // No GSTIN: no GST, and asking for it changes nothing.
        var (plain, _) = await api.SignUpAsync("Plain Jewellers");
        await plain.PostJsonAsync("/api/v1/jewellery/rates", rates);
        var q = await (await plain.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { piece } })).ReadAsync<JewelleryQuoteDto>();
        Assert.False(q.GstRegistered);
        Assert.False(q.GstCharged);
        Assert.Equal(0m, q.Gst);

        // Registered: 3% by default; a bill without GST when the owner picks it, and the saved bill carries no GSTIN.
        var (gst, _) = await api.SignUpGstAsync("Gst Jewellers");
        await gst.PostJsonAsync("/api/v1/jewellery/rates", rates);
        var with = await (await gst.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { piece } })).ReadAsync<JewelleryQuoteDto>();
        Assert.True(with.GstCharged);
        Assert.Equal(decimal.Round(with.Taxable * 0.03m, 2), with.Gst);
        var without = await (await gst.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { piece }, withoutGst = true })).ReadAsync<JewelleryQuoteDto>();
        Assert.False(without.GstCharged);
        Assert.Equal(0m, without.Gst);
        var ok = await gst.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines = new[] { piece }, moneyPaid = without.Total, mode = "upi", withoutGst = true });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        var bill = (await (await gst.GetAsync($"/api/v1/bills/{(await ok.ReadAsync<JewelleryBillDto>()).BillId}")).ReadAsync<BillView>()).Bill;
        Assert.Equal(without.Total, bill.Total);
    }

    [Theory]
    [InlineData(null, null, "27", false)]   // a walk-in: the shop's own state (27)
    [InlineData(null, "24", "24", true)]    // sent to another state, though the buyer has no GSTIN
    [InlineData("24", null, "24", true)]    // the buyer's GSTIN decides when the counter says nothing
    [InlineData("24", "27", "27", false)]   // that buyer collecting at the shop: local
    public async Task The_state_chosen_at_the_counter_decides_IGST_or_CGST_and_SGST(string? buyerState, string? chosen, string expected, bool igst)
    {
        var (shop, auth) = await api.SignUpGstAsync("Supply Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        Guid? customerId = null;
        if (buyerState is not null)
        {
            customerId = Guid.CreateVersion7();
            Assert.True((await shop.PostJsonAsync("/api/v1/customers", new { id = customerId, name = "Buyer", phone = (string?)null })).IsSuccessStatusCode);
            using var scope = api.Services.CreateScope();
            scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(auth.ShopId!.Value);
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            (await db.Customers.SingleAsync(c => c.Id == customerId)).Gstin = $"{buyerState}AAACS1234F1Z5";
            await db.SaveChangesAsync();
        }
        var lines = new[] { new { name = "Ring", metal = "gold", purity = 916, gross = 5m, makingType = "per_gram", makingValue = 400m, huid = "AB12CD" } };
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId, lines })).ReadAsync<JewelleryQuoteDto>();
        var saved = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), customerId, lines, moneyPaid = quote.Total, mode = "upi", placeOfSupply = chosen });
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        var bill = (await (await shop.GetAsync($"/api/v1/bills/{(await saved.ReadAsync<JewelleryBillDto>()).BillId}")).ReadAsync<BillView>()).Bill;
        Assert.Equal(expected, bill.PlaceOfSupply);
        Assert.Equal(quote.Total, bill.Total);
        var line = Assert.Single(bill.Lines);
        Assert.Equal(igst, line.Igst > 0);
        Assert.Equal(!igst, line.Cgst > 0 && line.Sgst > 0);
        Assert.Equal(line.Amount, line.TaxableValue + (line.Cgst ?? 0) + (line.Sgst ?? 0) + (line.Igst ?? 0));

        var wrong = await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines, moneyPaid = quote.Total, mode = "upi", placeOfSupply = "99" });
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
    }

    [Fact]
    public async Task Gold_without_a_rate_or_HUID_is_flagged_and_helpers_cannot_set_rates_for_other_shops()
    {
        var (shop, _) = await api.SignUpGstAsync("Rao Jewellers");
        var noRate = await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { name = "Stud", metal = "gold", purity = 916, gross = 2.1m } } });
        Assert.Equal(HttpStatusCode.BadRequest, noRate.StatusCode);

        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = Pure } } });
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines = new[] { new { name = "Stud", metal = "gold", purity = 916, gross = 2.1m } } })).ReadAsync<JewelleryQuoteDto>();
        Assert.Contains(quote.Problems, p => p.Contains("HUID"));

        var (other, _) = await api.SignUpGstAsync("Other Shop");
        var otherRates = await other.GetJsonAsync<MetalRatesDto>("/api/v1/jewellery/rates");
        Assert.Empty(otherRates.Current);
    }

    /// <summary>The shop page shows rates and pieces only for a jewellery shop: sign-up makes a grocery, so switch it.</summary>
    private async Task MakeJewelleryShopAsync(Guid shopId)
    {
        using var scope = api.Services.CreateScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(shopId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var shop = await db.Shops.SingleAsync(s => s.Id == shopId);
        shop.Type = GroceryKhata.Api.Shops.ShopType.Jewellery;
        await db.SaveChangesAsync();
    }
}
