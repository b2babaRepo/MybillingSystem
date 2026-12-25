using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// The prescription a bill was sold on: asked for with Schedule H, H1 and X medicines, but a bill saves without it (empty names: not filled in). H1 sales make up the H1 register
/// (doctor, patient, drug, quantity), which the drug rules ask to keep for three years: bills are never deleted, only cancelled.
/// </summary>
public sealed class BillPrescription : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid BillId { get; set; }

    public required string DoctorName { get; set; }

    public string? DoctorAddress { get; set; }

    public string? DoctorRegNo { get; set; }

    public required string PatientName { get; set; }

    public string? PatientAddress { get; set; }

    public DateOnly? PrescribedOn { get; set; }
}

/// <summary>
/// A photo of the prescription a bill was sold on (the drug rules ask a copy to be kept for Schedule X; it helps for H1
/// too). Patient health data: never public, only the shop's own signed-in people can see it. Kept with the shop's data.
/// </summary>
public sealed class PrescriptionPhoto : ITenantOwned
{
    /// <summary>The bill's id: one photo per bill.</summary>
    public Guid BillId { get; set; }

    public Guid ShopId { get; set; }

    public required string ContentType { get; set; }

    public required byte[] Data { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed record PrescriptionPhotoRequest(string? DataUrl);

public sealed record H1RegisterRow(
    DateTimeOffset SoldAt, string? BillNo, string PatientName, string? PatientAddress, string DoctorName, string? DoctorAddress, string? DoctorRegNo,
    string Medicine, decimal Quantity, string? Batch, bool Cancelled);

/// <summary>One line on a Schedule X drug's page: stock in (from whom, under which licence) or out (to whom, on whose prescription), and what is left.</summary>
public sealed record XRegisterRow(
    DateTimeOffset At, string Kind, decimal In, decimal Out, decimal Balance, string? Ref, string? Supplier, string? SupplierLicence,
    string? Doctor, string? DoctorAddress, string? DoctorRegNo, string? Patient, string? PatientAddress, DateOnly? PrescribedOn, string? Batch, string? Note);

/// <summary>A Schedule X drug's own page in the register (Rule 65: a separate page for each drug).</summary>
public sealed record XRegisterPage(Guid ProductId, string Medicine, decimal Stock, IReadOnlyList<XRegisterRow> Rows);

public static class Prescriptions
{
    public static IEndpointRouteBuilder MapPrescriptions(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/pharmacy/ndps-register", (AppDbContext db, CancellationToken ct) => PagesAsync(db, narcotic: true, ct)).WithTags("Shops").RequireAuthorization(AppPolicies.ShopMember);
        app.MapGet("/api/v1/pharmacy/x-register", (AppDbContext db, CancellationToken ct) => PagesAsync(db, narcotic: false, ct)).WithTags("Shops").RequireAuthorization(AppPolicies.ShopMember);
        app.MapGet("/api/v1/pharmacy/h1-register", RegisterAsync).WithTags("Shops").RequireAuthorization(AppPolicies.ShopMember);
        var photo = app.MapGroup("/api/v1/bills/{id:guid}/prescription-photo").WithTags("Shops").RequireAuthorization(AppPolicies.ShopMember);
        photo.MapPut("", PutPhotoAsync).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(700_000));
        photo.MapGet("", GetPhotoAsync);
        return app;
    }

    /// <summary>Largest photo accepted after the phone has shrunk it: enough to read a prescription.</summary>
    private const int MaxPhotoBytes = 450_000;

    private static async Task<IResult> PutPhotoAsync(Guid id, PrescriptionPhotoRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var parts = request.DataUrl?.Split(',', 2);
        var type = parts is [var head, _] && head.StartsWith("data:", StringComparison.Ordinal) && head.EndsWith(";base64", StringComparison.Ordinal) ? head[5..^7] : null;
        byte[]? data = null;
        try
        {
            data = type is "image/webp" or "image/jpeg" or "image/png" ? Convert.FromBase64String(parts![1]) : null;
        }
        catch (FormatException)
        {
        }

        if (data is not { Length: > 0 and <= MaxPhotoBytes })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["DataUrl"] = ["Send a WebP, JPEG or PNG photo under 450 KB."] });
        }

        if (!await db.Bills.AnyAsync(b => b.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var photo = await db.PrescriptionPhotos.SingleOrDefaultAsync(p => p.BillId == id, ct);
        if (photo is null)
        {
            db.PrescriptionPhotos.Add(new PrescriptionPhoto { BillId = id, ContentType = type!, Data = data, UpdatedAt = clock.GetUtcNow() });
        }
        else
        {
            (photo.ContentType, photo.Data, photo.UpdatedAt) = (type!, data, clock.GetUtcNow());
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> GetPhotoAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        await db.PrescriptionPhotos.AsNoTracking().SingleOrDefaultAsync(p => p.BillId == id, ct) is { } photo
            ? TypedResults.File(photo.Data, photo.ContentType)
            : TypedResults.NotFound();

    /// <summary>
    /// Checks a bill's prescription: none needed without H, H1 or X medicines; otherwise the doctor's and patient's names
    /// (and for H1 and X, the doctor's address too). Returns the record to save, or an error.
    /// </summary>
    /// <summary>
    /// A Schedule X medicine already sold on this same prescription (doctor, patient and date) on a bill still standing:
    /// the drug rules let a Schedule X prescription be dispensed only once. Returns the medicine's name, or null.
    /// </summary>
    public static async Task<string?> AlreadyDispensedAsync(AppDbContext db, BillPrescription rx, IReadOnlyCollection<Guid> scheduleX, CancellationToken ct)
    {
        if (scheduleX.Count == 0 || rx.PrescribedOn is null || rx.DoctorName == "" || rx.PatientName == "") return null;
        var doctor = rx.DoctorName.ToUpper();
        var patient = rx.PatientName.ToUpper();
        return await (from old in db.BillPrescriptions.AsNoTracking()
                      join b in db.Bills.AsNoTracking() on old.BillId equals b.Id
                      join l in db.BillLines.AsNoTracking() on b.Id equals l.BillId
                      where b.CancelledAt == null && old.PrescribedOn == rx.PrescribedOn && old.DoctorName.ToUpper() == doctor && old.PatientName.ToUpper() == patient
                          && l.ProductId != null && scheduleX.Contains(l.ProductId.Value)
                      select l.Name).FirstOrDefaultAsync(ct);
    }

    /// <summary>
    /// What was filled in about the prescription, to keep with the bill. A reminder, not a stop: a bill with a Schedule H, H1 or X
    /// medicine saves with whatever there is, and the register shows the rest as not filled.
    /// </summary>
    public static (BillPrescription? Record, string? Error) Check(PrescriptionRequest? request, IEnumerable<(string Name, DrugSchedule? Schedule)> items, DateOnly today)
    {
        if (request is null)
        {
            return (null, null);
        }

        var doctor = Clean(request.DoctorName, 80);
        var patient = Clean(request.PatientName, 80);
        var scheduled = items.Any(i => i.Schedule is DrugSchedule.H or DrugSchedule.H1 or DrugSchedule.X);
        var filled = scheduled ? doctor.Length > 0 || patient.Length > 0 : doctor.Length > 0 && patient.Length > 0;
        if (!filled)
        {
            return (null, null);
        }

        if (scheduled && request.PrescribedOn > today)
        {
            return (null, "The prescription date can't be in the future.");
        }

        var record = new BillPrescription
        {
            DoctorName = doctor, DoctorAddress = OrNull(Clean(request.DoctorAddress, 200)), DoctorRegNo = OrNull(Clean(request.DoctorRegNo, 40)), PatientName = patient,
            PatientAddress = OrNull(Clean(request.PatientAddress, 200)), PrescribedOn = request.PrescribedOn,
        };
        return (record, null);
    }

    private static string Clean(string? text, int max)
    {
        var kept = (text ?? "").Trim();
        return kept.Length > max ? kept[..max] : kept;
    }

    private static string? OrNull(string text) => text.Length == 0 ? null : text;

    /// <summary>The H1 register for a period (this month by default): every H1 medicine sold, with its prescription (empty when it wasn't filled in on the bill), oldest first.</summary>
    private static async Task<IReadOnlyList<H1RegisterRow>> RegisterAsync(DateOnly? from, DateOnly? to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(IndiaTime.Offset).DateTime);
        var start = from ?? new DateOnly(today.Year, today.Month, 1);
        var end = to ?? today;
        var (startAt, endAt) = (new DateTimeOffset(start.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime(), new DateTimeOffset(end.AddDays(1).ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime());
        var rows = await (from l in db.BillLines.AsNoTracking()
                          join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                          join p in db.Products.AsNoTracking() on l.ProductId equals (Guid?)p.Id
                          where p.Schedule == DrugSchedule.H1 && b.OccurredAt >= startAt && b.OccurredAt < endAt
                          orderby b.OccurredAt, l.LineNo
                          select new { b.Id, b.OccurredAt, b.Prefix, b.FinancialYear, b.Number, b.CancelledAt, l.Name, l.Quantity, l.Batch }).Take(5000).ToListAsync(ct);
        var billIds = rows.Select(r => r.Id).Distinct().ToList();
        var rxs = await db.BillPrescriptions.AsNoTracking().Where(r => billIds.Contains(r.BillId)).ToDictionaryAsync(r => r.BillId, ct);
        var register = new List<H1RegisterRow>(rows.Count);
        foreach (var r in rows)
        {
            var rx = rxs.GetValueOrDefault(r.Id);
            register.Add(new H1RegisterRow(r.OccurredAt, r.Number > 0 ? Bill.No(r.Prefix, r.FinancialYear, r.Number) : null, rx?.PatientName ?? "", rx?.PatientAddress, rx?.DoctorName ?? "",
                rx?.DoctorAddress, rx?.DoctorRegNo, r.Name, r.Quantity, r.Batch, r.CancelledAt != null));
        }

        return register;
    }

    /// <summary>
    /// The Schedule X register: a page per drug, every movement in date order with the running balance. Goods in show
    /// the supplier and its drug licence; sales show the doctor, patient and prescription date.
    /// </summary>
    /// <remarks>The NDPS register (<paramref name="narcotic"/>) is kept the same way, for narcotic and psychotropic medicines.</remarks>
    private static async Task<IReadOnlyList<XRegisterPage>> PagesAsync(AppDbContext db, bool narcotic, CancellationToken ct)
    {
        var drugs = await db.Products.AsNoTracking().Where(p => narcotic ? p.Narcotic : p.Schedule == DrugSchedule.X).OrderBy(p => p.Name).Select(p => new { p.Id, p.Name, p.Stock }).Take(200).ToListAsync(ct);
        var ids = drugs.Select(d => d.Id).ToList();
        var moves = await db.StockMovements.AsNoTracking().Where(m => ids.Contains(m.ProductId)).OrderBy(m => m.OccurredAt).ThenBy(m => m.Id).Take(20_000).ToListAsync(ct);
        var purchaseIds = moves.Where(m => m.RefType == "purchase" && m.RefId != null).Select(m => m.RefId!.Value).Distinct().ToList();
        var purchases = await (from pu in db.Purchases.AsNoTracking() join su in db.Suppliers.AsNoTracking() on pu.SupplierId equals su.Id
                               where purchaseIds.Contains(pu.Id) select new { pu.Id, pu.BillNo, su.Name, su.DrugLicence }).ToDictionaryAsync(x => x.Id, ct);
        var billIds = moves.Where(m => m.BillId != null).Select(m => m.BillId!.Value).Distinct().ToList();
        var bills = await db.Bills.AsNoTracking().Where(b => billIds.Contains(b.Id)).Select(b => new { b.Id, b.Prefix, b.FinancialYear, b.Number }).ToDictionaryAsync(b => b.Id, ct);
        var rxs = await db.BillPrescriptions.AsNoTracking().Where(r => billIds.Contains(r.BillId)).ToDictionaryAsync(r => r.BillId, ct);
        var batches = moves.Where(m => m.BatchId != null).Select(m => m.BatchId!.Value).Distinct().ToList();
        // A sale's batches come from what the bill took from each batch (first expiry first).
        var sold = await (from bs in db.BatchSales.AsNoTracking() join pb in db.ProductBatches.AsNoTracking() on bs.BatchId equals pb.Id
                          where billIds.Contains(bs.BillId) select new { bs.BillId, bs.ProductId, pb.BatchNo }).ToListAsync(ct);
        var soldFrom = sold.GroupBy(x => (x.BillId, x.ProductId)).ToDictionary(g => g.Key, g => string.Join(", ", g.Select(x => x.BatchNo).Distinct()));
        var batchNos = await db.ProductBatches.AsNoTracking().Where(b => batches.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.BatchNo, ct);
        return drugs.Select(d =>
        {
            var balance = 0m;
            var rows = moves.Where(m => m.ProductId == d.Id).Select(m =>
            {
                balance += m.Quantity;
                var pu = m.RefType == "purchase" && m.RefId is { } pid ? purchases.GetValueOrDefault(pid) : null;
                var bill = m.BillId is { } bid ? bills.GetValueOrDefault(bid) : null;
                var rx = m.BillId is { } rid ? rxs.GetValueOrDefault(rid) : null;
                var reference = pu?.BillNo ?? (bill is { Number: > 0 } ? Bill.No(bill.Prefix, bill.FinancialYear, bill.Number) : null);
                return new XRegisterRow(m.OccurredAt, m.Kind.ToString().ToLowerInvariant(), m.Quantity > 0 ? m.Quantity : 0, m.Quantity < 0 ? -m.Quantity : 0, balance, reference,
                    pu?.Name, pu?.DrugLicence, rx?.DoctorName, rx?.DoctorAddress, rx?.DoctorRegNo, rx?.PatientName, rx?.PatientAddress, rx?.PrescribedOn,
                    m.BatchId is { } bt ? batchNos.GetValueOrDefault(bt) : m.BillId is { } sb ? soldFrom.GetValueOrDefault((sb, m.ProductId)) : null, m.Note);
            }).ToList();
            return new XRegisterPage(d.Id, d.Name, d.Stock, rows);
        }).ToList();
    }
}
