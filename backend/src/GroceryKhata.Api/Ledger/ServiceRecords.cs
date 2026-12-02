using System.Security.Claims;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>Something that happened to one machine outside a bill or job: its status changed, or it was installed.</summary>
public sealed class SerialEvent : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid ProductSerialId { get; set; }

    public DateTimeOffset At { get; set; }

    /// <summary>"status" or "installed".</summary>
    public required string Kind { get; set; }

    public required string Detail { get; set; }

    public Guid ByUserId { get; set; }
}

/// <summary>How a warranty claim at the counter was decided after the checks.</summary>
public enum IntakeDecision
{
    Warranty,
    Void,
    Chargeable,
}

/// <summary>
/// The checks made when a machine comes in for repair under warranty: the seal and serial sticker, any damage, whether
/// the person is the buyer on the bill, photos, and the decision with its reason. A refusal has to stand up later
/// (misuse or tampering is the seller's defence under the Consumer Protection Act 2019), so all of it is kept.
/// </summary>
public sealed class JobIntake : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid JobId { get; set; }

    public bool? SealIntact { get; set; }

    public bool? StickerIntact { get; set; }

    public bool PhysicalDamage { get; set; }

    public bool LiquidDamage { get; set; }

    /// <summary>Burn marks or a blown board: a power surge.</summary>
    public bool BurnMarks { get; set; }

    /// <summary>Opened or repaired somewhere else.</summary>
    public bool OpenedElsewhere { get; set; }

    public string? Note { get; set; }

    /// <summary>The phone the person bringing it gave, and whether it is the buyer's on the bill.</summary>
    public string? BroughtByPhone { get; set; }

    public bool? BuyerMatched { get; set; }

    public IntakeDecision? Decision { get; set; }

    public string? DecisionReason { get; set; }

    public DateTimeOffset? DecidedAt { get; set; }

    public Guid? DecidedByUserId { get; set; }

    public List<JobIntakePhoto> Photos { get; set; } = [];
}

/// <summary>A photo taken when the machine came in (the seal, the sticker, any damage), shrunk on the phone.</summary>
public sealed class JobIntakePhoto : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid IntakeId { get; set; }

    public required string ContentType { get; set; }

    public required byte[] Data { get; set; }
}

/// <summary>Where an old part taken out on a repair has got to.</summary>
public enum OldPartStatus
{
    None,
    Kept,
    AwaitingReturn,
    SentToCompany,
    CreditReceived,
    Scrapped,
}

public sealed record SerialStatusRequest(SerialStatus Status, string? Note);

public sealed record SerialInstalledRequest(DateOnly InstalledOn, bool StartWarranty = true);

public sealed record IntakeRequest(bool? SealIntact, bool? StickerIntact, bool PhysicalDamage, bool LiquidDamage, bool BurnMarks, bool OpenedElsewhere, string? Note,
    string? BroughtByPhone, IntakeDecision? Decision, string? DecisionReason);

public sealed record IntakePhotoRequest(string? DataUrl);

/// <param name="Suggested">What the checks point to; staff confirm it as <see cref="Decision"/>.</param>
/// <param name="Reasons">Why: out of warranty, not sold by this shop, seal broken…</param>
public sealed record IntakeDto(
    bool? SealIntact, bool? StickerIntact, bool PhysicalDamage, bool LiquidDamage, bool BurnMarks, bool OpenedElsewhere, string? Note, string? BroughtByPhone, bool? BuyerMatched,
    IntakeDecision Suggested, IReadOnlyList<string> Reasons, IntakeDecision? Decision, string? DecisionReason, DateTimeOffset? DecidedAt,
    IReadOnlyList<IntakePhotoDto> Photos, string? SoldTo, DateOnly? WarrantyUntil);

public sealed record IntakePhotoDto(Guid Id, string DataUrl);

public sealed record OldPartRequest(OldPartStatus Status);

public sealed record OldPartDto(Guid EntryId, Guid JobId, int JobNumber, string Part, string? OldPartSerial, string? NewPartSerial, OldPartStatus Status, DateTimeOffset OccurredAt, string? MachineSerial);

/// <summary>One line of a machine's history, newest last.</summary>
public sealed record HistoryItem(DateTimeOffset At, string Kind, string Title, string? Detail, Guid? RefId);

