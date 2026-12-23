using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One application from the government's public subsidy list (Bihar's farm machinery portal), with the shop's own
/// follow-up beside it. The owner downloads the list and adds it here; the app never reads the portal itself.
/// A filled scheme ("SMAM") marks a farmer who was selected. Once a bill carries the same application number
/// (<see cref="BillSubsidy"/>), the sale and its papers are read from there, so nothing is typed twice.
/// The list's caste category is never stored.
/// </summary>
public sealed class SubsidyFarmer : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>The portal's application number; a scrambled code once the farmer is erased.</summary>
    public required string ReferenceNo { get; set; }

    /// <summary>The farmer's number on the portal, the same on all their applications. Scrambled once erased.</summary>
    public string? RegistrationId { get; set; }

    public required string Name { get; set; }

    public string? District { get; set; }

    public string? Block { get; set; }

    public string? Panchayat { get; set; }

    public string? Village { get; set; }

    public required string Implement { get; set; }

    /// <summary>The make shown on the portal, usually once a machine was bought (perhaps elsewhere).</summary>
    public string? Make { get; set; }

    public DateOnly? AppliedOn { get; set; }

    public string? PortalStatus { get; set; }

    /// <summary>"SMAM" once selected; null while waiting.</summary>
    public string? Scheme { get; set; }

    /// <summary>Selected since an earlier list of the same place; cleared by the first follow-up.</summary>
    public bool NewlySelected { get; set; }

    /// <summary>The import that first brought this row (a big list comes in parts).</summary>
    public Guid FirstImportId { get; set; }

    /// <summary>The last time a list had this application.</summary>
    public DateTimeOffset ListedAt { get; set; }

    public FarmerStep Step { get; set; }

    public DateOnly? NextOn { get; set; }

    public DateOnly? PermitExpiresOn { get; set; }

    public string? LostReason { get; set; }

    public Guid? AssignedToUserId { get; set; }

    /// <summary>E.164; only ever a number the farmer gave the shop.</summary>
    public string? Phone { get; set; }

    public FarmerPermission? PermissionHow { get; set; }

    public DateOnly? PermissionOn { get; set; }

    public bool DoNotContact { get; set; }

    /// <summary>Removed on request: only the scrambled numbers stay, so the next list doesn't bring the farmer back.</summary>
    public bool Erased { get; set; }
}

/// <summary>What happened on a visit or call.</summary>
public sealed class SubsidyFarmerNote : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid FarmerId { get; set; }

    public required string Text { get; set; }

    public DateTimeOffset At { get; set; }

    public Guid? ByUserId { get; set; }
}

/// <summary>The shop's steps before the sale. After it, the step comes from the bill's subsidy record.</summary>
public enum FarmerStep
{
    OnList,
    Visited,
    Contact,
    Quoted,
    Permit,
    Lost,
}

/// <summary>Where a farmer stands, as shown: the shop's step, then the bill's subsidy papers.</summary>
public enum FarmerStage
{
    OnList,
    Visited,
    Contact,
    Quoted,
    Permit,
    Lost,
    Sold,
    Papers,
    Checked,
    Paid,
    ClaimRejected,
}

/// <summary>How the farmer agreed to be called or messaged.</summary>
public enum FarmerPermission
{
    WhatsApp,
    SignedSlip,
    InShop,
    Other,
}

public sealed record FarmerRow(
    string? ReferenceNo, string? RegistrationId, string? Name, string? District, string? Block, string? Panchayat, string? Village, string? Implement, string? Make,
    DateOnly? AppliedOn, string? Scheme, string? Status);

/// <summary>One part of a list. All parts of one upload carry the same <paramref name="ImportId"/>.</summary>
public sealed record FarmerImportRequest(Guid ImportId, IReadOnlyList<FarmerRow>? Rows) : Shops.ILoggedShort
{
    /// <summary>How many, never who: the admin log can't be cleaned, so a farmer erased later must not stay in it.</summary>
    object Shops.ILoggedShort.ForLog => new { ImportId, Farmers = Rows?.Count ?? 0 };
}

public sealed record FarmerImportResult(int Created, int Updated, int NewlySelected, int Erased, IReadOnlyList<string> Problems);

