using System.Globalization;
using System.Security.Claims;
using System.Text;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One claim to one company for a period (CL/2026-27/0001): the shop's sales of that company's items, worked out under
/// its rules, frozen when made. A sale line goes into one claim per rule only, so nothing is claimed twice.
/// </summary>
public sealed class CompanyClaim : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid SupplierId { get; set; }

    public int Number { get; set; }

    /// <summary>"2026-27", from the period's last day.</summary>
    public string FinancialYear { get; set; } = "";

    public string ClaimNo => No(FinancialYear, Number);

    public static string No(string year, int number) => $"CL/{year}/{number:D4}";

    public DateOnly From { get; set; }

    public DateOnly To { get; set; }

    /// <summary>The company's own number for it, from its portal ("JE/CLAIM/…/OCT/2026"). Null: not given yet.</summary>
    public string? CompanyRef { get; set; }

    public string? Note { get; set; }

    /// <summary>One of <see cref="CompanyClaims.Statuses"/>. Made as a draft: a draft can still be deleted.</summary>
    public string Status { get; set; } = CompanyClaims.Draft;

    /// <summary>The sum of its lines.</summary>
    public decimal Amount { get; set; }

    public Guid CreatedByUserId { get; set; }

    /// <summary>The day it went to the company (the portal's "claim is sent"). Null: still a draft.</summary>
    public DateOnly? RaisedOn { get; set; }

    /// <summary>What the company passed, when it cut the claim on the way; null: not said yet (the claimed amount is expected).</summary>
    public decimal? ApprovedAmount { get; set; }

    /// <summary>Credited by the company so far, on its credit notes.</summary>
    public decimal ReceivedAmount { get; set; }

    /// <summary>The company's credit note numbers, as given ("CN/88, CN/91").</summary>
    public string? CreditNoteNo { get; set; }

    public string? RejectReason { get; set; }

    /// <summary>The day it was closed: received in full, closed short, or rejected.</summary>
    public DateOnly? SettledOn { get; set; }

    /// <summary>What the shop expects: the approved amount once given, else what was claimed.</summary>
    public decimal Expected => ApprovedAmount ?? Amount;

    /// <summary>Closed with less than expected: the short payment, the money lost on this claim.</summary>
    public decimal Short => Status is CompanyClaims.Received or CompanyClaims.Rejected ? Math.Max(0, Expected - ReceivedAmount) : 0;

    public List<CompanyClaimLine> Lines { get; set; } = [];

    public List<CompanyClaimEvent> Events { get; set; } = [];
}

/// <summary>One thing that happened to a claim: sent, passed at a company step (TM, ASM…), money in, rejected.</summary>
public sealed class CompanyClaimEvent : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid ClaimId { get; set; }

    /// <summary>raised, step, approved, received, closed, rejected.</summary>
    public required string Kind { get; set; }

    /// <summary>The company's step name for a step ("ASM").</summary>
    public string? Step { get; set; }

    public decimal? Amount { get; set; }

    public string? Note { get; set; }

    public DateOnly On { get; set; }

    public Guid ByUserId { get; set; }
}

/// <summary>
/// A bill line under one rule, copied as it was when the claim was made (bill, customer, prices, the sum), so a later
/// price or rule change never rewrites a raised claim. The columns follow the company portal's claim grid.
/// </summary>
public sealed class CompanyClaimLine : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid ClaimId { get; set; }

    public Guid BillId { get; set; }

    public int BillLineNo { get; set; }

    public required string BillNo { get; set; }

    public DateOnly BillDate { get; set; }

    public string? Customer { get; set; }

    public Guid ProductId { get; set; }

    public required string ItemName { get; set; }

    /// <summary>The company's item code, as saved in its claim prices.</summary>
    public string? Code { get; set; }

    public Guid RuleId { get; set; }

    public required string RuleName { get; set; }

    public required string Type { get; set; }

    /// <summary>The selling price per unit before GST, unrounded past 4 places (the company's sheet works from it).</summary>
    public decimal Rate { get; set; }

    /// <summary>Sold, less any taken back on a credit note before the claim was made.</summary>
    public decimal Quantity { get; set; }

    public decimal? Dp { get; set; }

    public decimal? ListPrice { get; set; }

    public decimal? Difference { get; set; }

    public decimal? ClaimedAmount { get; set; }

    public decimal? MarginPercent { get; set; }

    public decimal? MarginAmount { get; set; }

    public decimal? FreeQuantity { get; set; }

    public decimal Claim { get; set; }
}