public static class ServiceRecords
{
    public const int MaxPhotos = 4;
    private const int MaxPhotoBytes = 150_000;

    public static IEndpointRouteBuilder MapServiceRecords(this IEndpointRouteBuilder app)
    {
        var serials = app.MapGroup("/api/v1/serials/{id:guid}").WithTags("Products").RequireAuthorization(AppPolicies.ShopMember);
        serials.MapPost("/status", StatusAsync);
        serials.MapPost("/installed", InstalledAsync);
        serials.MapGet("/history", HistoryAsync);

        var jobs = app.MapGroup("/api/v1/jobs").WithTags("Jobs").RequireAuthorization(AppPolicies.ShopMember);
        jobs.MapGet("/{id:guid}/intake", GetIntakeAsync);
        jobs.MapPut("/{id:guid}/intake", SaveIntakeAsync);
        jobs.MapPost("/{id:guid}/intake/photos", AddPhotoAsync);
        jobs.MapDelete("/{id:guid}/intake/photos/{photoId:guid}", RemovePhotoAsync);
        jobs.MapPost("/{id:guid}/parts/{entryId:guid}/old-part", OldPartAsync);
        jobs.MapGet("/old-parts", OldPartsAsync);
        return app;
    }

    // ---- Machine statuses and installation ----

