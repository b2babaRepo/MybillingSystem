using System.Security.Claims;
using System.Text.RegularExpressions;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

// A jewellery shop's bill is a weight calculation, not a price lookup: (net weight × the day's rate for that purity)
// + wastage + making + stones + hallmark = the taxable value, then GST at 3% on all of it (CBIC FAQ: making is part of
// the value of the jewellery; 5% applies only to a karigar's job work). Each bill keeps the rate it used.

/// <summary>The rate set for one metal and purity at one moment. Every change is kept, so a bill can be checked later.</summary>
public sealed class MetalRate : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>gold or silver.</summary>
    public required string Metal { get; set; }

    /// <summary>Fineness in thousandths: 999, 995, 916 (22K), 750 (18K), 585 (14K); silver 999 or 925.</summary>
    public int Purity { get; set; }

    /// <summary>Selling rate per gram, before GST.</summary>
    public decimal SellPerGram { get; set; }

    /// <summary>What the shop pays per gram of this purity for old metal; null: the selling rate.</summary>
    public decimal? BuyPerGram { get; set; }

    public Guid SetByUserId { get; set; }
}

/// <summary>One finished ornament with its tag: weighed and described once, sold once.</summary>
public sealed class JewelleryPiece : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>The shop's tag number (printed J-12 on the tag, and in its QR code).</summary>
    public int TagNo { get; set; }

    public required string Name { get; set; }

    public string? Category { get; set; }

    public required string Metal { get; set; }

    public int Purity { get; set; }

    /// <summary>Grams, to 3 decimals.</summary>
    public decimal Gross { get; set; }

    /// <summary>Stones' weight in grams (1 carat = 0.2 g): not charged at the metal rate.</summary>
    public decimal Stone { get; set; }

    public decimal WastagePercent { get; set; }

    /// <summary>per_gram (on net weight), per_gram_gross (on gross weight, stones included), percent (of metal value) or per_piece.</summary>
    public required string MakingType { get; set; }

    public decimal MakingValue { get; set; }

    public decimal StoneValue { get; set; }

    public decimal HallmarkCharge { get; set; }

    /// <summary>The 6-character BIS hallmark unique ID.</summary>
    public string? Huid { get; set; }

    /// <summary>Sold at a fixed price instead of by weight (silver articles, small items); null: by weight.</summary>
    public decimal? FixedPrice { get; set; }

    public Guid? SoldBillId { get; set; }

    public DateTimeOffset? SoldAt { get; set; }

    /// <summary>The tray or counter the piece is kept in, for opening and closing counts.</summary>
    public string? Tray { get; set; }

    /// <summary>When its tag was last printed. Null: no tag printed yet, so it shows under "Not printed yet".</summary>
    public DateTimeOffset? TagPrintedAt { get; set; }

    /// <summary>The supplier lot it was tagged from (<see cref="JewelleryLot"/>). Null: added on its own.</summary>
    public Guid? LotId { get; set; }

    /// <summary>What the piece cost the shop before GST: its share of the lot's cost, by weight.</summary>
    public decimal? Cost { get; set; }

    /// <summary>When its photo was last added (<see cref="JewelleryPiecePhoto"/>); null: no photo, the app draws the kind of piece.</summary>
    public DateTimeOffset? PhotoAt { get; set; }
}

/// <summary>A jewellery bill's own facts beside the ordinary bill: PAN, what was paid in money, and old metal taken.</summary>
public sealed class JewelleryBill : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid BillId { get; set; }

    /// <summary>PAN, or "FORM 60" when the buyer has none: needed from ₹2 lakh.</summary>
    public string? Pan { get; set; }

    /// <summary>Money the customer handed over (cash, UPI, card…), not counting old metal.</summary>
    public decimal MoneyPaid { get; set; }

    public PaymentMode Mode { get; set; }

    public Guid? CustomerId { get; set; }

    public decimal OldMetalValue { get; set; }

    /// <summary>The kharcha entry (stock bought) that records paying for the old metal, so the cash book nets out.</summary>
    public Guid? OldMetalExpenseId { get; set; }

    /// <summary>Paid from the customer's gold (or silver) deposit on their metal account, at the day's pure rate.</summary>
    public decimal DepositValue { get; set; }
}

/// <summary>One jewellery line of a bill as it was worked out: every number the printed bill shows.</summary>
public sealed class JewelleryBillLine : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid BillId { get; set; }

    public int LineNo { get; set; }

    public Guid? PieceId { get; set; }

    public int? TagNo { get; set; }

    public required string Name { get; set; }

    public required string Metal { get; set; }

    public int Purity { get; set; }

    public decimal Gross { get; set; }

    public decimal Stone { get; set; }

    public decimal Net { get; set; }

    public decimal RatePerGram { get; set; }

    public decimal MetalValue { get; set; }

    public decimal WastagePercent { get; set; }

    public decimal WastageValue { get; set; }

    /// <summary>Taken off this piece at the counter, in rupees before GST; <see cref="Taxable"/> is after it.</summary>
    public decimal Discount { get; set; }

    public required string MakingType { get; set; }

    public decimal MakingValue { get; set; }

    public decimal MakingAmount { get; set; }

    public decimal StoneValue { get; set; }

    public decimal HallmarkCharge { get; set; }

    public string? Huid { get; set; }

    public bool FixedPrice { get; set; }

    public decimal Taxable { get; set; }

    public decimal Gst { get; set; }
}

/// <summary>Old gold or silver taken from a customer: weighed, tested and valued at the day's buying rate.</summary>
public sealed class OldMetalPurchase : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid? BillId { get; set; }

    /// <summary>Old metal bought on its own (no sale): the purchase voucher it belongs to.</summary>
    public Guid? VoucherId { get; set; }

    public Guid? CustomerId { get; set; }

    public string? Description { get; set; }

    public required string Metal { get; set; }

    public decimal Gross { get; set; }

    /// <summary>The test reading in percent (87.5 for 21K).</summary>
    public decimal Reading { get; set; }

    /// <summary>Fine (pure) weight: gross × reading.</summary>
    public decimal Fine { get; set; }

    /// <summary>The pure-metal buying rate per gram used.</summary>
    public decimal RatePerGram { get; set; }

    public decimal DeductionPercent { get; set; }

    public decimal Value { get; set; }
}

/// <summary>The jewellery counter's owner settings: how much staff may take off making or wastage (null: no limit).</summary>
public sealed record JewellerySettingsDto(decimal? MaxOffPercent, bool ShowOnline = false, string? PriceCode = null, decimal BuybackGold = 0, decimal BuybackSilver = 0, decimal OutsideOld = 2);
public sealed record JewelleryDeductionsRequest(decimal BuybackGold, decimal BuybackSilver, decimal OutsideOld);
public sealed record JewelleryPriceCodeRequest(string? Word);
public sealed record TagsPrintedRequest(IReadOnlyList<Guid> Ids);
public sealed record JewelleryShowOnlineRequest(bool Show);

public sealed record MetalRateDto(string Metal, int Purity, decimal SellPerGram, decimal? BuyPerGram, DateTimeOffset SetAt, bool Derived);
public sealed record MetalRatesDto(IReadOnlyList<MetalRateDto> Current, IReadOnlyList<MetalRateDto> Today);
public sealed record MetalRateRequest(string Metal, int Purity, decimal SellPerGram, decimal? BuyPerGram);
public sealed record MetalRatesRequest(IReadOnlyList<MetalRateRequest> Rates);

public sealed record JewelleryPieceRequest(
    string Name, string? Category, string Metal, int Purity, decimal Gross, decimal? Stone, decimal? WastagePercent, string? MakingType,
    decimal? MakingValue, decimal? StoneValue, decimal? HallmarkCharge, string? Huid, decimal? FixedPrice, string? Tray = null, IReadOnlyList<StoneRequest>? Stones = null,
    // What the piece cost the shop before GST (owner only). Null on an edit: leave it as it is.
    decimal? Cost = null);

public sealed record JewelleryPieceDto(
    Guid Id, int TagNo, string Name, string? Category, string Metal, int Purity, decimal Gross, decimal Stone, decimal Net, decimal WastagePercent,
    string MakingType, decimal MakingValue, decimal StoneValue, decimal HallmarkCharge, string? Huid, decimal? FixedPrice, bool Sold, Guid? SoldBillId,
    DateTimeOffset CreatedAt, bool OnApproval = false, string? Tray = null, IReadOnlyList<StoneDto>? Stones = null, DateTimeOffset? TagPrintedAt = null,
    // The cost, shown to the owner only; a lot's tag keeps its share of the supplier's bill.
    decimal? Cost = null, bool FromLot = false, DateTimeOffset? PhotoAt = null);

public sealed record JewelleryLineRequest(
    Guid? PieceId, string? Name, string? Metal, int? Purity, decimal? Gross, decimal? Stone, decimal? WastagePercent, string? MakingType,
    decimal? MakingValue, decimal? StoneValue, decimal? HallmarkCharge, string? Huid, decimal? RatePerGram, decimal? FixedPrice,
    // Rupees off this piece, before GST.
    decimal? Discount = null);

/// <summary>Old metal: LessWeight is stones, lac and dirt taken off the gross; TestedBy is touchstone, xrf or fire.
/// BuybackTag takes back a piece this shop sold: its net weight and purity come from the tag.</summary>
public sealed record OldMetalRequest(string? Description, string Metal, decimal Gross, decimal Reading, decimal? DeductionPercent, decimal? RatePerGram,
    decimal? LessWeight = null, string? TestedBy = null, int? BuybackTag = null);