public sealed record ClaimPeriodRequest(DateOnly From, DateOnly To);

public sealed record CompanyClaimRequest(Guid Id, DateOnly From, DateOnly To, string? CompanyRef, string? Note);

public sealed record CompanyClaimLineDto(Guid BillId, int BillLineNo, string BillNo, DateOnly BillDate, string? Customer, Guid ProductId, string ItemName, string? Code,
    Guid RuleId, string RuleName, string Type, decimal Rate, decimal Quantity, decimal? Dp, decimal? ListPrice, decimal? Difference, decimal? ClaimedAmount,
    decimal? MarginPercent, decimal? MarginAmount, decimal? FreeQuantity, decimal Claim);

/// <summary>What a claim for the period would hold now: new lines only, and how many were left out as already claimed.</summary>
public sealed record ClaimPreview(DateOnly From, DateOnly To, IReadOnlyList<CompanyClaimLineDto> Lines, decimal Amount, int Bills, int AlreadyClaimed);

public sealed record CompanyClaimSummary(Guid Id, string ClaimNo, DateOnly From, DateOnly To, string? CompanyRef, string Status, decimal Amount, int Lines, DateTimeOffset CreatedAt,
    DateOnly? RaisedOn = null, decimal? ApprovedAmount = null, decimal ReceivedAmount = 0, string? LastStep = null);

public sealed record CompanyClaimEventDto(string Kind, string? Step, decimal? Amount, string? Note, DateOnly On, string? By);

/// <summary><see cref="Steps"/>: the company's approval steps; <see cref="StepsDone"/>: those marked on this claim.</summary>
public sealed record CompanyClaimDto(Guid Id, Guid SupplierId, string Company, string ClaimNo, DateOnly From, DateOnly To, string? CompanyRef, string? Note, string Status,
    decimal Amount, DateTimeOffset CreatedAt, IReadOnlyList<CompanyClaimLineDto> Lines, DateOnly? RaisedOn = null, decimal? ApprovedAmount = null, decimal ReceivedAmount = 0,
    decimal Expected = 0, decimal Short = 0, string? CreditNoteNo = null, string? RejectReason = null, DateOnly? SettledOn = null,
    IReadOnlyList<string>? Steps = null, IReadOnlyList<string>? StepsDone = null, IReadOnlyList<CompanyClaimEventDto>? Events = null,
    IReadOnlyList<UnreportedBill>? Unreported = null);

public static class CompanyClaims
{
    public const string Draft = "draft";
    public const string Raised = "raised";
    public const string Approved = "approved";
    public const string PartReceived = "part_received";
    public const string Received = "received";
    public const string Rejected = "rejected";

    public static readonly string[] Statuses = [Draft, Raised, Approved, PartReceived, Received, Rejected];

    /// <summary>Sent and not closed: money still to come.</summary>
    public static readonly string[] Open = [Raised, Approved, PartReceived];

    /// <summary>A claim covers at most this many days (a quarter, with room).</summary>
    public const int MaxDays = 100;

    public static IEndpointRouteBuilder MapCompanyClaims(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/{id:guid}/claims").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", ListAsync);
        group.MapPost("/preview", PreviewAsync);
        group.MapPost("", MakeAsync);
        group.MapGet("/{claimId:guid}", GetAsync);
        group.MapDelete("/{claimId:guid}", DeleteAsync);
        group.MapGet("/{claimId:guid}/claim-sheet.csv", ClaimSheetAsync);
        app.MapGet("/api/v1/suppliers/{id:guid}/company-sales.csv", CompanySalesAsync).WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static CompanyClaimLineDto ToDto(CompanyClaimLine l) => new(l.BillId, l.BillLineNo, l.BillNo, l.BillDate, l.Customer, l.ProductId, l.ItemName, l.Code, l.RuleId,
        l.RuleName, l.Type, l.Rate, l.Quantity, l.Dp, l.ListPrice, l.Difference, l.ClaimedAmount, l.MarginPercent, l.MarginAmount, l.FreeQuantity, l.Claim);