/// <summary>Null fields keep what is there; the Clear flags empty one.</summary>
public sealed record FarmerUpdate(
    FarmerStep? Step = null, DateOnly? NextOn = null, bool ClearNext = false, string? Note = null, string? Phone = null, FarmerPermission? PermissionHow = null,
    bool? DoNotContact = null, DateOnly? PermitExpiresOn = null, bool ClearPermit = false, string? LostReason = null, Guid? AssignedToUserId = null, bool ClearAssigned = false);

public sealed record FarmerBillRequest(string? BillNo);

public sealed record FarmerNoteDto(Guid Id, string Text, DateTimeOffset At, string? By);

public sealed record SubsidyFarmerDto(
    Guid Id, string ReferenceNo, string Name, string? District, string? Block, string? Panchayat, string? Village, string Implement, string? Make, DateOnly? AppliedOn,
    string? PortalStatus, string? Scheme, bool NewlySelected, FarmerStage Stage, DateOnly? NextOn, DateOnly? PermitExpiresOn, string? LostReason, Guid? AssignedToUserId,
    string? AssignedToName, string? Phone, FarmerPermission? PermissionHow, DateOnly? PermissionOn, bool DoNotContact, DateTimeOffset ListedAt, Guid? BillId, string? BillNo,
    IReadOnlyList<string>? OtherMachines = null, IReadOnlyList<FarmerNoteDto>? Notes = null);

public sealed record FarmerPage(IReadOnlyList<SubsidyFarmerDto> Items, int Total);

public sealed record FarmerPlace(string? Block, string? Panchayat, string? Village, int Selected, int Total);

public sealed record FarmerMachine(string Name, int Selected, int Total);

public sealed record FarmerSummary(
    int Selected, int Waiting, int New, int DueToday, int PermitsEnding, int Sold, DateTimeOffset? LastListAt, IReadOnlyList<FarmerMachine> Machines, IReadOnlyList<FarmerPlace> Places);

public static class SubsidyFarmers
{
    internal const int MaxRows = 1000;
    private const int PageSize = 100;