    /// <summary>
    /// A machine's own state beyond in stock and sold: faulty (defective), sent back to the company, swapped for a new
    /// one (replaced), or scrapped. A sold one can't be put back in stock this way (a return does that).
    /// </summary>
    private static async Task<IResult> StatusAsync(Guid id, SerialStatusRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var unit = await db.ProductSerials.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (unit is null) return TypedResults.NotFound();
        if (request.Status is SerialStatus.Sold or SerialStatus.InStock && request.Status != unit.Status)
        {
            return Invalid("Status", "In stock and sold are set by purchases, bills and returns.");
        }

        var note = Text(request.Note, 200);
        if (request.Status != SerialStatus.InStock && request.Status != SerialStatus.Sold && note is null)
        {
            return Invalid("Note", "Write why (what is wrong, or the company's docket number).");
        }

        var was = unit.Status;
        unit.Status = request.Status;
        db.SerialEvents.Add(new SerialEvent { ProductSerialId = id, At = clock.GetUtcNow(), Kind = "status", Detail = $"{was} → {request.Status}{(note is null ? "" : $": {note}")}", ByUserId = user.UserId()!.Value });
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>The day the machine was installed at the customer's; many companies run the warranty from it.</summary>
    private static async Task<IResult> InstalledAsync(Guid id, SerialInstalledRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var unit = await db.ProductSerials.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (unit is null) return TypedResults.NotFound();
        if (unit.SoldOn is not { } sold) return Invalid("InstalledOn", "Sell the machine first.");
        var today = IndiaTime.Today(clock);
        if (request.InstalledOn < sold || request.InstalledOn > today) return Invalid("InstalledOn", "The installation day is between the sale and today.");
        unit.InstalledOn = request.InstalledOn;
        var months = await db.Products.AsNoTracking().Where(p => p.Id == unit.ProductId).Select(p => p.WarrantyMonths).SingleOrDefaultAsync(ct);
        if (request.StartWarranty && months is { } m)
        {
            unit.WarrantyUntil = request.InstalledOn.AddMonths(m).AddDays(-1);
        }

        db.SerialEvents.Add(new SerialEvent
        {
            ProductSerialId = id, At = clock.GetUtcNow(), Kind = "installed", ByUserId = user.UserId()!.Value,
            Detail = $"Installed {request.InstalledOn:dd MMM yyyy}" + (request.StartWarranty && unit.WarrantyUntil is { } w ? $"; warranty till {w:dd MMM yyyy}" : ""),
        });
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>Everything that happened to one machine: bought, sold, installed, delivered, each repair with its parts, claims, status changes.</summary>
    private static async Task<IResult> HistoryAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var unit = await db.ProductSerials.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (unit is null) return TypedResults.NotFound();
        var items = new List<HistoryItem>();
        var start = new DateTimeOffset(unit.ReceivedOn.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset);
        var supplier = unit.SupplierId is { } sid ? await db.Suppliers.AsNoTracking().Where(x => x.Id == sid).Select(x => x.Name).SingleOrDefaultAsync(ct) : null;
        var purchaseNo = unit.PurchaseId is { } pid ? await db.Purchases.AsNoTracking().Where(x => x.Id == pid).Select(x => x.BillNo).SingleOrDefaultAsync(ct) : null;
        items.Add(new(start, "received", supplier is null ? "Came into stock" : $"Bought from {supplier}", purchaseNo is null ? null : $"Bill {purchaseNo}", unit.PurchaseId));
        if (unit.BillId is { } billId && unit.SoldOn is { } soldOn)
        {
            var bill = await db.Bills.AsNoTracking().Where(b => b.Id == billId).Select(b => new { b.Prefix, b.FinancialYear, b.Number, b.CustomerId, b.OccurredAt }).SingleOrDefaultAsync(ct);
            var customer = unit.CustomerId is { } c ? await db.Customers.AsNoTracking().Where(x => x.Id == c).Select(x => x.Name).SingleOrDefaultAsync(ct) : null;
            // The bill's own time when we have it, so a machine sold and installed the same morning reads in that order.
            var soldAt = bill is not null && DateOnly.FromDateTime(bill.OccurredAt.ToOffset(IndiaTime.Offset).DateTime) == soldOn
                ? bill.OccurredAt : new DateTimeOffset(soldOn.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).AddHours(12);
            items.Add(new(soldAt, "sold", customer is null ? "Sold" : $"Sold to {customer}",
                (bill is null ? "" : $"Bill {Bill.No(bill.Prefix, bill.FinancialYear, bill.Number)}") + (unit.WarrantyUntil is { } w ? $" · warranty till {w:dd MMM yyyy}" : ""), billId));
        }

        if (unit.DeliveredOn is { } delivered)
        {
            items.Add(new(new DateTimeOffset(delivered.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).AddHours(13), "delivered", "Handed over", unit.DeliveryNote, null));
        }

        foreach (var e in await db.SerialEvents.AsNoTracking().Where(e => e.ProductSerialId == id).ToListAsync(ct))
        {
            items.Add(new(e.At, e.Kind, e.Kind == "installed" ? "Installed" : "Status changed", e.Detail, null));
        }

        var jobs = await db.Jobs.AsNoTracking().Where(j => j.ProductSerialId == id || (j.ProductSerialId == null && j.SerialNo == unit.SerialNo)).ToListAsync(ct);
        var jobIds = jobs.Select(j => j.Id).ToList();
        var parts = await db.JobEntries.AsNoTracking().Where(e => jobIds.Contains(e.JobId) && e.Kind == JobEntryKind.Material).ToListAsync(ct);
        var intakes = await db.JobIntakes.AsNoTracking().Where(i => jobIds.Contains(i.JobId)).ToDictionaryAsync(i => i.JobId, ct);
        foreach (var j in jobs)
        {
            var decided = intakes.GetValueOrDefault(j.Id) is { Decision: { } d } intake ? $" · claim: {d}{(intake.DecisionReason is null ? "" : $" ({intake.DecisionReason})")}" : "";
            var used = parts.Where(p => p.JobId == j.Id).Select(p => p.Description + (p.NewPartSerial is null ? "" : $" S/N {p.NewPartSerial}") + (p.OldPartSerial is null ? "" : $" (old {p.OldPartSerial})")).ToList();
            items.Add(new(j.CreatedAt, "job", $"Job #{j.Number}: {j.Title}", (j.Complaint ?? "") + decided + (used.Count > 0 ? $" · parts: {string.Join(", ", used)}" : ""), j.Id));
        }

        foreach (var c in await db.WarrantyClaims.AsNoTracking().Where(c => c.ProductSerialId == id).ToListAsync(ct))
        {
            var state = c.SettledAt is null ? "open" : c.CreditAmount is > 0 ? $"credited ₹{c.CreditAmount:0}" : $"rejected{(c.RejectReason is null ? "" : $": {c.RejectReason}")}";
            items.Add(new(c.RaisedAt, "claim", $"Claim #{c.Number} on the company", $"{c.Description} · {state}", c.Id));
        }

        return TypedResults.Ok(items.OrderBy(i => i.At).ToList());
    }

    // ---- Warranty claim intake ----

    private static async Task<IResult> GetIntakeAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var job = await db.Jobs.AsNoTracking().SingleOrDefaultAsync(j => j.Id == id, ct);
        if (job is null) return TypedResults.NotFound();
        var intake = await db.JobIntakes.AsNoTracking().Include(i => i.Photos).SingleOrDefaultAsync(i => i.JobId == id, ct);
        return TypedResults.Ok(await DtoAsync(db, job, intake, clock, ct));
    }