    internal static IResult? PeriodProblem(DateOnly from, DateOnly to, DateOnly today) =>
        to < from || to.DayNumber - from.DayNumber >= MaxDays ? Invalid("To", $"Pick dates in order, at most {MaxDays} days.")
        : from > today ? Invalid("From", "The period hasn't started yet.")
        : null;

    /// <summary>
    /// The company's items sold in the period, under each of its rules running on the bill's day, priced as of now.
    /// Only items with this company's claim prices count, so another company's lines on the same bill never come in.
    /// Cancelled bills are left out, and goods taken back on a credit note are taken off the quantity.
    /// </summary>
    /// <param name="includeClaimed">Keep lines already in a claim too (counted all the same): for what a month earned, claimed or not.</param>
    internal static async Task<(List<CompanyClaimLine> Lines, int AlreadyClaimed)> GatherAsync(AppDbContext db, Supplier company, DateOnly from, DateOnly to, CancellationToken ct,
        bool includeClaimed = false)
    {
        var prices = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == company.Id && (s.Dp != null || s.ListPrice != null)).ToDictionaryAsync(s => s.ProductId, ct);
        var rules = await db.ClaimRules.AsNoTracking().Where(r => r.SupplierId == company.Id).OrderBy(r => r.CreatedAt).ToListAsync(ct);
        if (prices.Count == 0 || rules.Count == 0)
        {
            return ([], 0);
        }

        var ids = prices.Keys.ToList();
        var (start, end) = (IndiaTime.Day(from).Start, IndiaTime.Day(to).End);
        var sold = await (from l in db.BillLines.AsNoTracking()
                          join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                          where b.CancelledAt == null && b.OccurredAt >= start && b.OccurredAt < end && l.ProductId != null && ids.Contains(l.ProductId.Value)
                          orderby b.OccurredAt, l.LineNo
                          select new { b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, b.CustomerId, l.LineNo, ProductId = l.ProductId!.Value, l.Name, l.Quantity, l.Amount, l.TaxableValue })
            .ToListAsync(ct);
        if (sold.Count == 0)
        {
            return ([], 0);
        }