    public static IEndpointRouteBuilder MapSubsidyFarmers(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/subsidy-farmers").WithTags("SubsidyFarmers").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapGet("/summary", SummaryAsync);
        group.MapGet("/{id:guid}", GetAsync);
        group.MapPut("/{id:guid}", UpdateAsync);
        group.MapPost("/{id:guid}/bill", LinkBillAsync);
        group.MapPost("/import", ImportAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapDelete("/{id:guid}", EraseAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    internal static string? Clean(string? text, int max = 80)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        var one = string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        return one.Length <= max ? one : one[..max];
    }

    private static string Scramble(Guid shopId, string number) => "x:" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{shopId}:{number}")));

    private static IQueryable<BillSubsidy> LiveSubsidies(AppDbContext db) =>
        db.BillSubsidies.AsNoTracking().Where(s => s.ApplicationNo != null && db.Bills.Any(b => b.Id == s.BillId && b.CancelledAt == null));

    private static async Task<FarmerPage> ListAsync(
        AppDbContext db, TimeProvider clock, ClaimsPrincipal user, string? selection, string? stage, string? machine, string? block, string? panchayat, string? village,
        string? q, bool? due, bool? mine, int? page, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var live = LiveSubsidies(db);
        var query = db.SubsidyFarmers.AsNoTracking().Where(f => !f.Erased);
        query = selection switch
        {
            "selected" => query.Where(f => f.Scheme != null),
            "waiting" => query.Where(f => f.Scheme == null),
            "new" => query.Where(f => f.NewlySelected),
            _ => query,
        };
        if (FromQuery<FarmerStage>(stage) is { } st)
        {
            var papers = st switch
            {
                FarmerStage.Sold => SubsidyStatus.Applied,
                FarmerStage.Papers => SubsidyStatus.DocumentsUploaded,
                FarmerStage.Checked => SubsidyStatus.Verified,
                FarmerStage.Paid => SubsidyStatus.Paid,
                FarmerStage.ClaimRejected => SubsidyStatus.Rejected,
                _ => (SubsidyStatus?)null,
            };
            if (papers is { } p)
            {
                query = query.Where(f => live.Any(s => s.ApplicationNo == f.ReferenceNo && s.Status == p));
            }
            else
            {
                var step = (FarmerStep)(int)st;
                query = query.Where(f => f.Step == step && !live.Any(s => s.ApplicationNo == f.ReferenceNo));
            }
        }

        if (Clean(machine, 200) is { } m) query = query.Where(f => f.Implement == m);
        if (Clean(block) is { } bl) query = query.Where(f => f.Block == bl);
        if (Clean(panchayat) is { } gp) query = query.Where(f => f.Panchayat == gp);
        if (Clean(village) is { } vi) query = query.Where(f => f.Village == vi);
        if (due == true) query = query.Where(f => f.NextOn != null && f.NextOn <= today && f.Step != FarmerStep.Lost && !live.Any(s => s.ApplicationNo == f.ReferenceNo));
        if (mine == true && user.UserId() is { } me) query = query.Where(f => f.AssignedToUserId == me);
        if (Clean(q) is { } term)
        {
            var like = $"%{term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            query = query.Where(f => EF.Functions.ILike(f.Name, like) || EF.Functions.ILike(f.ReferenceNo, like)
                || (f.Village != null && EF.Functions.ILike(f.Village, like)) || (f.Phone != null && EF.Functions.ILike(f.Phone, like)));
        }

        var total = await query.CountAsync(ct);
        var list = await query.OrderByDescending(f => f.NewlySelected).ThenBy(f => f.PermitExpiresOn == null).ThenBy(f => f.PermitExpiresOn).ThenBy(f => f.Scheme == null)
            .ThenBy(f => f.Panchayat).ThenBy(f => f.Village).ThenBy(f => f.Name).ThenBy(f => f.ReferenceNo)
            .Skip(Math.Clamp(page ?? 0, 0, 10_000) * PageSize).Take(PageSize).ToListAsync(ct);
        return new FarmerPage(await ToDtosAsync(db, list, ct), total);
    }

    private static async Task<List<SubsidyFarmerDto>> ToDtosAsync(AppDbContext db, List<SubsidyFarmer> list, CancellationToken ct)
    {
        var refs = list.Select(f => f.ReferenceNo).ToList();
        var linked = (await LiveSubsidies(db).Where(s => refs.Contains(s.ApplicationNo!))
            .Join(db.Bills, s => s.BillId, b => b.Id, (s, b) => new { s.ApplicationNo, s.Status, s.BillId, s.CreatedAt, b.Prefix, b.FinancialYear, b.Number }).ToListAsync(ct))
            .GroupBy(s => s.ApplicationNo!).ToDictionary(g => g.Key, g => g.OrderByDescending(s => s.CreatedAt).First());
        var userIds = list.Where(f => f.AssignedToUserId != null).Select(f => f.AssignedToUserId!.Value).Distinct().ToList();
        var names = await db.Users.AsNoTracking().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        return list.Select(f =>
        {
            var bill = linked.GetValueOrDefault(f.ReferenceNo);
            var stage = bill?.Status switch
            {
                null => (FarmerStage)(int)f.Step,
                SubsidyStatus.DocumentsUploaded => FarmerStage.Papers,
                SubsidyStatus.Verified => FarmerStage.Checked,
                SubsidyStatus.Paid => FarmerStage.Paid,
                SubsidyStatus.Rejected => FarmerStage.ClaimRejected,
                _ => FarmerStage.Sold,
            };
            return new SubsidyFarmerDto(f.Id, f.ReferenceNo, f.Name, f.District, f.Block, f.Panchayat, f.Village, f.Implement, f.Make, f.AppliedOn, f.PortalStatus, f.Scheme,
                f.NewlySelected, stage, f.NextOn, f.PermitExpiresOn, f.LostReason, f.AssignedToUserId, f.AssignedToUserId is { } a ? names.GetValueOrDefault(a) : null, f.Phone,
                f.PermissionHow, f.PermissionOn, f.DoNotContact, f.ListedAt, bill?.BillId, bill is null ? null : Bill.No(bill.Prefix, bill.FinancialYear, bill.Number));
        }).ToList();
    }

    private static async Task<FarmerSummary> SummaryAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var soon = today.AddDays(3);
        var live = LiveSubsidies(db);
        var all = db.SubsidyFarmers.AsNoTracking().Where(f => !f.Erased);
        var open = all.Where(f => f.Step != FarmerStep.Lost && !live.Any(s => s.ApplicationNo == f.ReferenceNo));
        var machines = await all.GroupBy(f => f.Implement).Select(g => new { g.Key, Selected = g.Count(f => f.Scheme != null), Total = g.Count() }).ToListAsync(ct);
        var places = await all.GroupBy(f => new { f.Block, f.Panchayat, f.Village })
            .Select(g => new { g.Key.Block, g.Key.Panchayat, g.Key.Village, Selected = g.Count(f => f.Scheme != null), Total = g.Count() }).ToListAsync(ct);
        return new FarmerSummary(
            machines.Sum(m => m.Selected), machines.Sum(m => m.Total - m.Selected), await all.CountAsync(f => f.NewlySelected, ct),
            await open.CountAsync(f => f.NextOn != null && f.NextOn <= today, ct),
            await open.CountAsync(f => f.PermitExpiresOn != null && f.PermitExpiresOn >= today && f.PermitExpiresOn <= soon, ct),
            await all.CountAsync(f => live.Any(s => s.ApplicationNo == f.ReferenceNo), ct),
            await all.MaxAsync(f => (DateTimeOffset?)f.ListedAt, ct),
            machines.OrderByDescending(m => m.Selected).ThenByDescending(m => m.Total).Select(m => new FarmerMachine(m.Key, m.Selected, m.Total)).ToList(),
            places.OrderBy(p => p.Block).ThenBy(p => p.Panchayat).ThenBy(p => p.Village).Select(p => new FarmerPlace(p.Block, p.Panchayat, p.Village, p.Selected, p.Total)).ToList());
    }