    /// <summary>What the checks point to, and why. A machine this shop didn't sell, or past its warranty, isn't covered; any sign of misuse voids it.</summary>
    private static async Task<IntakeDto> DtoAsync(AppDbContext db, Job job, JobIntake? i, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var unit = job.ProductSerialId is { } sid ? await db.ProductSerials.AsNoTracking().SingleOrDefaultAsync(s => s.Id == sid, ct) : null;
        var soldTo = unit?.CustomerId is { } c ? await db.Customers.AsNoTracking().Where(x => x.Id == c).Select(x => x.Name).SingleOrDefaultAsync(ct) : null;
        var reasons = new List<string>();
        var suggested = IntakeDecision.Warranty;
        if (unit?.SoldOn is null) { reasons.Add("Not sold by this shop: check the customer's own bill"); suggested = IntakeDecision.Chargeable; }
        else if (unit.WarrantyUntil is not { } until || until < today) { reasons.Add(unit.WarrantyUntil is { } w ? $"Warranty ended {w:dd MMM yyyy}" : "No warranty on this item"); suggested = IntakeDecision.Chargeable; }

        if (i is not null)
        {
            var voids = new List<string>();
            if (i.SealIntact == false) voids.Add("seal broken");
            if (i.StickerIntact == false) voids.Add("serial sticker removed or changed");
            if (i.PhysicalDamage) voids.Add("physical damage");
            if (i.LiquidDamage) voids.Add("liquid inside");
            if (i.BurnMarks) voids.Add("burn marks (power surge)");
            if (i.OpenedElsewhere) voids.Add("opened or repaired elsewhere");
            if (voids.Count > 0 && suggested == IntakeDecision.Warranty) suggested = IntakeDecision.Void;
            if (voids.Count > 0) reasons.Add("Voids the warranty: " + string.Join(", ", voids));
            if (i.BuyerMatched == false) reasons.Add("The phone given is not the buyer's on the bill");
        }

        if (reasons.Count == 0) reasons.Add("Sold here, in warranty, no sign of misuse");
        return i is null
            ? new(null, null, false, false, false, false, null, null, null, suggested, reasons, null, null, null, [], soldTo, unit?.WarrantyUntil)
            : new(i.SealIntact, i.StickerIntact, i.PhysicalDamage, i.LiquidDamage, i.BurnMarks, i.OpenedElsewhere, i.Note, i.BroughtByPhone, i.BuyerMatched, suggested, reasons,
                i.Decision, i.DecisionReason, i.DecidedAt, i.Photos.Select(p => new IntakePhotoDto(p.Id, $"data:{p.ContentType};base64,{Convert.ToBase64String(p.Data)}")).ToList(),
                soldTo, unit?.WarrantyUntil);
    }

    /// <summary>
    /// Saves the checks and, when given, the decision. Refusing (void) needs a reason. A decision sets whether the job is
    /// under warranty, so a void or chargeable claim is billed.
    /// </summary>
    private static async Task<IResult> SaveIntakeAsync(Guid id, IntakeRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var job = await db.Jobs.SingleOrDefaultAsync(j => j.Id == id, ct);
        if (job is null) return TypedResults.NotFound();
        var reason = Text(request.DecisionReason, 200);
        if (request.Decision == IntakeDecision.Void && reason is null) return Invalid("DecisionReason", "Write why the warranty is refused (the customer can ask).");
        var phone = PhoneNumber.Normalize(request.BroughtByPhone);
        if (!string.IsNullOrWhiteSpace(request.BroughtByPhone) && phone is null) return Invalid("BroughtByPhone", "Write the 10-digit mobile number.");

        var intake = await db.JobIntakes.Include(i => i.Photos).SingleOrDefaultAsync(i => i.JobId == id, ct);
        if (intake is null) db.JobIntakes.Add(intake = new JobIntake { JobId = id });
        (intake.SealIntact, intake.StickerIntact, intake.PhysicalDamage, intake.LiquidDamage, intake.BurnMarks, intake.OpenedElsewhere, intake.Note) =
            (request.SealIntact, request.StickerIntact, request.PhysicalDamage, request.LiquidDamage, request.BurnMarks, request.OpenedElsewhere, Text(request.Note, 300));

        // Is the person bringing it the buyer? Their phone against the customer's on the sale bill.
        intake.BroughtByPhone = phone;
        var unit = job.ProductSerialId is { } sid ? await db.ProductSerials.AsNoTracking().SingleOrDefaultAsync(s => s.Id == sid, ct) : null;
        var buyerPhone = unit?.CustomerId is { } c ? PhoneNumber.Normalize(await db.Customers.AsNoTracking().Where(x => x.Id == c).Select(x => x.Phone).SingleOrDefaultAsync(ct)) : null;
        intake.BuyerMatched = phone is null || buyerPhone is null ? null : phone == buyerPhone;

        if (request.Decision is { } decision)
        {
            (intake.Decision, intake.DecisionReason, intake.DecidedAt, intake.DecidedByUserId) = (decision, reason, clock.GetUtcNow(), user.UserId());
            job.InWarranty = decision == IntakeDecision.Warranty;
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await DtoAsync(db, job, intake, clock, ct));
    }