        var billIds = sold.Select(s => s.Id).Distinct().ToList();
        var returned = (await (from nl in db.CreditNoteLines.AsNoTracking()
                               join n in db.CreditNotes.AsNoTracking() on nl.CreditNoteId equals n.Id
                               where billIds.Contains(n.BillId)
                               select new { n.BillId, nl.BillLineNo, nl.Quantity }).ToListAsync(ct))
            .GroupBy(x => (x.BillId, x.BillLineNo)).ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));
        var claimed = (await db.CompanyClaimLines.AsNoTracking().Where(c => billIds.Contains(c.BillId)).Select(c => new { c.BillId, c.BillLineNo, c.RuleId }).ToListAsync(ct))
            .Select(c => (c.BillId, c.BillLineNo, c.RuleId)).ToHashSet();
        var customerIds = sold.Where(s => s.CustomerId != null).Select(s => s.CustomerId!.Value).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);

        var lines = new List<CompanyClaimLine>();
        var already = 0;
        foreach (var s in sold)
        {
            var price = prices[s.ProductId];
            var day = IndiaTime.DayOf(s.OccurredAt);
            var quantity = s.Quantity - returned.GetValueOrDefault((s.Id, s.LineNo));
            if (s.Quantity <= 0 || quantity <= 0 || (price.ClaimFrom is { } f && day < f) || (price.ClaimTo is { } t && day > t))
            {
                continue;
            }

            var rate = decimal.Round((s.TaxableValue ?? s.Amount) / s.Quantity, 4, MidpointRounding.AwayFromZero);
            var margin = price.MarginPercent ?? company.DefaultMarginPercent ?? 0;
            foreach (var rule in rules.Where(r => r.AppliesOn(day) && (r.ProductIds.Length == 0 || r.ProductIds.Contains(s.ProductId))))
            {
                if (ClaimMath.Apply(rule, rate, quantity, price.Dp, price.ListPrice, margin) is not { Claim: > 0 } x)
                {
                    continue;
                }

                if (claimed.Contains((s.Id, s.LineNo, rule.Id)))
                {
                    already++;
                    if (!includeClaimed)
                    {
                        continue;
                    }
                }

                lines.Add(new CompanyClaimLine
                {
                    BillId = s.Id, BillLineNo = s.LineNo, BillNo = Bill.No(s.Prefix, s.FinancialYear, s.Number), BillDate = day,
                    Customer = s.CustomerId is { } c ? customers.GetValueOrDefault(c) : null, ProductId = s.ProductId, ItemName = s.Name, Code = price.SupplierCode,
                    RuleId = rule.Id, RuleName = rule.Name, Type = x.Type, Rate = rate, Quantity = quantity, Dp = x.Dp, ListPrice = x.ListPrice,
                    Difference = x.Difference, ClaimedAmount = x.ClaimedAmount, MarginPercent = x.MarginPercent, MarginAmount = x.MarginAmount,
                    FreeQuantity = x.FreeQuantity, Claim = x.Claim,
                });
            }
        }

        return (lines, already);
    }

    private static async Task<IReadOnlyList<CompanyClaimSummary>> ListAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        await db.CompanyClaims.AsNoTracking().Where(c => c.SupplierId == id).OrderByDescending(c => c.To).ThenByDescending(c => c.Number)
            .Select(c => new CompanyClaimSummary(c.Id, CompanyClaim.No(c.FinancialYear, c.Number), c.From, c.To, c.CompanyRef, c.Status, c.Amount, c.Lines.Count, c.CreatedAt,
                c.RaisedOn, c.ApprovedAmount, c.ReceivedAmount, c.Events.Where(e => e.Kind == "step").OrderByDescending(e => e.On).ThenByDescending(e => e.CreatedAt).Select(e => e.Step).FirstOrDefault()))
            .ToListAsync(ct);

    /// <summary>What a claim for these dates would hold, without making it.</summary>
    private static async Task<IResult> PreviewAsync(Guid id, ClaimPeriodRequest r, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (company is null)
        {
            return TypedResults.NotFound();
        }

        if (PeriodProblem(r.From, r.To, IndiaTime.Today(clock)) is { } problem)
        {
            return problem;
        }

        var (lines, already) = await GatherAsync(db, company, r.From, r.To, ct);
        return TypedResults.Ok(new ClaimPreview(r.From, r.To, lines.Select(ToDto).ToList(), lines.Sum(l => l.Claim), lines.Select(l => l.BillId).Distinct().Count(), already));
    }

    /// <summary>
    /// Makes the claim from the lines not yet claimed, frozen as they are now. Safe to repeat with the same id.
    /// Two claims made at once for the same sales: the second is refused (each line is claimed once per rule).
    /// </summary>
    private static async Task<IResult> MakeAsync(Guid id, CompanyClaimRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (company is null)
        {
            return TypedResults.NotFound();
        }

        if (await db.CompanyClaims.AsNoTracking().Where(c => c.Id == r.Id).Select(c => new { c.SupplierId }).SingleOrDefaultAsync(ct) is { } existing)
        {
            return existing.SupplierId == id ? await GetAsync(id, r.Id, db, ct) : TypedResults.Conflict(new { message = "This claim belongs to another company." });
        }

        if (!company.GivesClaims)
        {
            return Invalid("SupplierId", "Turn on “Gives claims” for this company first.");
        }

        var (companyRef, note) = (r.CompanyRef?.Trim() is { Length: > 0 } x ? x : null, r.Note?.Trim() is { Length: > 0 } n ? n : null);
        if (r.Id == Guid.Empty || companyRef is { Length: > 60 } || note is { Length: > 200 })
        {
            return Invalid("CompanyRef", "Keep the company's number to 60 letters and the note to 200.");
        }

        if (PeriodProblem(r.From, r.To, IndiaTime.Today(clock)) is { } problem)
        {
            return problem;
        }

        var (lines, _) = await GatherAsync(db, company, r.From, r.To, ct);
        if (lines.Count == 0)
        {
            return Invalid("From", "Nothing new to claim from this company in these dates.");
        }

        var year = LedgerService.FinancialYear(IndiaTime.Day(r.To).Start);
        var claim = new CompanyClaim
        {
            Id = r.Id, SupplierId = id, FinancialYear = year, Number = await db.NextNumberAsync<CompanyClaim>(ct, year), From = r.From, To = r.To,
            CompanyRef = companyRef, Note = note, Amount = lines.Sum(l => l.Claim), CreatedByUserId = user.UserId()!.Value, Lines = lines,
        };
        db.CompanyClaims.Add(claim);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            return TypedResults.Conflict(new { message = "Some of these sales were just claimed. Check the claims list and try again." });
        }

        return await GetAsync(id, claim.Id, db, ct);
    }

    internal static async Task<IResult> GetAsync(Guid id, Guid claimId, AppDbContext db, CancellationToken ct)
    {
        var claim = await db.CompanyClaims.AsNoTracking().Include(c => c.Lines).Include(c => c.Events).SingleOrDefaultAsync(c => c.Id == claimId && c.SupplierId == id, ct);
        if (claim is null)
        {
            return TypedResults.NotFound();
        }

        var company = await db.Suppliers.AsNoTracking().Where(s => s.Id == id).Select(s => new { s.Name, s.ClaimSteps }).SingleAsync(ct);
        var userIds = claim.Events.Select(e => e.ByUserId).Distinct().ToList();
        var names = await db.Users.AsNoTracking().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        // Saved together (the last step and the approval it brings) they share a time: the kind puts them in order.
        static int Rank(string kind) => kind switch { "raised" => 0, "step" => 1, "approved" => 2, _ => 3 };
        var events = claim.Events.OrderBy(e => e.On).ThenBy(e => e.CreatedAt).ThenBy(e => Rank(e.Kind)).ToList();
        return TypedResults.Ok(new CompanyClaimDto(claim.Id, id, company.Name, claim.ClaimNo, claim.From, claim.To, claim.CompanyRef, claim.Note, claim.Status, claim.Amount,
            claim.CreatedAt, claim.Lines.OrderBy(l => l.BillDate).ThenBy(l => l.BillNo).ThenBy(l => l.BillLineNo).ThenBy(l => l.RuleName).Select(ToDto).ToList(),
            claim.RaisedOn, claim.ApprovedAmount, claim.ReceivedAmount, claim.Expected, claim.Short, claim.CreditNoteNo, claim.RejectReason, claim.SettledOn,
            company.ClaimSteps, events.Where(e => e.Kind == "step").Select(e => e.Step!).ToList(),
            events.Select(e => new CompanyClaimEventDto(e.Kind, e.Step, e.Amount, e.Note, e.On, names.GetValueOrDefault(e.ByUserId))).ToList(),
            (await PortalClaims.UnreportedAsync(db, id, [claim.Id], ct)).GetValueOrDefault(claim.Id) ?? []));
    }

    /// <summary>A draft can be thrown away; its sales can then go into another claim. The number is not given again.</summary>
    private static async Task<IResult> DeleteAsync(Guid id, Guid claimId, AppDbContext db, CancellationToken ct)
    {
        var claim = await db.CompanyClaims.Include(c => c.Lines).Include(c => c.Events).SingleOrDefaultAsync(c => c.Id == claimId && c.SupplierId == id, ct);
        if (claim is null)
        {
            return TypedResults.NotFound();
        }

        if (claim.Status != Draft)
        {
            return TypedResults.Conflict(new { message = "Only a draft claim can be deleted." });
        }

        db.CompanyClaims.Remove(claim);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static string Money(decimal? value) => value?.ToString("0.00", CultureInfo.InvariantCulture) ?? "";

    private static string Qty(decimal value) => value.ToString("0.###", CultureInfo.InvariantCulture);

    private static string Date(DateOnly day) => day.ToString("dd-MM-yyyy", CultureInfo.InvariantCulture);

    /// <summary>Safe for a file name: "Diversey India" → "Diversey-India".</summary>
    private static string FileName(string text) => string.Join('-', text.Split(Path.GetInvalidFileNameChars().Append(' ').Append('/').ToArray(), StringSplitOptions.RemoveEmptyEntries));

    /// <summary>UTF-8 with a byte-order mark, so Excel shows Hindi names correctly.</summary>
    private static IResult Csv(StringBuilder csv, string fileName) =>
        TypedResults.File([.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(csv.ToString())], "text/csv; charset=utf-8", fileName);

    /// <summary>
    /// The claim as the company portal's claim item grid lays it out (Diversey's DERP: invoice, party, item code and
    /// name, rate, ECP, difference, qty, claimed amount, DP, margin %, margin amount, NCR claim amount), with a total.
    /// The scheme name and free quantity follow at the end, for claims with more than price support.
    /// </summary>
    private static async Task<IResult> ClaimSheetAsync(Guid id, Guid claimId, AppDbContext db, CancellationToken ct)
    {
        var claim = await db.CompanyClaims.AsNoTracking().Include(c => c.Lines).SingleOrDefaultAsync(c => c.Id == claimId && c.SupplierId == id, ct);
        if (claim is null)
        {
            return TypedResults.NotFound();
        }

        var company = await db.Suppliers.AsNoTracking().Where(s => s.Id == id).Select(s => s.Name).SingleAsync(ct);
        var csv = new StringBuilder();
        csv.AppendLine("Invoice No,Invoice Date,Party,Item Code,Item Name,Rate,ECP,Difference,Qty,Claimed Amount,DP,Margin %,Margin Amount,NCR Claim Amount,Scheme,Free Qty");
        foreach (var l in claim.Lines.OrderBy(l => l.BillDate).ThenBy(l => l.BillNo).ThenBy(l => l.BillLineNo).ThenBy(l => l.RuleName))
        {
            csv.AppendLine(string.Join(',', CsvCell.Text(l.BillNo), Date(l.BillDate), CsvCell.Text(l.Customer ?? "Walk-in"), CsvCell.Text(l.Code), CsvCell.Text(l.ItemName),
                Money(decimal.Round(l.Rate, 2, MidpointRounding.AwayFromZero)), Money(l.ListPrice), Money(l.Difference), Qty(l.Quantity), Money(l.ClaimedAmount), Money(l.Dp),
                l.MarginPercent?.ToString("0.##", CultureInfo.InvariantCulture) ?? "", Money(l.MarginAmount), Money(l.Claim), CsvCell.Text(l.RuleName),
                l.FreeQuantity is { } f ? Qty(f) : ""));
        }

        csv.AppendLine(string.Join(',', "Total", "", "", "", "", "", "", "", Qty(claim.Lines.Sum(l => l.Quantity)), Money(claim.Lines.Sum(l => l.ClaimedAmount ?? 0)), "", "",
            Money(claim.Lines.Sum(l => l.MarginAmount ?? 0)), Money(claim.Amount), "", ""));
        return Csv(csv, $"claim-{FileName(company)}-{claim.ClaimNo.Replace('/', '-')}.csv");
    }

    /// <summary>
    /// The company's items sold in the dates, line by line, as the portal's Distributor Sales screen asks for them
    /// (party, the shop's own invoice no., date and amount, item code, qty, master rate, discount, rate, GST and HSN).
    /// Only this company's items: another company's lines on the same bill are left out. Cancelled bills too.
    /// Quantities are as sold; goods taken back are shown in their own column.
    /// Rates are all before GST, as on the portal: the master rate is the company's list price (ECP), and the discount
    /// is what the rate is below it, so master rate − discount = rate. Two amounts per invoice: the whole bill (all
    /// items, any company), and this company's items only, GST included and returns taken off — the figure the
    /// portal's own total for the invoice should match.
    /// </summary>
    private static async Task<IResult> CompanySalesAsync(Guid id, DateOnly from, DateOnly to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (company is null)
        {
            return TypedResults.NotFound();
        }

        if (PeriodProblem(from, to, IndiaTime.Today(clock)) is { } problem)
        {
            return problem;
        }

        var codes = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == id && (s.Dp != null || s.ListPrice != null))
            .ToDictionaryAsync(s => s.ProductId, s => new { s.SupplierCode, s.ListPrice, s.PortalUom, s.PortalFactor }, ct);
        var ids = codes.Keys.ToList();
        var (start, end) = (IndiaTime.Day(from).Start, IndiaTime.Day(to).End);
        var sold = await (from l in db.BillLines.AsNoTracking()
                          join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                          where b.CancelledAt == null && b.OccurredAt >= start && b.OccurredAt < end && l.ProductId != null && ids.Contains(l.ProductId.Value)
                          orderby b.OccurredAt, l.LineNo
                          select new
                          {
                              b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, b.CustomerId, b.BuyerGstin, BillTotal = b.Total, l.LineNo, ProductId = l.ProductId!.Value, l.Name,
                              l.Quantity, l.Unit, l.UnitPrice, l.ListPrice, l.Amount, l.TaxableValue, l.GstRate, l.HsnCode, l.Cgst, l.Sgst, l.Igst,
                          })
            .ToListAsync(ct);
        var billIds = sold.Select(s => s.Id).Distinct().ToList();
        var returned = (await (from nl in db.CreditNoteLines.AsNoTracking()
                               join n in db.CreditNotes.AsNoTracking() on nl.CreditNoteId equals n.Id
                               where billIds.Contains(n.BillId)
                               select new { n.BillId, nl.BillLineNo, nl.Quantity }).ToListAsync(ct))
            .GroupBy(x => (x.BillId, x.BillLineNo)).ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));
        var customerIds = sold.Where(s => s.CustomerId != null).Select(s => s.CustomerId!.Value).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => new { c.Name, c.Phone }, ct);
        // This company's share of each bill, GST included, less what came back.
        var companyTotals = sold.GroupBy(s => s.Id).ToDictionary(g => g.Key, g => g.Sum(s =>
            s.Quantity > 0 ? decimal.Round(s.Amount * Math.Max(0, s.Quantity - returned.GetValueOrDefault((s.Id, s.LineNo))) / s.Quantity, 2, MidpointRounding.AwayFromZero) : 0));

        var csv = new StringBuilder();
        csv.AppendLine("Party,Party Phone,Party GSTIN,Invoice No,Invoice Date,Bill Total (all items),Company Invoice Total,Item Code,Item Name,HSN,GST %,Unit,Qty,Returned Qty,Master Rate,Discount %,Discount Amt,Rate,Taxable Value,GST Amount,Item Total,Portal UOM,Portal Qty,Portal Rate");
        foreach (var s in sold)
        {
            var party = s.CustomerId is { } c ? customers.GetValueOrDefault(c) : null;
            var taxable = s.TaxableValue ?? s.Amount;
            var rate = s.Quantity > 0 ? decimal.Round(taxable / s.Quantity, 2, MidpointRounding.AwayFromZero) : 0;
            // The company's list price is already before GST; without one, the bill's own list price is brought to before GST.
            var item = codes[s.ProductId];
            var master = item.ListPrice
                ?? (s.Amount > 0 ? decimal.Round((s.ListPrice ?? s.UnitPrice) * taxable / s.Amount, 2, MidpointRounding.AwayFromZero) : s.ListPrice ?? s.UnitPrice);
            var discount = Math.Max(0, master - rate);
            csv.AppendLine(string.Join(',', CsvCell.Text(party?.Name ?? "Walk-in"), CsvCell.Text(party?.Phone), CsvCell.Text(s.BuyerGstin), CsvCell.Text(Bill.No(s.Prefix, s.FinancialYear, s.Number)),
                Date(IndiaTime.DayOf(s.OccurredAt)), Money(s.BillTotal), Money(companyTotals[s.Id]), CsvCell.Text(item.SupplierCode), CsvCell.Text(s.Name), CsvCell.Text(s.HsnCode),
                s.GstRate?.ToString("0.##", CultureInfo.InvariantCulture) ?? "", s.Unit.ToString().ToLowerInvariant(), Qty(s.Quantity),
                returned.TryGetValue((s.Id, s.LineNo), out var back) ? Qty(back) : "", Money(master),
                master > 0 ? (discount * 100 / master).ToString("0.##", CultureInfo.InvariantCulture) : "", Money(discount * s.Quantity),
                Money(rate), Money(taxable),
                Money((s.Cgst ?? 0) + (s.Sgst ?? 0) + (s.Igst ?? 0)), Money(s.Amount),
                // In the portal's own unit: 5 cans of a 2-can case are 2.5 cases, at the case rate.
                CsvCell.Text(item.PortalUom ?? s.Unit.ToString().ToUpperInvariant()), Qty(s.Quantity / (item.PortalFactor ?? 1m)),
                Money(decimal.Round(rate * (item.PortalFactor ?? 1m), 2, MidpointRounding.AwayFromZero))));
        }

        return Csv(csv, $"sales-{FileName(company.Name)}-{from:yyyy-MM-dd}-to-{to:yyyy-MM-dd}.csv");
    }
}