    private static Task<SubsidyFarmer?> FindAsync(AppDbContext db, Guid id, CancellationToken ct) => db.SubsidyFarmers.SingleOrDefaultAsync(f => f.Id == id && !f.Erased, ct);

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        if (await db.SubsidyFarmers.AsNoTracking().SingleOrDefaultAsync(f => f.Id == id && !f.Erased, ct) is not { } farmer) return TypedResults.NotFound();
        var others = farmer.RegistrationId is { } reg
            ? await db.SubsidyFarmers.AsNoTracking().Where(f => f.RegistrationId == reg && f.Id != id && !f.Erased).OrderBy(f => f.Implement).Select(f => f.Implement).ToListAsync(ct)
            : [];
        var notes = await (from n in db.SubsidyFarmerNotes.AsNoTracking()
                           where n.FarmerId == id
                           join u in db.Users on n.ByUserId equals (Guid?)u.Id into writers
                           from u in writers.DefaultIfEmpty()
                           orderby n.At descending
                           select new FarmerNoteDto(n.Id, n.Text, n.At, u == null ? null : u.FullName)).ToListAsync(ct);
        return TypedResults.Ok((await ToDtosAsync(db, [farmer], ct))[0] with { OtherMachines = others, Notes = notes });
    }

    /// <summary>This farmer's other applications too: a phone number, a permission or "don't contact" is about the person, not one machine.</summary>
    private static async Task<List<SubsidyFarmer>> SamePersonAsync(AppDbContext db, SubsidyFarmer farmer, CancellationToken ct) =>
        farmer.RegistrationId is { } reg ? await db.SubsidyFarmers.Where(f => f.RegistrationId == reg && !f.Erased).ToListAsync(ct) : [farmer];

    private static async Task<IResult> UpdateAsync(Guid id, FarmerUpdate request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await FindAsync(db, id, ct) is not { } farmer) return TypedResults.NotFound();
        var now = clock.GetUtcNow();
        var today = IndiaTime.Today(clock);
        if (request.Note?.Trim() is { Length: > 500 }) return Invalid("Note", "A note is at most 500 letters.");
        if (request.LostReason?.Trim() is { Length: > 120 }) return Invalid("LostReason", "Keep the reason short (120 letters).");
        if (request.NextOn is { } next && (next < today || next > today.AddDays(400))) return Invalid("NextOn", "Pick a day from today on.");
        if (request.PermitExpiresOn is { } ends && (ends < today.AddDays(-60) || ends > today.AddDays(400))) return Invalid("PermitExpiresOn", "Check the last date on the permit.");
        if (request.AssignedToUserId is { } staff && !await db.Memberships.AnyAsync(m => m.UserId == staff && m.IsActive, ct)) return Invalid("AssignedToUserId", "That person isn't in this shop's staff.");

        string? phone = null;
        if (!string.IsNullOrWhiteSpace(request.Phone))
        {
            if (request.DoNotContact ?? farmer.DoNotContact) return Invalid("Phone", "This farmer asked not to be contacted.");
            phone = PhoneNumber.Normalize(request.Phone);
            if (phone is null) return Invalid("Phone", "Enter a valid mobile number.");
            if (request.PermissionHow is null) return Invalid("PermissionHow", "Choose how the farmer agreed to be contacted.");
        }

        if (phone is not null || request.DoNotContact is not null)
        {
            foreach (var f in await SamePersonAsync(db, farmer, ct))
            {
                if (request.DoNotContact is { } stop) f.DoNotContact = stop;
                if (f.DoNotContact)
                {
                    (f.Phone, f.PermissionHow, f.PermissionOn, f.NextOn) = (null, null, null, null);
                }
                else if (phone is not null)
                {
                    (f.Phone, f.PermissionHow, f.PermissionOn) = (phone, request.PermissionHow, today);
                    if (f.Step is FarmerStep.OnList or FarmerStep.Visited) f.Step = FarmerStep.Contact;
                }

                f.UpdatedAt = now;
            }
        }

        if (request.PermitExpiresOn is { } expires)
        {
            farmer.PermitExpiresOn = expires;
            if (farmer.Step != FarmerStep.Lost) farmer.Step = FarmerStep.Permit;
        }
        else if (request.ClearPermit)
        {
            farmer.PermitExpiresOn = null;
        }

        if (request.Step is { } step)
        {
            farmer.Step = step;
            farmer.LostReason = step == FarmerStep.Lost ? Clean(request.LostReason, 120) : null;
            if (step == FarmerStep.Lost) farmer.NextOn = null;
        }

        if (request.ClearNext) farmer.NextOn = null;
        else if (request.NextOn is { } on && farmer.Step != FarmerStep.Lost && !farmer.DoNotContact) farmer.NextOn = on;
        if (request.ClearAssigned) farmer.AssignedToUserId = null;
        else if (request.AssignedToUserId is { } to) farmer.AssignedToUserId = to;
        if (!string.IsNullOrWhiteSpace(request.Note)) db.SubsidyFarmerNotes.Add(new SubsidyFarmerNote { FarmerId = id, Text = request.Note.Trim(), At = now, ByUserId = user.UserId() });

        farmer.NewlySelected = false;
        farmer.UpdatedAt = now;
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, db, ct);
    }

    /// <summary>Sold: marks the bill as this application's subsidy sale. Its papers are then followed on Subsidy sales, and show here.</summary>
    private static async Task<IResult> LinkBillAsync(Guid id, FarmerBillRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await FindAsync(db, id, ct) is not { } farmer) return TypedResults.NotFound();
        if (await LiveSubsidies(db).AnyAsync(s => s.ApplicationNo == farmer.ReferenceNo, ct)) return Invalid("BillNo", "This farmer's machine is already on a bill.");
        var typed = request.BillNo?.Trim() ?? "";
        var named = BillNumbers.Read(typed);
        var number = named?.Number ?? 0;
        if (named is null && !int.TryParse(typed.Split('/')[^1], out number)) return Invalid("BillNo", "Enter the bill number, as printed on the bill.");
        var candidates = await db.Bills.AsNoTracking().Where(b => b.Number == number && b.CancelledAt == null).OrderByDescending(b => b.OccurredAt)
            .Select(b => new { b.Id, b.Prefix, b.FinancialYear, b.Number }).Take(20).ToListAsync(ct);
        var matches = named is { } wanted ? candidates.Where(b => b.Prefix == wanted.Prefix && (wanted.Year is null || b.FinancialYear == wanted.Year)).ToList()
            : typed.Contains('/') ? candidates.Where(b => string.Equals(Bill.No(b.Prefix, b.FinancialYear, b.Number), typed, StringComparison.OrdinalIgnoreCase)).ToList() : candidates;
        if (matches.Count == 0) return Invalid("BillNo", "No bill has that number.");
        if (matches.Count > 1) return Invalid("BillNo", "More than one bill has that number. Enter it in full, as printed.");

        var billId = matches[0].Id;
        var now = clock.GetUtcNow();
        var row = await db.BillSubsidies.SingleOrDefaultAsync(s => s.BillId == billId, ct);
        if (row is { ApplicationNo: not null } && row.ApplicationNo != farmer.ReferenceNo)
        {
            return Invalid("BillNo", "That bill is already for another application. Make one bill for each subsidy machine.");
        }

        if (row is null)
        {
            row = new BillSubsidy { BillId = billId, Scheme = farmer.Scheme ?? "SMAM", Status = SubsidyStatus.Applied, StatusOn = IndiaTime.Today(clock), CreatedAt = now };
            db.BillSubsidies.Add(row);
        }

        row.ApplicationNo = farmer.ReferenceNo;
        row.FarmerName ??= farmer.Name;
        row.UpdatedAt = now;
        (farmer.NextOn, farmer.NewlySelected, farmer.UpdatedAt) = (null, false, now);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, db, ct);
    }

    /// <summary>Removes the farmer on request (every application): details and notes go, only scrambled numbers stay. Bills are kept, as tax law asks.</summary>
    private static async Task<IResult> EraseAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await FindAsync(db, id, ct) is not { } farmer) return TypedResults.NotFound();
        var rows = await SamePersonAsync(db, farmer, ct);
        var ids = rows.Select(f => f.Id).ToList();
        db.SubsidyFarmerNotes.RemoveRange(await db.SubsidyFarmerNotes.Where(n => ids.Contains(n.FarmerId)).ToListAsync(ct));
        foreach (var f in rows)
        {
            f.ReferenceNo = Scramble(f.ShopId, f.ReferenceNo);
            f.RegistrationId = f.RegistrationId is { } reg ? Scramble(f.ShopId, reg) : null;
            (f.Name, f.Implement, f.Erased, f.NewlySelected, f.DoNotContact) = ("", "", true, false, true);
            (f.District, f.Block, f.Panchayat, f.Village, f.Make) = (null, null, null, null, null);
            (f.AppliedOn, f.PortalStatus, f.Scheme, f.NextOn, f.PermitExpiresOn) = (null, null, null, null, null);
            (f.LostReason, f.AssignedToUserId, f.Phone, f.PermissionHow, f.PermissionOn) = (null, null, null, null, null);
            f.UpdatedAt = clock.GetUtcNow();
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>
    /// Adds a downloaded list. Applications are matched by their number: a known one gets the portal's latest details and
    /// keeps the shop's follow-up, so the same list twice adds nothing. One that was waiting and now has a scheme is "new".
    /// </summary>
    private static async Task<IResult> ImportAsync(FarmerImportRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (request.ImportId == Guid.Empty) return Invalid("ImportId", "The app must send an ID for every upload.");
        if (request.Rows is not { Count: > 0 } sent) return Invalid("Rows", "The list is empty.");
        if (sent.Count > MaxRows) return Invalid("Rows", $"Send at most {MaxRows} rows at a time.");
        return TypedResults.Ok(await AddRowsAsync(request.ImportId, sent, db, clock, ct));
    }

    /// <summary>The rows that can be matched later, by application number; the others are named in <paramref name="problems"/>.</summary>
    internal static Dictionary<string, FarmerRow> Usable(IEnumerable<FarmerRow> sent, List<string> problems)
    {
        var rows = new Dictionary<string, FarmerRow>();
        foreach (var row in sent)
        {
            var number = row.ReferenceNo?.Trim() ?? "";
            if (number.Length is < 10 or > 30 || !number.All(char.IsAsciiDigit)) problems.Add($"{Clean(row.Name) ?? "?"}: the application number is not right");
            else if (Clean(row.Name) is null || Clean(row.Implement, 200) is null) problems.Add($"{number}: name or machine is missing");
            else rows[number] = row;
        }
        return rows;
    }

    /// <summary>Adds the rows to the shop <paramref name="db"/> works in (its owner's upload, or its area of the platform's list).</summary>
    internal static async Task<FarmerImportResult> AddRowsAsync(Guid importId, IEnumerable<FarmerRow> sent, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var shopId = db.ShopIdNow;
        var problems = new List<string>();
        var rows = Usable(sent, problems);

        var numbers = rows.Keys.ToList();
        var regs = rows.Values.Select(r => Clean(r.RegistrationId, 30)).OfType<string>().Distinct().ToList();
        var hidden = numbers.Concat(regs).Select(n => Scramble(shopId, n)).ToList();
        var gone = (await db.SubsidyFarmers.AsNoTracking().Where(f => f.Erased && (hidden.Contains(f.ReferenceNo) || (f.RegistrationId != null && hidden.Contains(f.RegistrationId))))
            .Select(f => new { f.ReferenceNo, f.RegistrationId }).ToListAsync(ct)).SelectMany(f => new[] { f.ReferenceNo, f.RegistrationId }).OfType<string>().ToHashSet();
        var have = await db.SubsidyFarmers.Where(f => numbers.Contains(f.ReferenceNo)).ToDictionaryAsync(f => f.ReferenceNo, ct);
        var people = (await db.SubsidyFarmers.AsNoTracking().Where(f => !f.Erased && f.RegistrationId != null && regs.Contains(f.RegistrationId)).ToListAsync(ct))
            .GroupBy(f => f.RegistrationId!).ToDictionary(g => g.Key, g => g.OrderByDescending(f => f.UpdatedAt).First());
        // Panchayats an earlier list already covered: a selected farmer appearing there for the first time is news.
        var known = (await db.SubsidyFarmers.AsNoTracking().Where(f => !f.Erased && f.FirstImportId != importId)
            .Select(f => new { f.District, f.Block, f.Panchayat }).Distinct().ToListAsync(ct)).Select(p => (p.District, p.Block, p.Panchayat)).ToHashSet();

        var now = clock.GetUtcNow();
        int created = 0, updated = 0, fresh = 0, erased = 0;
        foreach (var (number, row) in rows)
        {
            var reg = Clean(row.RegistrationId, 30);
            if (gone.Contains(Scramble(shopId, number)) || (reg is not null && gone.Contains(Scramble(shopId, reg))))
            {
                erased++;
                continue;
            }

            var scheme = Clean(row.Scheme, 40);
            if (!have.TryGetValue(number, out var farmer))
            {
                farmer = new SubsidyFarmer { ReferenceNo = number, Name = "", Implement = "", FirstImportId = importId, CreatedAt = now, UpdatedAt = now };
                if (reg is not null && people.TryGetValue(reg, out var person))
                {
                    (farmer.Phone, farmer.PermissionHow, farmer.PermissionOn) = (person.Phone, person.PermissionHow, person.PermissionOn);
                    (farmer.DoNotContact, farmer.AssignedToUserId) = (person.DoNotContact, person.AssignedToUserId);
                }

                farmer.NewlySelected = scheme is not null && known.Contains((Clean(row.District), Clean(row.Block), Clean(row.Panchayat)));
                db.SubsidyFarmers.Add(farmer);
                created++;
                if (farmer.NewlySelected) fresh++;
            }
            else
            {
                updated++;
                if (farmer.Scheme is null && scheme is not null)
                {
                    farmer.NewlySelected = true;
                    fresh++;
                }
                else if (scheme is null)
                {
                    farmer.NewlySelected = false;
                }
            }

            farmer.RegistrationId = reg ?? farmer.RegistrationId;
            farmer.Name = Clean(row.Name)!;
            farmer.Implement = Clean(row.Implement, 200)!;
            farmer.District = Clean(row.District) ?? farmer.District;
            farmer.Block = Clean(row.Block) ?? farmer.Block;
            farmer.Panchayat = Clean(row.Panchayat) ?? farmer.Panchayat;
            farmer.Village = Clean(row.Village) ?? farmer.Village;
            farmer.Make = Clean(row.Make);
            farmer.AppliedOn = row.AppliedOn ?? farmer.AppliedOn;
            farmer.PortalStatus = Clean(row.Status, 40);
            farmer.Scheme = scheme;
            farmer.ListedAt = now;
        }

        await db.SaveChangesAsync(ct);
        return new FarmerImportResult(created, updated, fresh, erased, problems);
    }
}