    private static async Task<IResult> AddPhotoAsync(Guid id, IntakePhotoRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var job = await db.Jobs.AsNoTracking().SingleOrDefaultAsync(j => j.Id == id, ct);
        if (job is null) return TypedResults.NotFound();
        if (Photos.Decode(request.DataUrl, MaxPhotoBytes) is not { } photo) return Invalid("DataUrl", "Send a WebP, JPEG or PNG photo under 150 KB.");
        var intake = await db.JobIntakes.Include(i => i.Photos).SingleOrDefaultAsync(i => i.JobId == id, ct);
        if (intake is null) db.JobIntakes.Add(intake = new JobIntake { JobId = id });
        if (intake.Photos.Count >= MaxPhotos) return Invalid("DataUrl", $"Up to {MaxPhotos} photos.");
        // Added as a new row of its own (its id is made here, so adding it through the list would look like an update).
        db.JobIntakePhotos.Add(new JobIntakePhoto { IntakeId = intake.Id, ContentType = photo.ContentType, Data = photo.Data });
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await DtoAsync(db, job, intake, clock, ct));
    }

    private static async Task<IResult> RemovePhotoAsync(Guid id, Guid photoId, AppDbContext db, CancellationToken ct)
    {
        var intakeId = await db.JobIntakes.AsNoTracking().Where(i => i.JobId == id).Select(i => (Guid?)i.Id).SingleOrDefaultAsync(ct);
        if (intakeId is null) return TypedResults.NotFound();
        await db.JobIntakePhotos.Where(p => p.Id == photoId && p.IntakeId == intakeId).ExecuteDeleteAsync(ct);
        return TypedResults.NoContent();
    }

    // ---- Old parts ----

    private static async Task<IResult> OldPartAsync(Guid id, Guid entryId, OldPartRequest request, AppDbContext db, CancellationToken ct)
    {
        var entry = await db.JobEntries.SingleOrDefaultAsync(e => e.Id == entryId && e.JobId == id && e.Kind == JobEntryKind.Material, ct);
        if (entry is null) return TypedResults.NotFound();
        entry.OldPartStatus = request.Status;
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>Old parts taken out on repairs that still have to go back to the company, or are on their way.</summary>
    private static async Task<IReadOnlyList<OldPartDto>> OldPartsAsync(AppDbContext db, CancellationToken ct) =>
        await (from e in db.JobEntries.AsNoTracking()
               join j in db.Jobs.AsNoTracking() on e.JobId equals j.Id
               where e.Kind == JobEntryKind.Material && (e.OldPartStatus == OldPartStatus.AwaitingReturn || e.OldPartStatus == OldPartStatus.SentToCompany)
               orderby e.OccurredAt
               select new OldPartDto(e.Id, j.Id, j.Number, e.Description, e.OldPartSerial, e.NewPartSerial, e.OldPartStatus, e.OccurredAt, j.SerialNo)).ToListAsync(ct);

    private static string? Text(string? value, int max) => string.IsNullOrWhiteSpace(value) ? null : value.Trim()[..Math.Min(value.Trim().Length, max)];
}