/// <summary>WithoutGst: a GST-registered shop's choice to make this bill without GST. A shop with no GSTIN (or on
/// composition) never collects GST, so the bill is always without it there.</summary>
public sealed record JewelleryQuoteRequest(Guid? CustomerId, IReadOnlyList<JewelleryLineRequest>? Lines, IReadOnlyList<OldMetalRequest>? OldMetal, Guid? SchemeMemberId = null, bool WithoutGst = false,
    // The day of a bill the owner dates back: priced at that day's rate. Null: today.
    DateOnly? BillDate = null,
    // The prices quoted already hold the 3%: it is taken from inside them, not added on top.
    bool GstIncluded = false);

public sealed record JewelleryBillRequest(
    Guid BillId, Guid? CustomerId, IReadOnlyList<JewelleryLineRequest>? Lines, IReadOnlyList<OldMetalRequest>? OldMetal,
    decimal MoneyPaid, PaymentMode? Mode, string? Pan, Guid? SchemeMemberId = null,
    // Paid more than one way (cash + UPI + card): the parts add up to MoneyPaid. None: all by Mode.
    IReadOnlyList<BillPaymentRequest>? Payments = null,
    // When the khata part is due: not before today, at most 400 days ahead.
    DateOnly? DueOn = null,
    // Made from an estimate: its pieces keep the estimate's locked rate.
    Guid? EstimateId = null,
    bool WithoutGst = false,
    // A wholesale customer pays part of the bill from fine metal they deposited on their metal account.
    Guid? DepositPartyId = null, decimal? DepositFine = null, string? DepositMetal = null,
    // A bill the owner dates back, within this month: that day's rate, cash limit and old-metal entry. Null: now.
    DateTimeOffset? OccurredAt = null,
    // As on the quote: the 3% is inside the prices.
    bool GstIncluded = false,
    // The state the goods go to, as the counter shows it: another state is IGST. Null: the buyer's GSTIN state, else the shop's.
    string? PlaceOfSupply = null);

/// <summary>The moment a back-dated bill belongs to, for everything worked out "today".</summary>
internal sealed class BillClock(DateTimeOffset at) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => at.ToUniversalTime();
}

public sealed record JewelleryLineDto(
    int LineNo, Guid? PieceId, int? TagNo, string Name, string Metal, int Purity, decimal Gross, decimal Stone, decimal Net, decimal RatePerGram,
    decimal MetalValue, decimal WastagePercent, decimal WastageValue, string MakingType, decimal MakingValue, decimal MakingAmount, decimal StoneValue,
    decimal HallmarkCharge, string? Huid, bool FixedPrice, decimal Taxable, decimal Gst, bool Returned = false, decimal Discount = 0);

public sealed record OldMetalDto(string? Description, string Metal, decimal Gross, decimal Reading, decimal Fine, decimal RatePerGram, decimal DeductionPercent, decimal Deduction, decimal Value,
    decimal LessWeight = 0, string? TestedBy = null, int? BuybackTag = null);

/// <summary>
/// A bill worked out. <see cref="Total"/> is rounded to the rupee; <see cref="ToPay"/> is what is left after old
/// metal (negative: the shop pays the customer). <see cref="PanNeeded"/> from ₹2 lakh; <see cref="CashLimit"/> is the
/// most cash the shop may take from this customer today (₹2 lakh less what they paid in cash today, less a rupee).
/// </summary>
public sealed record JewelleryQuoteDto(
    IReadOnlyList<JewelleryLineDto> Lines, decimal Taxable, decimal Gst, decimal RoundOff, decimal Total, IReadOnlyList<OldMetalDto> OldMetal,
    decimal OldMetalValue, decimal ToPay, bool PanNeeded, decimal CashLimit, IReadOnlyList<string> Problems, decimal SchemeDiscount = 0, decimal KhataAdvance = 0,
    // Gst: GST added to this bill. Registered: the shop has a GSTIN and is not on composition, so it may choose.
    bool GstCharged = true, bool GstRegistered = true, bool GstIncluded = false);

public sealed record JewelleryBillDto(Guid BillId, string? Pan, decimal MoneyPaid, PaymentMode Mode, decimal OldMetalValue, IReadOnlyList<JewelleryLineDto> Lines, IReadOnlyList<OldMetalDto> OldMetal, decimal DepositValue = 0);

/// <summary>The arithmetic, kept apart so it can be checked against worked bills.</summary>
public static class JewelleryMath
{
    public const decimal GstPercent = 3m;

    /// <summary>₹2 lakh: PAN (or Form 60) needed for a sale this big, and cash of this much from one person in a day is not allowed (s.269ST).</summary>
    public const decimal PanFrom = 200_000m;

    public const decimal CashLimit = 200_000m;

    public static readonly int[] GoldPurities = [999, 995, 916, 750, 585];

    /// <summary>The shop's cash and PAN limits (defaults: the law's ₹2 lakh, ₹2 lakh and ₹10,000).</summary>
    public sealed record CashRules(decimal CashReceiptLimit, decimal PanFrom, decimal CashPayoutLimit);

    public static async Task<CashRules> RulesAsync(AppDbContext db, CancellationToken ct) =>
        await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => new CashRules(s.CashReceiptLimit, s.PanFrom, s.CashPayoutLimit)).FirstOrDefaultAsync(ct)
        ?? new CashRules(CashLimit, PanFrom, 10_000m);

    /// <summary>Cash this customer has paid the jewellery counter today: bills, and girvi repayments.</summary>
    public static async Task<decimal> CashTodayAsync(AppDbContext db, Guid customerId, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var (dayStart, dayEnd) = IndiaTime.Day(today);
        // By the bill's own date, so a bill dated back counts on its day. A bill paid partly in cash counts only its cash part (split parts live on the bill).
        var paidToday = await (from jb in db.JewelleryBills
                               join b in db.Bills on jb.BillId equals b.Id
                               where jb.CustomerId == customerId && b.OccurredAt >= dayStart && b.OccurredAt < dayEnd && b.CancelledAt == null
                               select new { jb.Mode, jb.MoneyPaid, b.Payments, Goods = jb.OldMetalValue + jb.DepositValue }).ToListAsync(ct);
        var bills = paidToday.Sum(x => JewelleryMoney.CashOn(x.Mode, x.MoneyPaid, x.Payments, x.Goods));
        var girvi = await (from p in db.GirviPayments
                           join l in db.GirviLoans on p.LoanId equals l.Id
                           where l.CustomerId == customerId && p.Mode == PaymentMode.Cash && p.PaidOn == today && p.Amount > 0
                           select (decimal?)p.Amount).SumAsync(ct) ?? 0;
        return bills + girvi;
    }

    /// <summary>The silver grades of IS 2112:2025 (BIS); a hallmarked silver piece carries a HUID like gold.</summary>
    public static readonly int[] SilverPurities = [999, 990, 970, 958, 925, 900, 800];

    public static readonly string[] MakingTypes = ["per_gram", "per_gram_gross", "percent", "per_piece"];

    public static bool ValidPurity(string metal, int purity) => metal switch
    {
        "gold" => GoldPurities.Contains(purity),
        "silver" => SilverPurities.Contains(purity),
        _ => false,
    };

    public static string Karat(string metal, int purity) => metal == "gold"
        ? purity switch { 999 => "24K", 995 => "24K", 916 => "22K", 750 => "18K", 585 => "14K", _ => $"{purity}" }
        : $"{purity}";

    /// <summary>A purity's rate from the pure (999) rate when the shop has not set it: 22K = 24K × 0.916.</summary>
    public static decimal Derive(decimal pureRate, int purity) => decimal.Round(pureRate * purity / 1000m, 2);

    public static decimal Grams(decimal value) => decimal.Round(value, 3);

    /// <summary>One line's numbers. A fixed-price piece is just its price (and hallmark).</summary>
    public static JewelleryLineDto Line(
        int lineNo, Guid? pieceId, int? tagNo, string name, string metal, int purity, decimal gross, decimal stone, decimal ratePerGram,
        decimal wastagePercent, string makingType, decimal makingValue, decimal stoneValue, decimal hallmark, string? huid, decimal? fixedPrice, decimal discount = 0)
    {
        var net = Grams(gross - stone);
        decimal metalValue = 0, wastageValue = 0, making = 0;
        if (fixedPrice is null)
        {
            metalValue = decimal.Round(net * ratePerGram, 2);
            var wastageGrams = Grams(net * wastagePercent / 100m);
            wastageValue = decimal.Round(wastageGrams * ratePerGram, 2);
            making = makingType switch
            {
                "per_gram" => decimal.Round(net * makingValue, 2),
                // Some shops charge making on the whole piece's weight, stones and all.
                "per_gram_gross" => decimal.Round(Grams(gross) * makingValue, 2),
                "percent" => decimal.Round(metalValue * makingValue / 100m, 2),
                _ => decimal.Round(makingValue, 2),
            };
        }

        var taxable = fixedPrice is { } price ? decimal.Round(price + hallmark, 2) : metalValue + wastageValue + making + stoneValue + hallmark;
        taxable -= discount;
        var gst = decimal.Round(taxable * GstPercent / 100m, 2);
        return new JewelleryLineDto(lineNo, pieceId, tagNo, name, metal, purity, Grams(gross), Grams(stone), net, ratePerGram, metalValue, wastagePercent,
            wastageValue, makingType, makingValue, making, stoneValue, hallmark, huid, fixedPrice is not null, taxable, gst, Discount: discount);
    }

    /// <summary>Old metal: fine weight × the pure buying rate, less the shop's deduction (melting loss, testing).</summary>
    public static OldMetalDto Old(string? description, string metal, decimal gross, decimal reading, decimal ratePerGram, decimal deductionPercent,
        decimal lessWeight = 0, string? testedBy = null, int? buybackTag = null)
    {
        var fine = Grams((gross - lessWeight) * reading / 100m);
        var value = decimal.Round(fine * ratePerGram, 2);
        var deduction = decimal.Round(value * deductionPercent / 100m, 2);
        return new OldMetalDto(description, metal, Grams(gross), reading, fine, ratePerGram, deductionPercent, deduction, value - deduction, Grams(lessWeight), testedBy, buybackTag);
    }

    /// <summary>The old metal's description as stored: the less weight and test method go with it, for the melting register.</summary>
    public static string? OldNote(OldMetalDto o)
    {
        var extra = new List<string>();
        if (o.LessWeight > 0) extra.Add($"less {o.LessWeight:0.000} g");
        if (o.TestedBy is { } by) extra.Add(by == "xrf" ? "XRF" : by == "fire" ? "fire assay" : "touchstone");
        var text = extra.Count == 0 ? o.Description : $"{o.Description ?? "Old metal"} ({string.Join(", ", extra)})";
        return text is { Length: > 120 } ? text[..120] : text;
    }

    /// <summary>The bill's sums: total rounded to the nearest rupee.</summary>
    public static (decimal Taxable, decimal Gst, decimal RoundOff, decimal Total) Sum(IEnumerable<JewelleryLineDto> lines)
    {
        var list = lines.ToList();
        var taxable = list.Sum(l => l.Taxable);
        var gst = list.Sum(l => l.Gst);
        var exact = taxable + gst;
        var total = decimal.Round(exact, 0, MidpointRounding.AwayFromZero);
        return (taxable, gst, total - exact, total);
    }
}

public static class JewelleryEndpoints
{
    private static readonly Regex HuidPattern = new("^[A-Z0-9]{6}$", RegexOptions.Compiled);
    internal static readonly Regex PanPattern =new("^([A-Z]{5}[0-9]{4}[A-Z]|FORM 60)$", RegexOptions.Compiled);

    public static IEndpointRouteBuilder MapJewellery(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/jewellery").WithTags("Jewellery").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/rates", RatesAsync);
        group.MapPost("/rates", SetRatesAsync);
        group.MapGet("/pieces", PiecesAsync);
        group.MapPost("/pieces", AddPieceAsync);
        group.MapPut("/pieces/{id:guid}", EditPieceAsync);
        group.MapDelete("/pieces/{id:guid}", RemovePieceAsync);
        group.MapPost("/quote", QuoteAsync);
        group.MapPost("/bills", BillAsync);
        group.MapGet("/bills/{billId:guid}", BillDetailAsync);
        OldMetalVoucherEndpoints.Map(group);
        JewelleryEstimateEndpoints.Map(group);
        JewelleryReturnEndpoints.Map(group);
        JewelleryLotEndpoints.Map(group);
        group.MapGet("/settings", async (AppDbContext db, CancellationToken ct) =>
            TypedResults.Ok(await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => new JewellerySettingsDto(s.JewelleryMaxOffPercent, s.JewelleryShowOnline, s.JewelleryPriceCode, s.JewelleryBuybackGold, s.JewelleryBuybackSilver, s.JewelleryOutsideOldDeduction)).SingleAsync(ct)));
        group.MapPut("/settings/show-online", async (JewelleryShowOnlineRequest r, AppDbContext db, CancellationToken ct) =>
        {
            var shop = await db.Shops.SingleAsync(s => s.Id == db.ShopIdNow, ct);
            shop.JewelleryShowOnline = r.Show;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(Settings(shop));
        }).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPut("/settings", SetSettingsAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPut("/settings/price-code", SetPriceCodeAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPut("/settings/deductions", SetDeductionsAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/pieces/tags-printed", TagsPrintedAsync);
        return app;
    }

    private static async Task<IResult> SetSettingsAsync(JewellerySettingsDto request, AppDbContext db, CancellationToken ct)
    {
        if (request.MaxOffPercent is < 0 or > 100) return Invalid("MaxOffPercent", "Enter 0 to 100, or leave it empty for no limit.");
        var shop = await db.Shops.SingleAsync(s => s.Id == db.ShopIdNow, ct);
        shop.JewelleryMaxOffPercent = request.MaxOffPercent is { } p ? decimal.Round(p, 2) : null;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(Settings(shop));
    }

    /// <summary>
    /// The secret price code: ten different letters standing for 1, 2 … 9, 0 (JEWLORSTAX: J = 1 … X = 0). Fixed-price
    /// tags then print the code, not the price, so only the shop can read it. Empty clears it.
    /// </summary>
    private static async Task<IResult> SetPriceCodeAsync(JewelleryPriceCodeRequest request, AppDbContext db, CancellationToken ct)
    {
        var word = string.IsNullOrWhiteSpace(request.Word) ? null : request.Word.Trim().ToUpperInvariant();
        if (word is not null && (word.Length != 10 || !word.All(char.IsAsciiLetterUpper) || word.Distinct().Count() != 10))
            return Invalid("Word", "Use 10 different letters, one for each of 1 to 9 and 0 (for example JEWLORSTAX).");
        var shop = await db.Shops.SingleAsync(s => s.Id == db.ShopIdNow, ct);
        shop.JewelleryPriceCode = word;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(Settings(shop));
    }

    private static JewellerySettingsDto Settings(Shops.Shop shop) =>
        new(shop.JewelleryMaxOffPercent, shop.JewelleryShowOnline, shop.JewelleryPriceCode, shop.JewelleryBuybackGold, shop.JewelleryBuybackSilver, shop.JewelleryOutsideOldDeduction);

    /// <summary>The shop's usual old-metal deductions: its own gold and silver bought back, and old gold from outside (0–30%).</summary>
    private static async Task<IResult> SetDeductionsAsync(JewelleryDeductionsRequest request, AppDbContext db, CancellationToken ct)
    {
        if (new[] { request.BuybackGold, request.BuybackSilver, request.OutsideOld }.Any(p => p is < 0 or > 30 || decimal.Round(p, 2) != p))
            return Invalid("BuybackGold", "Enter each deduction from 0 to 30%.");
        var shop = await db.Shops.SingleAsync(s => s.Id == db.ShopIdNow, ct);
        (shop.JewelleryBuybackGold, shop.JewelleryBuybackSilver, shop.JewelleryOutsideOldDeduction) = (request.BuybackGold, request.BuybackSilver, request.OutsideOld);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(Settings(shop));
    }

    /// <summary>Marks pieces' tags as printed, so "Not printed yet" lists only what still needs a tag.</summary>
    private static async Task<IResult> TagsPrintedAsync(TagsPrintedRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (request.Ids is not { Count: > 0 and <= 500 }) return Invalid("Ids", "Pick 1 to 500 pieces.");
        var now = clock.GetUtcNow();
        var pieces = await db.JewelleryPieces.Where(p => request.Ids.Contains(p.Id)).ToListAsync(ct);
        foreach (var piece in pieces) piece.TagPrintedAt = now;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { marked = pieces.Count });
    }

    private static IResult Invalid(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    // ---------- rates ----------

    /// <summary>The latest rate for every metal and purity (purities not set come from the pure rate), and today's changes.</summary>
    internal static async Task<MetalRatesDto> CurrentRatesAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        // As of the clock's day: a back-dated bill is priced at the rate of its own day (the oldest known, if none was set by then).
        var dayEnd = IndiaTime.Day(IndiaTime.Today(clock)).End;
        var all = await db.MetalRates.AsNoTracking().Where(r => r.CreatedAt < dayEnd).OrderByDescending(r => r.CreatedAt).Take(500).ToListAsync(ct);
        if (all.Count == 0) all = await db.MetalRates.AsNoTracking().OrderBy(r => r.CreatedAt).Take(1).ToListAsync(ct);
        var latest = all.GroupBy(r => (r.Metal, r.Purity)).ToDictionary(g => g.Key, g => g.First());
        var current = new List<MetalRateDto>();
        foreach (var (metal, purities) in new[] { ("gold", JewelleryMath.GoldPurities), ("silver", JewelleryMath.SilverPurities) })
        {
            latest.TryGetValue((metal, 999), out var pure);
            foreach (var purity in purities)
            {
                if (latest.TryGetValue((metal, purity), out var set))
                {
                    current.Add(new MetalRateDto(metal, purity, set.SellPerGram, set.BuyPerGram, set.CreatedAt, false));
                }
                else if (pure is not null)
                {
                    current.Add(new MetalRateDto(metal, purity, JewelleryMath.Derive(pure.SellPerGram, purity),
                        pure.BuyPerGram is { } buy ? JewelleryMath.Derive(buy, purity) : null, pure.CreatedAt, true));
                }
            }
        }

        var dayStart = IndiaTime.Day(IndiaTime.Today(clock)).Start;
        var today = all.Where(r => r.CreatedAt >= dayStart).Select(r => new MetalRateDto(r.Metal, r.Purity, r.SellPerGram, r.BuyPerGram, r.CreatedAt, false)).ToList();
        return new MetalRatesDto(current, today);
    }

    private static async Task<IResult> RatesAsync(AppDbContext db, TimeProvider clock, CancellationToken ct) =>
        TypedResults.Ok(await CurrentRatesAsync(db, clock, ct));

    private static async Task<IResult> SetRatesAsync(MetalRatesRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (!LedgerEndpoints.IsOwner(user))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Only the owner sets the day's rates.");
        }

        if (request.Rates is not { Count: > 0 and <= 20 })
        {
            return Invalid("Rates", "Enter at least one rate.");
        }

        foreach (var r in request.Rates)
        {
            if (!JewelleryMath.ValidPurity(r.Metal, r.Purity))
            {
                return Invalid("Rates", $"{r.Metal} {r.Purity} is not a purity the app knows.");
            }

            if (r.SellPerGram <= 0 || r.SellPerGram > 1_000_000 || r.BuyPerGram is <= 0 or > 1_000_000)
            {
                return Invalid("Rates", "Enter rates per gram above zero.");
            }

            if (r.BuyPerGram > r.SellPerGram)
            {
                return Invalid("Rates", "The buying rate is above the selling rate. Check both.");
            }

            db.MetalRates.Add(new MetalRate
            {
                Metal = r.Metal, Purity = r.Purity, SellPerGram = decimal.Round(r.SellPerGram, 2),
                BuyPerGram = r.BuyPerGram is { } buy ? decimal.Round(buy, 2) : null, SetByUserId = user.UserId()!.Value,
            });
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await CurrentRatesAsync(db, clock, ct));
    }

    // ---------- pieces ----------

    private static JewelleryPieceDto ToDto(JewelleryPiece p) => new(
        p.Id, p.TagNo, p.Name, p.Category, p.Metal, p.Purity, p.Gross, p.Stone, JewelleryMath.Grams(p.Gross - p.Stone), p.WastagePercent, p.MakingType,
        p.MakingValue, p.StoneValue, p.HallmarkCharge, p.Huid, p.FixedPrice, p.SoldBillId is not null, p.SoldBillId, p.CreatedAt, Tray: p.Tray, TagPrintedAt: p.TagPrintedAt, Cost: p.Cost, FromLot: p.LotId is not null, PhotoAt: p.PhotoAt);

    /// <summary>Cost is the owner's to see: staff get the piece without it.</summary>
    private static JewelleryPieceDto ForUser(JewelleryPieceDto d, ClaimsPrincipal user) => LedgerEndpoints.IsOwner(user) ? d : d with { Cost = null };

    private static string? CheckCost(decimal? cost) => cost is < 0 or > 100_000_000 ? "Cost is zero or more." : null;

    private static async Task<IResult> PiecesAsync(string? status, string? q, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var query = db.JewelleryPieces.AsNoTracking();
        query = status switch
        {
            "sold" => query.Where(p => p.SoldBillId != null),
            "all" => query,
            _ => query.Where(p => p.SoldBillId == null),
        };
        var text = q?.Trim();
        if (!string.IsNullOrEmpty(text))
        {
            // A tag number (typed, or read from the tag's QR: "GKJ:12"), else part of the name or HUID.
            var tagText = text.StartsWith("GKJ:", StringComparison.OrdinalIgnoreCase) ? text[4..] : text.TrimStart('J', 'j', '-');
            if (int.TryParse(tagText, out var tag))
            {
                query = query.Where(p => p.TagNo == tag);
            }
            else
            {
                // Every word typed, in any order: "ring gents" finds "Gents ring".
                foreach (var word in text.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries).Take(6))
                {
                    var like = $"%{word}%";
                    query = query.Where(p => EF.Functions.Like(p.Name.ToLower(), like) || (p.Huid != null && EF.Functions.Like(p.Huid.ToLower(), like)) || (p.Category != null && EF.Functions.Like(p.Category.ToLower(), like)));
                }
            }
        }

        var list = await query.OrderByDescending(p => p.TagNo).Take(500).ToListAsync(ct);
        var ids = list.Select(p => p.Id).ToList();
        var out_ = (await db.ApprovalItems.AsNoTracking().Where(i => ids.Contains(i.PieceId) && i.ReturnedAt == null && i.SoldBillId == null).Select(i => i.PieceId).ToListAsync(ct)).ToHashSet();
        var stones = (await db.PieceStones.AsNoTracking().Where(s => ids.Contains(s.PieceId)).OrderBy(s => s.CreatedAt).ToListAsync(ct)).ToLookup(s => s.PieceId);
        return TypedResults.Ok(list.Select(p => ForUser(ToDto(p) with { OnApproval = out_.Contains(p.Id), Stones = stones[p.Id].Select(JewelleryWorkshopEndpoints.ToDto).ToList() }, user)));
    }

    internal static string? CheckPiece(JewelleryPieceRequest r)
    {
        if (string.IsNullOrWhiteSpace(r.Name) || r.Name.Trim().Length > 80) return "Name the piece (up to 80 letters).";
        if (!JewelleryMath.ValidPurity(r.Metal, r.Purity)) return "Choose gold or silver and its purity.";
        if (r.Gross <= 0 || r.Gross > 10_000) return "Enter the gross weight in grams.";
        if (r.Stone is < 0 || (r.Stone ?? 0) >= r.Gross) return "Stone weight must be less than the gross weight.";
        if (r.WastagePercent is < 0 or > 50) return "Wastage is a percentage from 0 to 50.";
        if (r.MakingType is not null && !JewelleryMath.MakingTypes.Contains(r.MakingType)) return "Making is per gram (net or gross), a percent, or per piece.";
        if (r.MakingValue is < 0 or > 10_000_000 || r.StoneValue is < 0 or > 100_000_000 || r.HallmarkCharge is < 0 or > 10_000 || r.FixedPrice is <= 0 or > 100_000_000) return "Enter amounts of zero or more.";
        if (!string.IsNullOrWhiteSpace(r.Huid) && !HuidPattern.IsMatch(r.Huid.Trim().ToUpperInvariant())) return "HUID is 6 letters and numbers.";
        if (r.Tray is { Length: > 30 }) return "Tray name is up to 30 letters.";
        return JewelleryWorkshopEndpoints.CheckStones(r.Stones);
    }

    internal static void Apply(JewelleryPiece p, JewelleryPieceRequest r)
    {
        p.Name = r.Name.Trim();
        p.Category = string.IsNullOrWhiteSpace(r.Category) ? null : r.Category.Trim();
        p.Metal = r.Metal;
        p.Purity = r.Purity;
        p.Gross = JewelleryMath.Grams(r.Gross);
        p.Stone = JewelleryMath.Grams(r.Stone ?? 0);
        p.WastagePercent = decimal.Round(r.WastagePercent ?? 0, 2);
        p.MakingType = r.MakingType ?? "per_gram";
        p.MakingValue = decimal.Round(r.MakingValue ?? 0, 2);
        p.StoneValue = decimal.Round(r.StoneValue ?? 0, 2);
        p.HallmarkCharge = decimal.Round(r.HallmarkCharge ?? 0, 2);
        p.Huid = string.IsNullOrWhiteSpace(r.Huid) ? null : r.Huid.Trim().ToUpperInvariant();
        p.FixedPrice = r.FixedPrice is { } f ? decimal.Round(f, 2) : null;
        p.Tray = string.IsNullOrWhiteSpace(r.Tray) ? null : r.Tray.Trim();
    }

    private static async Task<IResult> AddPieceAsync(JewelleryPieceRequest request, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        if ((CheckPiece(request) ?? CheckCost(request.Cost)) is { } problem) return Invalid("Piece", problem);
        if (!string.IsNullOrWhiteSpace(request.Huid))
        {
            var huid = request.Huid.Trim().ToUpperInvariant();
            if (await db.JewelleryPieces.AnyAsync(p => p.Huid == huid, ct)) return Invalid("Huid", $"HUID {huid} is already on another piece.");
        }

        var next = (await db.JewelleryPieces.MaxAsync(p => (int?)p.TagNo, ct) ?? 0) + 1;
        var piece = new JewelleryPiece { Name = "", Metal = request.Metal, MakingType = "per_gram", TagNo = next };
        Apply(piece, request);
        if (LedgerEndpoints.IsOwner(user) && request.Cost is { } cost) piece.Cost = decimal.Round(cost, 2);
        db.JewelleryPieces.Add(piece);
        await JewelleryWorkshopEndpoints.SetStonesAsync(db, piece, request.Stones, ct);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ForUser(await WithStonesAsync(db, piece, ct), user));
    }

    private static async Task<IResult> EditPieceAsync(Guid id, JewelleryPieceRequest request, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        if (await db.JewelleryPieces.SingleOrDefaultAsync(p => p.Id == id, ct) is not { } piece) return TypedResults.NotFound();
        if (piece.SoldBillId is not null) return Invalid("Piece", "This piece is sold: its bill keeps what it was sold as.");
        if ((CheckPiece(request) ?? CheckCost(request.Cost)) is { } problem) return Invalid("Piece", problem);
        // A tag cut from a supplier lot keeps the lot's metal and purity, and its weight: the lot's tags add up to its bill.
        if (piece.LotId is not null && (request.Metal != piece.Metal || request.Purity != piece.Purity || JewelleryMath.Grams(request.Gross) != piece.Gross))
            return Invalid("Piece", "This tag came from a supplier lot: its weight, metal and purity stay as on the supplier's bill.");
        var huid = request.Huid?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(huid) && await db.JewelleryPieces.AnyAsync(p => p.Huid == huid && p.Id != id, ct)) return Invalid("Huid", $"HUID {huid} is already on another piece.");
        Apply(piece, request);
        // The owner sets the cost of a piece added by hand; a lot's tag keeps its share of the supplier's bill.
        if (LedgerEndpoints.IsOwner(user) && piece.LotId is null && request.Cost is { } cost) piece.Cost = decimal.Round(cost, 2);
        await JewelleryWorkshopEndpoints.SetStonesAsync(db, piece, request.Stones, ct);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ForUser(await WithStonesAsync(db, piece, ct), user));
    }

    private static async Task<JewelleryPieceDto> WithStonesAsync(AppDbContext db, JewelleryPiece piece, CancellationToken ct) =>
        ToDto(piece) with { Stones = (await db.PieceStones.AsNoTracking().Where(s => s.PieceId == piece.Id).OrderBy(s => s.CreatedAt).ToListAsync(ct)).Select(JewelleryWorkshopEndpoints.ToDto).ToList() };

    private static async Task<IResult> RemovePieceAsync(Guid id, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        if (!LedgerEndpoints.IsOwner(user)) return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Only the owner removes a piece.");
        if (await db.JewelleryPieces.SingleOrDefaultAsync(p => p.Id == id, ct) is not { } piece) return TypedResults.NotFound();
        if (piece.SoldBillId is not null) return Invalid("Piece", "A sold piece stays with its bill.");
        if (piece.LotId is not null) return Invalid("Piece", "This tag came from a supplier lot and stays with it: its cost is on the supplier's bill.");
        db.JewelleryPieces.Remove(piece);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    // ---------- quote and bill ----------

    internal sealed record Worked(JewelleryQuoteDto Quote, List<JewelleryPiece> Pieces);

    /// <summary>Works out a bill from tags (or typed lines) and today's rates. Problems are listed, not thrown.</summary>
    /// <summary>Old gold or silver valued: fine weight (gross × test reading) at the pure buying rate, less the deduction.</summary>
    internal static (List<OldMetalDto>? Olds, string? Problem) ValueOld(IReadOnlyList<OldMetalRequest>? oldMetal, IReadOnlyDictionary<(string, int), MetalRateDto> rates)
    {
        var olds = new List<OldMetalDto>();
        foreach (var o in oldMetal ?? [])
        {
            if (o.Metal is not ("gold" or "silver") || o.Gross is <= 0 or > 10_000 || o.Reading is <= 0 or > 100 || o.DeductionPercent is < 0 or > 30)
            {
                return (null, "Old metal needs gold or silver, its weight, the test reading (1–100%) and a deduction of 0–30%.");
            }

            var less = o.LessWeight ?? 0;
            if (less < 0 || less >= o.Gross) return (null, "Less weight (stones, lac, dirt) must be at least 0 and less than the gross weight.");
            if (o.TestedBy is not (null or "touchstone" or "xrf" or "fire")) return (null, "Tested by must be touchstone, XRF or fire assay.");

            var pure = rates.TryGetValue((o.Metal, 999), out var pr) ? pr.BuyPerGram ?? pr.SellPerGram : 0;
            var rate = o.RatePerGram ?? pure;
            if (rate <= 0) return (null, $"Set today's pure {o.Metal} buying rate first.");
            // A typed rate far from today's is almost always a typo (₹8 for ₹8,000): refuse it rather than price the metal wrong.
            if (o.RatePerGram is not null && pure > 0 && (rate < pure * 0.5m || rate > pure * 1.2m))
                return (null, $"The old {o.Metal} rate ₹{Money.Inr(rate)}/g is far from today's pure buying rate ₹{Money.Inr(pure)}/g. Check it.");
            olds.Add(JewelleryMath.Old(string.IsNullOrWhiteSpace(o.Description) ? null : o.Description.Trim(), o.Metal, o.Gross, o.Reading, decimal.Round(rate, 2), o.DeductionPercent ?? 0,
                less, o.TestedBy, o.BuybackTag));
        }

        return (olds, null);
    }

    internal static async Task<(Worked? Worked, string? Problem)> WorkAsync(
        Guid? customerId, IReadOnlyList<JewelleryLineRequest>? lines, IReadOnlyList<OldMetalRequest>? oldMetal, AppDbContext db, TimeProvider clock, CancellationToken ct, Guid? schemeMemberId = null, bool withoutGst = false, bool gstIncluded = false)
    {
        if (lines is not { Count: > 0 and <= 50 }) return (null, "Add between 1 and 50 pieces.");
        if (oldMetal is { Count: > 20 }) return (null, "Up to 20 old pieces on one bill.");
        var rates = (await CurrentRatesAsync(db, clock, ct)).Current.ToDictionary(r => (r.Metal, r.Purity));
        var pieceIds = lines.Where(l => l.PieceId is not null).Select(l => l.PieceId!.Value).Distinct().ToList();
        var pieces = await db.JewelleryPieces.Where(p => pieceIds.Contains(p.Id)).ToListAsync(ct);
        var labGrown = (await db.PieceStones.AsNoTracking().Where(s => pieceIds.Contains(s.PieceId) && s.LabGrown).Select(s => s.PieceId).Distinct().ToListAsync(ct)).ToHashSet();
        var problems = new List<string>();
        // Advance rate booking: an open order of this customer that fixed the rate (Akshaya Tritiya, wedding bookings).
        // The customer pays the lower of the booked rate and today's, the price protection shops promise.
        var booked = customerId is { } bookedFor
            ? await db.JewelleryOrders.AsNoTracking().Where(o => o.CustomerId == bookedFor && o.Kind == "order" && o.FixedRate != null && (o.Status == "booked" || o.Status == "ready"))
                .OrderBy(o => o.CreatedAt).Select(o => new { o.Number, o.Metal, o.Purity, Rate = o.FixedRate!.Value }).ToListAsync(ct)
            : [];
        var worked = new List<JewelleryLineDto>();
        var n = 0;
        foreach (var l in lines)
        {
            n++;
            string name, metal, makingType;
            int purity;
            decimal gross, stone, wastage, making, stoneValue, hallmark;
            decimal? fixedPrice;
            string? huid;
            int? tag = null;
            if (l.PieceId is { } pid)
            {
                if (pieces.FirstOrDefault(p => p.Id == pid) is not { } p) return (null, "A piece on this bill is no longer in stock.");
                if (p.SoldBillId is not null) return (null, $"Tag J-{p.TagNo} is already sold.");
                (name, metal, purity, gross, stone, tag, huid) = (p.Name, p.Metal, p.Purity, p.Gross, p.Stone, p.TagNo, p.Huid);
                if (labGrown.Contains(p.Id)) name += " (lab-grown stones)";
                wastage = l.WastagePercent ?? p.WastagePercent;
                makingType = l.MakingType ?? p.MakingType;
                making = l.MakingValue ?? p.MakingValue;
                stoneValue = l.StoneValue ?? p.StoneValue;
                hallmark = l.HallmarkCharge ?? p.HallmarkCharge;
                fixedPrice = l.FixedPrice ?? p.FixedPrice;
            }
            else
            {
                if (string.IsNullOrWhiteSpace(l.Name) || l.Metal is null || l.Purity is null || l.Gross is not > 0) return (null, "Each typed line needs a name, metal, purity and gross weight.");
                (name, metal, purity, gross, stone) = (l.Name.Trim(), l.Metal, l.Purity.Value, l.Gross.Value, l.Stone ?? 0);
                (wastage, makingType, making, stoneValue, hallmark, fixedPrice) = (l.WastagePercent ?? 0, l.MakingType ?? "per_gram", l.MakingValue ?? 0, l.StoneValue ?? 0, l.HallmarkCharge ?? 0, l.FixedPrice);
                huid = string.IsNullOrWhiteSpace(l.Huid) ? null : l.Huid.Trim().ToUpperInvariant();
                // The same check as a tagged piece: the bill prints the HUID and its QR for BIS CARE, so a wrong one must not get there.
                if (huid is not null && !HuidPattern.IsMatch(huid)) return (null, $"{name}: HUID is 6 letters and numbers.");
                if (!JewelleryMath.ValidPurity(metal, purity)) return (null, $"{name}: choose gold or silver and its purity.");
                if (stone < 0 || stone >= gross) return (null, $"{name}: stone weight must be less than gross.");
            }

            if (!JewelleryMath.MakingTypes.Contains(makingType)) return (null, $"{name}: making is per gram (net or gross), a percent, or per piece.");
            if (wastage is < 0 or > 50 || making < 0 || stoneValue < 0 || hallmark < 0) return (null, $"{name}: amounts must be zero or more.");
            var rate = l.RatePerGram ?? (rates.TryGetValue((metal, purity), out var r) ? r.SellPerGram : 0);
            if (l.RatePerGram is null && fixedPrice is null && booked.FirstOrDefault(b => (b.Metal ?? "gold") == metal && (b.Purity ?? purity) == purity) is { } b)
            {
                if (rate <= 0 || b.Rate < rate)
                {
                    rate = b.Rate;
                    problems.Add($"{name}: booked rate {Money.Inr(b.Rate, 2)}/g from order {b.Number} applied (today's rate is higher).");
                }
                else problems.Add($"{name}: today's rate is lower than the rate booked on order {b.Number}, so today's rate applies.");
            }

            if (fixedPrice is null && rate <= 0) return (null, $"Set today's {metal} rate first ({JewelleryMath.Karat(metal, purity)}).");
            if (huid is null && metal == "gold" && fixedPrice is null && gross >= 2) problems.Add($"{name}: no HUID. Gold jewellery must carry a BIS hallmark with HUID (pieces under 2 g and kundan/polki are exempt).");
            var discount = decimal.Round(l.Discount ?? 0, 2);
            if (discount < 0) return (null, $"{name}: the discount must be zero or more.");
            var line = JewelleryMath.Line(n, l.PieceId, tag, name, metal, purity, gross, stone, decimal.Round(rate, 2), wastage, makingType, making, stoneValue, hallmark, huid, fixedPrice, discount);
            if (discount > 0 && line.Taxable <= 0) return (null, $"{name}: the discount must be less than its price, ₹{Money.Inr(line.Taxable + discount, 2)}.");
            worked.Add(line);
        }

        // Buyback of the shop's own piece: weight and purity come from its tag, so the counter can't mistype them.
        var buyTags = (oldMetal ?? []).Where(o => o.BuybackTag is not null).Select(o => o.BuybackTag!.Value).ToList();
        if (buyTags.Count != buyTags.Distinct().Count()) return (null, "The same tag is bought back twice.");
        if (buyTags.Count > 0)
        {
            var sold = await db.JewelleryPieces.AsNoTracking().Where(p => buyTags.Contains(p.TagNo)).ToListAsync(ct);
            // No deduction typed: the shop's usual one for its own gold or silver.
            var usual = await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => new { s.JewelleryBuybackGold, s.JewelleryBuybackSilver }).SingleAsync(ct);
            var resolved = new List<OldMetalRequest>();
            foreach (var o in oldMetal!)
            {
                if (o.BuybackTag is not { } bt) { resolved.Add(o); continue; }
                var p = sold.FirstOrDefault(x => x.TagNo == bt);
                if (p is null) return (null, $"J-{bt} is not a piece of this shop.");
                if (p.SoldBillId is null) return (null, $"J-{bt} is still in stock: only a piece the shop sold can be bought back.");
                if (pieceIds.Contains(p.Id)) return (null, $"J-{bt} is being sold on this bill.");
                resolved.Add(o with { Description = $"Buyback J-{bt} {p.Name}", Metal = p.Metal, Gross = p.Gross - p.Stone, Reading = p.Purity / 10m, LessWeight = 0,
                    DeductionPercent = o.DeductionPercent ?? (p.Metal == "silver" ? usual.JewelleryBuybackSilver : usual.JewelleryBuybackGold) });
            }

            oldMetal = resolved;
        }

        var (olds, oldProblem) = ValueOld(oldMetal, rates);
        if (olds is null) return (null, oldProblem);

        // A finished savings scheme: its bonus comes off the making charges, line by line.
        var schemeDiscount = 0m;
        if (schemeMemberId is { } sid)
        {
            var member = (await JewelleryBookEndpoints.MemberViewsAsync(db, q => q.Where(m => m.Id == sid), ct)).SingleOrDefault();
            if (member is null || member.CustomerId != customerId) return (null, "That scheme belongs to another customer: choose them on the bill.");
            if (member.RedeemedBillId is not null || member.ClosedOn is not null) return (null, "This scheme was already used.");
            if (!member.Complete) return (null, $"The scheme has {member.Paid} of {member.Months} instalments paid: its bonus comes once all are paid.");
            var left = member.Bonus;
            for (var i = 0; i < worked.Count && left > 0; i++)
            {
                var l = worked[i];
                var off = Math.Min(left, Math.Min(l.MakingAmount, l.Taxable));
                if (off <= 0) continue;
                var taxableNow = l.Taxable - off;
                worked[i] = l with { MakingAmount = l.MakingAmount - off, Taxable = taxableNow, Gst = decimal.Round(taxableNow * JewelleryMath.GstPercent / 100m, 2) };
                left -= off;
                schemeDiscount += off;
            }

            // A gram scheme: the member's saved grams at today's rate. If gold went up, the rise comes off the bill (the
            // money paid already waits on their khata); if it went down they keep what they paid.
            if (member.Kind == "grams" && member.Purity is { } savedPurity && rates.TryGetValue(("gold", savedPurity), out var todayRate))
            {
                var gain = Math.Max(0, decimal.Round(member.Grams * todayRate.SellPerGram - member.PaidTotal, 2));
                if (gain > 0) problems.Add($"Gram scheme: {member.Grams:0.000} g saved is worth {Money.Inr(member.Grams * todayRate.SellPerGram, 2)} today, {Money.Inr(gain, 2)} more than paid, taken off this bill.");
                for (var i = 0; i < worked.Count && gain > 0; i++)
                {
                    var l = worked[i];
                    if (l.FixedPrice) continue;
                    var offMaking = Math.Min(gain, Math.Min(l.MakingAmount, l.Taxable));
                    var offMetal = Math.Min(gain - offMaking, Math.Min(l.MetalValue, l.Taxable - offMaking));
                    var taxableNow = l.Taxable - offMaking - offMetal;
                    worked[i] = l with { MakingAmount = l.MakingAmount - offMaking, MetalValue = l.MetalValue - offMetal, Taxable = taxableNow, Gst = decimal.Round(taxableNow * JewelleryMath.GstPercent / 100m, 2) };
                    gain -= offMaking + offMetal;
                    schemeDiscount += offMaking + offMetal;
                }
            }
        }

        // GST only from a registered shop (GSTIN, not composition), and only when it doesn't choose a bill without GST.
        var gstShop = await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => new { s.Gstin, s.GstComposition }).SingleOrDefaultAsync(ct);
        var registered = !string.IsNullOrWhiteSpace(gstShop?.Gstin) && gstShop?.GstComposition != true;
        var charged = registered && !withoutGst;
        var included = charged && gstIncluded;
        if (!charged) worked = worked.Select(l => l with { Gst = 0 }).ToList();
        else if (included)
        {
            // The customer pays the price quoted: the 3% is what of it is tax.
            worked = worked.Select(l =>
            {
                var value = decimal.Round(l.Taxable / (1 + JewelleryMath.GstPercent / 100m), 2);
                return l with { Taxable = value, Gst = l.Taxable - value };
            }).ToList();
        }

        var (taxable, gst, roundOff, total) = JewelleryMath.Sum(worked);
        var oldValue = olds.Sum(o => o.Value);
        // Cash already taken from this customer today on jewellery bills counts towards the ₹2 lakh a day.
        var cashToday = customerId is { } cid ? await JewelleryMath.CashTodayAsync(db, cid, clock, ct) : 0m;
        var cashRules = await JewelleryMath.RulesAsync(db, ct);
        var cashLimit = Math.Max(0, cashRules.CashReceiptLimit - 1 - cashToday);
        // Money already on the customer's khata as an advance (scheme instalments, order advances) pays towards this bill.
        var advance = customerId is { } who ? Math.Max(0, -(await db.Customers.AsNoTracking().Where(c => c.Id == who).Select(c => (decimal?)c.Balance).SingleOrDefaultAsync(ct) ?? 0)) : 0;
        // Kerala: gold worth ₹10 lakh or more moved inside the state needs an e-way bill (Rule 138F).
        if (total >= JewelleryReportEndpoints.KeralaEwayFrom)
        {
            var shop = await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => new { s.State, s.Gstin }).SingleOrDefaultAsync(ct);
            if (JewelleryReportEndpoints.IsKerala(shop?.State, shop?.Gstin)) problems.Add("Kerala: goods worth ₹10 lakh or more need an e-way bill if they are sent or carried out of the shop. Make it on the e-way bill portal.");
        }

        // PMLA: cash from this customer this financial year, with this bill's cash, may reach ₹10 lakh.
        if (customerId is { } cashCustomer)
        {
            var (_, fyFrom, _) = JewelleryReportEndpoints.Year(null, clock);
            var fyStart = IndiaTime.Day(fyFrom).Start;
            // Cancelled bills don't count: the cash went back.
            var yearCash = (await (from j in db.JewelleryBills
                                  join b in db.Bills on j.BillId equals b.Id
                                  where j.CustomerId == cashCustomer && j.CreatedAt >= fyStart && b.CancelledAt == null
                                  select new { j.Mode, j.MoneyPaid, b.Payments, Goods = j.OldMetalValue + j.DepositValue }).ToListAsync(ct)).Sum(x => JewelleryMoney.CashOn(x.Mode, x.MoneyPaid, x.Payments, x.Goods));
            if (yearCash > 0 && yearCash + Math.Min(total, cashLimit) >= JewelleryReportEndpoints.PmlaLimit)
                // No figure here: staff make bills too, and a customer's yearly cash is for the owner (the cash report).
                problems.Add("With this bill, this customer's cash this year reaches ₹10 lakh. Cash of ₹10 lakh or more in a year must be kept on record and reported (PMLA): the owner sees it in Jewellery reports.");
        }

        var quote = new JewelleryQuoteDto(worked, taxable, gst, roundOff, total, olds, oldValue, total - oldValue, total >= cashRules.PanFrom, cashLimit, problems, schemeDiscount, advance, charged, registered, included);
        return (new Worked(quote, pieces), null);
    }

    /// <summary>
    /// Staff may lower a tagged piece's making or wastage only as far as the owner allows (Shop.JewelleryMaxOffPercent):
    /// the guard against quiet discounts at the counter.
    /// </summary>
    private static async Task<string?> StaffDiscountProblemAsync(JewelleryQuoteDto q, IReadOnlyList<JewelleryPiece> pieces, AppDbContext db, CancellationToken ct)
    {
        var cap = await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => s.JewelleryMaxOffPercent).SingleOrDefaultAsync(ct);
        if (cap is not { } maxOff) return null;
        // The shop bears the 3% out of its own price: that is a discount too.
        if (q.GstIncluded) return "Staff can't sell with GST included in the price while the shop limits their discounts. Ask the owner, or choose Rate + GST.";
        var keep = 1 - maxOff / 100m;
        foreach (var l in q.Lines)
        {
            if (l.PieceId is not { } pid || pieces.FirstOrDefault(p => p.Id == pid) is not { } p) continue;
            if (l.Discount > 0)
            {
                // Rupees off count with whatever was already taken off the making and wastage, against the same limit.
                var tag = JewelleryMath.Line(1, null, null, p.Name, p.Metal, p.Purity, p.Gross, p.Stone, l.RatePerGram, p.WastagePercent, p.MakingType, p.MakingValue, 0, 0, null, null);
                var now = JewelleryMath.Line(1, null, null, p.Name, p.Metal, p.Purity, p.Gross, p.Stone, l.RatePerGram, l.WastagePercent, l.MakingType, l.MakingValue, 0, 0, null, null);
                var most = decimal.Round((l.FixedPrice ? l.Taxable + l.Discount : tag.MakingAmount + tag.WastageValue) * maxOff / 100m, 2);
                var cut = l.FixedPrice ? 0 : Math.Max(0, tag.MakingAmount + tag.WastageValue - now.MakingAmount - now.WastageValue);
                if (cut + l.Discount > most) return $"{l.Name}: staff can take at most ₹{Money.Inr(Math.Max(0, most - cut), 2)} off. Ask the owner for a bigger discount.";
            }

            if (l.FixedPrice) continue;
            var makingCut = p.MakingType == l.MakingType && l.MakingValue < decimal.Round(p.MakingValue * keep, 2);
            var wastageCut = l.WastagePercent < decimal.Round(p.WastagePercent * keep, 2);
            if (makingCut || wastageCut)
                return $"{l.Name}: staff can take at most {maxOff:0.##}% off the making and wastage. Ask the owner for a bigger discount.";
        }

        return null;
    }

    private static async Task<IResult> QuoteAsync(JewelleryQuoteRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (request.BillDate is { } day && day < IndiaTime.Today(clock)) clock = new BillClock(IndiaTime.Day(day).Start.AddHours(12));
        var (worked, problem) = await WorkAsync(request.CustomerId, request.Lines, request.OldMetal, db, clock, ct, request.SchemeMemberId, request.WithoutGst, request.GstIncluded);
        return worked is null ? Invalid("Lines", problem!) : TypedResults.Ok(worked.Quote);
    }

    /// <summary>
    /// Saves a jewellery bill: an ordinary GST bill (3%, HSN 7113) with one line per piece, plus the weight breakdown,
    /// the pieces marked sold, and old metal taken in. Old metal pays part of the bill: it is recorded as stock bought
    /// (kharcha "Purchase", kept out of profit) in the same payment mode, so the cash book nets to the money that changed hands.
    /// </summary>
    private static async Task<IResult> BillAsync(JewelleryBillRequest request, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, TimeProvider clock, CancellationToken ct)
    {
        // One jewellery bill at a time in a shop: each piece is one of a kind, and two counters (or a double press) billing
        // it at the same moment would both find it in stock. The lock is the connection's, as the bill has its own transactions.
        var key = $"jewellery-bill:{db.ShopIdNow}";
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_lock(hashtext({key}))", ct);
            try { return await SaveBillAsync(request, user, db, ledger, clock, ct); }
            finally { await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_unlock(hashtext({key}))", CancellationToken.None); }
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }

    private static async Task<IResult> SaveBillAsync(JewelleryBillRequest request, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, TimeProvider clock, CancellationToken ct)
    {
        if (await db.JewelleryBills.AsNoTracking().AnyAsync(b => b.BillId == request.BillId, ct)) return await BillDetailAsync(request.BillId, db, ct);
        if (request.OccurredAt is { } at)
        {
            if (!LedgerEndpoints.IsOwner(user)) return Invalid("OccurredAt", "Only the owner can date a bill back.");
            var (today, billDay) = (IndiaTime.Today(clock), IndiaTime.DayOf(at));
            if (at > clock.GetUtcNow() || billDay < new DateOnly(today.Year, today.Month, 1)) return Invalid("OccurredAt", "A bill can be dated back only within this month.");
            clock = new BillClock(at);
        }

        var parts = (request.Payments ?? []).Where(p => p.Amount != 0).ToList();
        // A cheque is not here: the bill goes on the khata and the cheque pays it when the bank clears it, as on every other bill.
        if (parts.Any(p => p.Mode is not (PaymentMode.Cash or PaymentMode.Upi or PaymentMode.Card or PaymentMode.Bank))) return Invalid("Payments", "Take cash, UPI, card or a bank transfer.");
        if (parts.Any(p => p.Amount < 0 || decimal.Round(p.Amount, 2) != p.Amount)) return Invalid("Payments", "Enter each amount received.");
        if (parts.Count > 0 && parts.Sum(p => p.Amount) != request.MoneyPaid) return Invalid("Payments", "The cash, UPI, card and bank parts must add up to the money received.");
        // One way only: the request's mode. Split: the biggest part names the bill's mode; each part is kept on the bill.
        var mode = parts.Count > 0 ? parts.OrderByDescending(p => p.Amount).First().Mode : request.Mode ?? PaymentMode.Cash;
        if (mode is not (PaymentMode.Cash or PaymentMode.Upi or PaymentMode.Card or PaymentMode.Bank)) return Invalid("Mode", "Take cash, UPI, card or a bank transfer.");
        if (request.MoneyPaid < 0 || request.MoneyPaid > Money.MaxAmount || decimal.Round(request.MoneyPaid, 2) != request.MoneyPaid) return Invalid("MoneyPaid", "Enter the money received.");
        var cashPaid = parts.Count > 0 ? parts.Where(p => p.Mode == PaymentMode.Cash).Sum(p => p.Amount) : mode == PaymentMode.Cash ? request.MoneyPaid : 0;

        // Not guessed: a wrong state would put the tax under the wrong head in the return.
        var supply = string.IsNullOrWhiteSpace(request.PlaceOfSupply) ? null : request.PlaceOfSupply.Trim();
        if (supply is not null && !GstExport.States.ContainsKey(supply)) return Invalid("PlaceOfSupply", "Choose the state the goods go to from the list.");

        JewelleryEstimate? estimate = null;
        if (request.EstimateId is { } estimateId)
        {
            var (est, lockedLines, estProblem) = await JewelleryEstimateEndpoints.LockedAsync(estimateId, request.Lines, db, clock, ct);
            if (est is null) return Invalid("EstimateId", estProblem!);
            (estimate, request) = (est, request with { Lines = lockedLines });
        }

        var (worked, problem) = await WorkAsync(request.CustomerId, request.Lines, request.OldMetal, db, clock, ct, request.SchemeMemberId, request.WithoutGst, request.GstIncluded);
        if (worked is null) return Invalid("Lines", problem!);
        var q = worked.Quote;
        if (!LedgerEndpoints.IsOwner(user) && await StaffDiscountProblemAsync(q, worked.Pieces, db, ct) is { } tooMuch) return Invalid("Lines", tooMuch);

        var pan = request.Pan?.Trim().ToUpperInvariant();
        if (pan is { Length: > 0 } && !PanPattern.IsMatch(pan)) return Invalid("Pan", "Enter a PAN like ABCDE1234F, or FORM 60.");
        if (q.PanNeeded && string.IsNullOrEmpty(pan)) return Invalid("Pan", "This bill is ₹2 lakh or more: enter the buyer's PAN (or FORM 60).");
        if (cashPaid > q.CashLimit)
        {
            return Invalid("MoneyPaid", $"Cash of the shop's limit or more from one person in a day is not allowed (s.269ST). Take at most ₹{Money.Inr(q.CashLimit)} in cash today; the rest by UPI or card.");
        }

        // Fine metal the customer deposited on their metal account pays part of the bill, at today's pure (999) rate.
        var (deposit, depositProblem) = await JewelleryWorkshopEndpoints.DepositAsync(request, db, clock, ct);
        if (depositProblem is not null) return Invalid("DepositFine", depositProblem);
        var depositValue = deposit?.Value ?? 0;
        if (depositValue > Math.Max(0, q.Total - q.OldMetalValue)) return Invalid("DepositFine", $"The deposit used is worth more than is left to pay (₹{Money.Inr(Math.Max(0, q.Total - q.OldMetalValue))}): use less of it.");

        // Old metal covers part of the bill; more old metal than the bill means the shop pays the difference.
        var covered = Math.Min(q.Total, request.MoneyPaid + q.OldMetalValue + depositValue);
        if (q.OldMetalValue > q.Total && request.MoneyPaid > 0) return Invalid("MoneyPaid", "The old metal is worth more than the bill: the shop pays the customer the difference.");
        // Money received is what the bill takes, never the note handed over: it counts toward the day's cash limit and the
        // cash report, so change given back must not.
        if (request.MoneyPaid > Math.Max(0, q.Total - q.OldMetalValue - depositValue))
            return Invalid("MoneyPaid", $"At most ₹{Money.Inr(Math.Max(0, q.Total - q.OldMetalValue - depositValue))} is left to pay. Enter what the bill takes, not the note given (give the rest back as change).");
        if (request.CustomerId is null && covered < q.Total) return Invalid("MoneyPaid", "Choose the customer to leave part of the bill on their khata.");

        // The bill: one line per piece at its GST-inclusive value; the rupee round-off rides on the last line.
        var billLines = q.Lines.Select((l, i) => new BillLineRequest(null, $"{l.Name} · {(l.TagNo is { } tg ? $"J-{tg} · " : "")}{JewelleryMath.Karat(l.Metal, l.Purity)} · {l.Net:0.000} g", 1, Unit.Piece,
            l.Taxable + l.Gst + (i == q.Lines.Count - 1 ? q.RoundOff : 0))).ToList();
        var taxSnapshot = q.Lines.Select(_ => (q.GstCharged ? (decimal?)JewelleryMath.GstPercent : 0m, (string?)"7113")).ToList();
        // The bill's paid amount includes old metal, booked in the bill's main mode (as the old-metal purchase is), so the
        // parts still add up; each money part is kept as it came.
        IReadOnlyList<BillPaymentRequest>? billParts = null;
        if (parts.Count > 1 || parts.Any(p => !string.IsNullOrWhiteSpace(p.Reference)))
        {
            var main = parts.FindIndex(p => p.Mode == mode);
            billParts = parts.Select((p, i) => i == main ? p with { Amount = p.Amount + (covered - request.MoneyPaid) } : p).ToList();
        }
        var result = await ledger.CreateBillAsync(new BillRequest(request.BillId, request.CustomerId, billLines, covered, mode, request.OccurredAt, Payments: billParts, DueOn: covered < q.Total ? request.DueOn : null, WithoutGst: !q.GstCharged, PlaceOfSupply: supply), user.UserId()!.Value, ct,
            isOwner: LedgerEndpoints.IsOwner(user), taxSnapshot: taxSnapshot);
        if (result.Value is not { } bill) return result.ToHttp("");

        Guid? expenseId = null;
        if (q.OldMetalValue > 0)
        {
            var note = $"Old metal taken on a bill: {string.Join(", ", q.OldMetal.Select(o => $"{o.Gross:0.000} g {o.Metal} at {o.Reading:0.##}%"))}";
            var expense = new Expense { Amount = q.OldMetalValue, Category = ExpenseCategory.Purchase, Mode = mode, Note = note.Length > 200 ? note[..200] : note, CreatedByUserId = user.UserId()!.Value, OccurredAt = clock.GetUtcNow() };
            db.Expenses.Add(expense);
            expenseId = expense.Id;
        }

        if (deposit is { } d)
        {
            // As with old metal: the deposit is booked as stock bought in the bill's mode, so the cash book nets to the
            // money that changed hands; the customer's metal account comes down by the fine used.
            db.Expenses.Add(new Expense { Amount = d.Value, Category = ExpenseCategory.Purchase, Mode = mode, Note = $"Metal deposit used on a bill: {d.Fine:0.000} g fine {d.Metal} ({d.Party.Name})", CreatedByUserId = user.UserId()!.Value, OccurredAt = clock.GetUtcNow() });
            db.MetalMoves.Add(new MetalMove
            {
                Number = await db.NextNumberAsync<MetalMove>(ct), PartyId = d.Party.Id, Kind = "on_bill", Metal = d.Metal, Fine = d.Fine, RatePerGram = d.Rate, BalanceEffect = d.Fine,
                BillId = bill.Id, Note = $"Paid {bill.BillNo} from deposit", At = clock.GetUtcNow(), ByUserId = user.UserId()!.Value,
            });
        }

        db.JewelleryBills.Add(new JewelleryBill { BillId = bill.Id, Pan = string.IsNullOrEmpty(pan) ? null : pan, MoneyPaid = request.MoneyPaid, Mode = mode, CustomerId = request.CustomerId, OldMetalValue = q.OldMetalValue, OldMetalExpenseId = expenseId, DepositValue = depositValue });
        foreach (var l in q.Lines)
        {
            db.JewelleryBillLines.Add(new JewelleryBillLine
            {
                BillId = bill.Id, LineNo = l.LineNo, PieceId = l.PieceId, TagNo = l.TagNo, Name = l.Name, Metal = l.Metal, Purity = l.Purity, Gross = l.Gross, Stone = l.Stone, Net = l.Net,
                RatePerGram = l.RatePerGram, MetalValue = l.MetalValue, WastagePercent = l.WastagePercent, WastageValue = l.WastageValue, Discount = l.Discount, MakingType = l.MakingType, MakingValue = l.MakingValue,
                MakingAmount = l.MakingAmount, StoneValue = l.StoneValue, HallmarkCharge = l.HallmarkCharge, Huid = l.Huid, FixedPrice = l.FixedPrice, Taxable = l.Taxable, Gst = l.Gst,
            });
        }

        foreach (var o in q.OldMetal)
        {
            db.OldMetalPurchases.Add(new OldMetalPurchase { BillId = bill.Id, CustomerId = request.CustomerId, Description = JewelleryMath.OldNote(o), Metal = o.Metal, Gross = o.Gross, Reading = o.Reading, Fine = o.Fine, RatePerGram = o.RatePerGram, DeductionPercent = o.DeductionPercent, Value = o.Value });
        }

        foreach (var p in worked.Pieces)
        {
            (p.SoldBillId, p.SoldAt) = (bill.Id, clock.GetUtcNow());
        }

        if (request.SchemeMemberId is { } sid && await db.SchemeMembers.SingleOrDefaultAsync(m => m.Id == sid, ct) is { } member)
        {
            (member.RedeemedBillId, member.ClosedOn) = (bill.Id, IndiaTime.Today(clock));
        }

        if (estimate is not null) estimate.BillId = bill.Id;

        // Pieces that were out on approval and are now bought: their memo line is sold.
        var pieceIds = worked.Pieces.Select(p => p.Id).ToList();
        var outItems = await db.ApprovalItems.Where(i => pieceIds.Contains(i.PieceId) && i.ReturnedAt == null && i.SoldBillId == null).ToListAsync(ct);
        foreach (var i in outItems) i.SoldBillId = bill.Id;
        await db.SaveChangesAsync(ct);
        foreach (var memoId in outItems.Select(i => i.MemoId).Distinct())
        {
            await JewelleryBookEndpoints.CloseIfDoneAsync(db, await db.ApprovalMemos.SingleAsync(m => m.Id == memoId, ct), clock, ct);
        }

        await db.SaveChangesAsync(ct);
        return await BillDetailAsync(bill.Id, db, ct);
    }

    private static async Task<IResult> BillDetailAsync(Guid billId, AppDbContext db, CancellationToken ct)
    {
        if (await db.JewelleryBills.AsNoTracking().SingleOrDefaultAsync(b => b.BillId == billId, ct) is not { } jb) return TypedResults.NotFound();
        var lines = await db.JewelleryBillLines.AsNoTracking().Where(l => l.BillId == billId).OrderBy(l => l.LineNo).ToListAsync(ct);
        var olds = await db.OldMetalPurchases.AsNoTracking().Where(o => o.BillId == billId).OrderBy(o => o.CreatedAt).ToListAsync(ct);
        // Lines taken back by a credit note (a piece returned): shown as returned, the piece is back in stock.
        var back = (await db.CreditNoteLines.AsNoTracking().Where(l => db.CreditNotes.Any(n => n.Id == l.CreditNoteId && n.BillId == billId)).Select(l => l.BillLineNo).ToListAsync(ct)).ToHashSet();
        return TypedResults.Ok(new JewelleryBillDto(billId, jb.Pan, jb.MoneyPaid, jb.Mode, jb.OldMetalValue,
            lines.Select(l => new JewelleryLineDto(l.LineNo, l.PieceId, l.TagNo, l.Name, l.Metal, l.Purity, l.Gross, l.Stone, l.Net, l.RatePerGram, l.MetalValue, l.WastagePercent,
                l.WastageValue, l.MakingType, l.MakingValue, l.MakingAmount, l.StoneValue, l.HallmarkCharge, l.Huid, l.FixedPrice, l.Taxable, l.Gst, back.Contains(l.LineNo), l.Discount)).ToList(),
            olds.Select(o => new OldMetalDto(o.Description, o.Metal, o.Gross, o.Reading, o.Fine, o.RatePerGram, o.DeductionPercent, decimal.Round(o.Fine * o.RatePerGram, 2) - o.Value, o.Value)).ToList(), jb.DepositValue));
    }
}
