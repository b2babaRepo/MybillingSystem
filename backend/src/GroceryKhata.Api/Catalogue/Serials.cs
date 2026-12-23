using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// One unit of a serialised item (a pump, an inverter, a battery) by its serial number, from the day it comes in to the
/// day it is sold. Companies reject warranty claims when the bill and the serial don't match, so the serial is kept on
/// the bill and the warranty runs from the sale date.
/// </summary>
public sealed class ProductSerial : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid ProductId { get; set; }

    public required string SerialNo { get; set; }

    public SerialStatus Status { get; set; }

    public DateOnly ReceivedOn { get; set; }

    /// <summary>Who the unit was bought from, and on which purchase bill: a company's warranty claim asks for both.</summary>
    public Guid? SupplierId { get; set; }

    public Guid? PurchaseId { get; set; }

    public Guid? BillId { get; set; }

    public Guid? CustomerId { get; set; }

    public DateOnly? SoldOn { get; set; }

    public DateOnly? WarrantyUntil { get; set; }

    /// <summary>The warranty card or online registration was done with the company (many ask within days of sale).</summary>
    public bool WarrantyRegistered { get; set; }

    /// <summary>Installed at the customer's; the warranty can run from this day instead of the sale.</summary>
    public DateOnly? InstalledOn { get; set; }

    /// <summary>Handed over to the farmer after the pre-delivery inspection.</summary>
    public DateOnly? DeliveredOn { get; set; }

    /// <summary>The handover checklist ticked, as a JSON array of keys (see <see cref="Serials.DeliveryCheckKeys"/>).</summary>
    public string? DeliveryChecks { get; set; }

    public string? DeliveryNote { get; set; }

    public Guid? DeliveredByUserId { get; set; }

    /// <summary>This machine's own details for the bill, a line each: "Engine no.: 123", "Colour: Green".</summary>
    public string? Details { get; set; }
}

public enum SerialStatus
{
    InStock,
    Sold,

    /// <summary>Faulty: came back from a customer, or found bad in stock. Can't be sold.</summary>
    Defective,

    /// <summary>Sent back to the company (for replacement or credit).</summary>
    ReturnedToSupplier,

    /// <summary>Swapped for a new unit under warranty.</summary>
    Replaced,

    Scrapped,
}

public sealed record SerialDeliveryRequest(IReadOnlyList<string>? Checks, string? Note, DateOnly? DeliveredOn);

public sealed record SerialDetailsRequest(string? Details);

public sealed record SerialReceiveRequest(Guid ProductId, IReadOnlyList<string>? Serials);

public sealed record SerialDto(
    Guid Id, Guid ProductId, string ProductName, string SerialNo, SerialStatus Status, DateOnly ReceivedOn, Guid? BillId, string? BillNo, string? CustomerName,
    DateOnly? SoldOn, DateOnly? WarrantyUntil, bool InWarranty, bool WarrantyRegistered,
    DateOnly? DeliveredOn = null, IReadOnlyList<string>? DeliveryChecks = null, string? DeliveryNote = null,
    // Free services after sale: how many the item gives, how many are done (jobs marked as one), and when the next is due.
    int? FreeServices = null, int FreeServicesDone = 0, int? NextFreeServiceNo = null, DateOnly? NextFreeServiceDue = null, string? CustomerPhone = null,
    // Where the unit came from: the supplier and their bill number.
    string? SupplierName = null, Guid? PurchaseId = null, string? PurchaseBillNo = null, DateOnly? InstalledOn = null, string? Details = null);

/// <summary>A serial search: <see cref="Exact"/> when the number matched as typed; otherwise near matches (same last digits, or O/0 and I/L/1 mixed up).</summary>
public sealed record SerialSearchDto(bool Exact, IReadOnlyList<SerialDto> Items);

/// <summary>A bill line's unit by serial: the counter picks which unit of a serialised item is going out.</summary>
public sealed record BillSerialRequest(Guid ProductId, string? SerialNo);

public static class Serials
{
    public static IEndpointRouteBuilder MapSerials(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/serials").WithTags("Products").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapPost("/receive", ReceiveAsync);
        group.MapGet("/lookup", LookupAsync);
        group.MapPost("/{id:guid}/registered", RegisteredAsync);
        group.MapPost("/{id:guid}/delivery", DeliveryAsync);
        group.MapPost("/{id:guid}/details", DetailsAsync);
        return app;
    }

    /// <summary>The handover checklist for a machine, in order (the app has the same keys).</summary>
    public static readonly string[] DeliveryCheckKeys = ["assembled", "oil", "greased", "blades", "test_run", "pto", "explained", "manual", "photo"];

    /// <summary>When free service <paramref name="k"/> falls due: k spacings after the sale.</summary>
    public static DateOnly FreeServiceDue(DateOnly soldOn, int every, int k) => soldOn.AddDays(k * every);

    private static IReadOnlyList<string>? ReadChecks(string? json)
    {
        if (string.IsNullOrEmpty(json)) return null;
        try
        {
            return System.Text.Json.JsonSerializer.Deserialize<List<string>>(json);
        }
        catch (System.Text.Json.JsonException)
        {
            return null;
        }
    }

    /// <summary>Serial numbers as printed: trimmed, upper-case, no inner spaces.</summary>
    public static string Clean(string serial) => string.Concat(serial.Where(c => !char.IsWhiteSpace(c))).ToUpperInvariant();

    private static async Task<List<SerialDto>> ToDtosAsync(AppDbContext db, IQueryable<ProductSerial> query, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var rows = await query.AsNoTracking().OrderBy(s => s.Status).ThenByDescending(s => s.ReceivedOn).ThenBy(s => s.SerialNo).Take(500).ToListAsync(ct);
        var productIds = rows.Select(r => r.ProductId).Distinct().ToList();
        var products = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => new { p.Name, p.FreeServices, p.FreeServiceEveryDays }, ct);
        var serialIds = rows.Where(r => r.Status == SerialStatus.Sold).Select(r => r.Id).ToList();
        var freeDone = await db.Jobs.AsNoTracking().Where(j => j.ProductSerialId != null && serialIds.Contains(j.ProductSerialId.Value) && j.FreeServiceNo != null && j.Status != Ledger.JobStatus.Cancelled)
            .Select(j => new { Serial = j.ProductSerialId!.Value, No = j.FreeServiceNo!.Value }).ToListAsync(ct);
        var billIds = rows.Where(r => r.BillId != null).Select(r => r.BillId!.Value).ToList();
        var bills = await db.Bills.AsNoTracking().Where(b => billIds.Contains(b.Id)).Select(b => new { b.Id, b.Prefix, b.FinancialYear, b.Number }).ToDictionaryAsync(b => b.Id, b => Ledger.Bill.No(b.Prefix, b.FinancialYear, b.Number), ct);
        var customerIds = rows.Where(r => r.CustomerId != null).Select(r => r.CustomerId!.Value).ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => new { c.Name, c.Phone }, ct);
        var supplierIds = rows.Where(r => r.SupplierId != null).Select(r => r.SupplierId!.Value).Distinct().ToList();
        var suppliers = await db.Suppliers.AsNoTracking().Where(x => supplierIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => x.Name, ct);
        var purchaseIds = rows.Where(r => r.PurchaseId != null).Select(r => r.PurchaseId!.Value).Distinct().ToList();
        var purchases = await db.Purchases.AsNoTracking().Where(x => purchaseIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => x.BillNo, ct);
        return rows.Select(s =>
        {
            var product = products.GetValueOrDefault(s.ProductId);
            int? free = s.Status == SerialStatus.Sold && product?.FreeServices is > 0 and var f ? f : null;
            var done = freeDone.Where(d => d.Serial == s.Id).Select(d => d.No).ToHashSet();
            int? next = free is { } n ? Enumerable.Range(1, n).Cast<int?>().FirstOrDefault(k => !done.Contains(k!.Value)) : null;
            DateOnly? due = next is { } k && s.SoldOn is { } sold && product?.FreeServiceEveryDays is { } every ? FreeServiceDue(sold, every, k) : null;
            return new SerialDto(s.Id, s.ProductId, product?.Name ?? "", s.SerialNo, s.Status, s.ReceivedOn, s.BillId,
                s.BillId is { } b ? bills.GetValueOrDefault(b) : null, s.CustomerId is { } c ? customers.GetValueOrDefault(c)?.Name : null, s.SoldOn, s.WarrantyUntil,
                s.WarrantyUntil is { } until && until >= today, s.WarrantyRegistered, s.DeliveredOn, ReadChecks(s.DeliveryChecks), s.DeliveryNote,
                free, free is null ? 0 : done.Count(k => k <= free), next, due, s.CustomerId is { } cp ? customers.GetValueOrDefault(cp)?.Phone : null,
                s.SupplierId is { } sup ? suppliers.GetValueOrDefault(sup) : null, s.PurchaseId, s.PurchaseId is { } pu ? purchases.GetValueOrDefault(pu) : null, s.InstalledOn, s.Details);
        }).ToList();
    }

    /// <summary>A product's units (or every unit), in stock first.</summary>
    private static async Task<IReadOnlyList<SerialDto>> ListAsync(Guid? productId, string? status, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var query = db.ProductSerials.AsQueryable();
        if (productId is { } p) query = query.Where(s => s.ProductId == p);
        if (FromQuery<SerialStatus>(status) is { } st) query = query.Where(s => s.Status == st);
        return await ToDtosAsync(db, query, clock, ct);
    }

    /// <summary>
    /// Serial numbers of units that came in (from the company's bill, or scanned off the boxes). Doesn't move stock: the
    /// purchase bill or stock entry does that. A serial already known for this item is skipped.
    /// </summary>
    private static async Task<IResult> ReceiveAsync(SerialReceiveRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var product = await db.Products.AsNoTracking().SingleOrDefaultAsync(p => p.Id == request.ProductId && p.IsActive, ct);
        if (product is null) return TypedResults.NotFound();
        if (!product.TracksSerials) return Invalid("ProductId", "Turn on serial numbers for this item first.");
        var serials = (request.Serials ?? []).Select(Clean).Where(s => s.Length > 0).Distinct().ToList();
        if (serials.Count is 0 or > 500) return Invalid("Serials", "Enter 1 to 500 serial numbers.");
        if (serials.Any(s => s.Length > 40)) return Invalid("Serials", "A serial number is at most 40 letters and digits.");
        var known = (await db.ProductSerials.Where(s => s.ProductId == request.ProductId && serials.Contains(s.SerialNo)).Select(s => s.SerialNo).ToListAsync(ct)).ToHashSet();
        var today = IndiaTime.Today(clock);
        db.ProductSerials.AddRange(serials.Where(s => !known.Contains(s)).Select(s => new ProductSerial { ProductId = request.ProductId, SerialNo = s, Status = SerialStatus.InStock, ReceivedOn = today }));
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { added = serials.Count - known.Count, skipped = known.Count });
    }

    /// <summary>Any unit by its serial: what it is, who bought it on which bill, and whether it's still in warranty.</summary>
    /// <remarks>
    /// With <paramref name="search"/> it returns a <see cref="SerialSearchDto"/>: the exact match first; failing that, units
    /// whose serial ends with what was typed (staff read the last digits off a label; 4 or more), and then lookalikes
    /// (O for 0, I or L for 1), up to 10. Hyphens and spaces are ignored on both sides. Without it, exact matches only (404 when none).
    /// </remarks>
    private static async Task<IResult> LookupAsync(string? serial, bool? search, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var s = Key(serial ?? "");
        if (s.Length is 0 or > 40) return Invalid("serial", "Enter the serial number.");
        var exact = await ToDtosAsync(db, db.ProductSerials.Where(x => x.SerialNo.Replace("-", "") == s), clock, ct);
        if (search != true) return exact.Count == 0 ? TypedResults.NotFound() : TypedResults.Ok(exact);
        if (exact.Count > 0) return TypedResults.Ok(new SerialSearchDto(true, exact.Take(10).ToList()));
        if (s.Length < 4) return TypedResults.Ok(new SerialSearchDto(false, []));

        var near = await ToDtosAsync(db, db.ProductSerials.Where(x => x.SerialNo.Replace("-", "").EndsWith(s)), clock, ct);
        if (near.Count == 0)
        {
            var look = Lookalike(s);
            near = await ToDtosAsync(db, db.ProductSerials.Where(x =>
                x.SerialNo.Replace("-", "").Replace("O", "0").Replace("I", "1").Replace("L", "1") == look
                || x.SerialNo.Replace("-", "").Replace("O", "0").Replace("I", "1").Replace("L", "1").EndsWith(look)), clock, ct);
        }

        return TypedResults.Ok(new SerialSearchDto(false, near.Take(10).ToList()));
    }

    /// <summary>A serial as typed, for matching: <see cref="Clean"/>, and no hyphens.</summary>
    public static string Key(string serial) => Clean(serial).Replace("-", "");

    /// <summary>Letters that look like digits read as the digit: O as 0, I and L as 1.</summary>
    public static string Lookalike(string key) => key.Replace('O', '0').Replace('I', '1').Replace('L', '1');

    private static async Task<IResult> RegisteredAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var s = await db.ProductSerials.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (s is null) return TypedResults.NotFound();
        if (s.Status != SerialStatus.Sold) return Invalid("Status", "Register the warranty after the unit is sold.");
        s.WarrantyRegistered = true;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok((await ToDtosAsync(db, db.ProductSerials.Where(x => x.Id == id), clock, ct)).Single());
    }

    /// <summary>A machine's engine and chassis number, colour: what its bill will print. A bill already made keeps what it printed.</summary>
    private static async Task<IResult> DetailsAsync(Guid id, SerialDetailsRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var s = await db.ProductSerials.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (s is null) return TypedResults.NotFound();
        s.Details = BillTexts.Clean(request.Details);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok((await ToDtosAsync(db, db.ProductSerials.Where(x => x.Id == id), clock, ct)).Single());
    }

    /// <summary>The pre-delivery inspection and handover of a sold machine: what was checked, when, and by whom. Saying it again corrects it.</summary>
    private static async Task<IResult> DeliveryAsync(Guid id, SerialDeliveryRequest request, System.Security.Claims.ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var s = await db.ProductSerials.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (s is null) return TypedResults.NotFound();
        if (s.Status != SerialStatus.Sold) return Invalid("Status", "Record the handover after the machine is sold.");
        var checks = (request.Checks ?? []).Select(c => c.Trim().ToLowerInvariant()).Distinct().ToList();
        if (checks.Any(c => !DeliveryCheckKeys.Contains(c))) return Invalid("Checks", "Unknown checklist item.");
        if (request.Note?.Trim().Length > 300) return Invalid("Note", "Keep the note under 300 letters.");
        var today = IndiaTime.Today(clock);
        var on = request.DeliveredOn ?? today;
        if (on > today || (s.SoldOn is { } sold && on < sold)) return Invalid("DeliveredOn", "The handover date is between the sale and today.");
        s.DeliveredOn = on;
        s.DeliveryChecks = System.Text.Json.JsonSerializer.Serialize(DeliveryCheckKeys.Where(checks.Contains).ToList());
        s.DeliveryNote = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        s.DeliveredByUserId = user.UserId();
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok((await ToDtosAsync(db, db.ProductSerials.Where(x => x.Id == id), clock, ct)).Single());
    }

    /// <summary>
    /// Checks a bill's serials before it is saved: every serialised line needs one in-stock serial per unit (whole
    /// units only). Returns an error, or nothing.
    /// </summary>
    public static async Task<string?> CheckAsync(AppDbContext db, IReadOnlyList<BillLine> lines, IReadOnlyDictionary<Guid, Product> products, IReadOnlyList<BillSerialRequest>? serials, CancellationToken ct)
    {
        var picked = (serials ?? []).Where(s => !string.IsNullOrWhiteSpace(s.SerialNo)).Select(s => (s.ProductId, Serial: Clean(s.SerialNo!))).ToList();
        if (picked.Select(p => p.Serial).Distinct().Count() != picked.Count)
        {
            return "The same serial number is on the bill twice.";
        }

        foreach (var g in lines.Where(l => l.ProductId is { } id && products.TryGetValue(id, out var p) && p.TracksSerials).GroupBy(l => l.ProductId!.Value))
        {
            var quantity = g.Sum(l => l.Quantity);
            var name = products[g.Key].Name;
            if (decimal.Truncate(quantity) != quantity) return $"{name}: sold by the unit, so the quantity must be whole.";
            var mine = picked.Where(p => p.ProductId == g.Key).Select(p => p.Serial).ToList();
            if (mine.Count != quantity) return $"{name}: pick {quantity:0} serial number(s), one for each unit going out.";
            var inStock = await db.ProductSerials.CountAsync(s => s.ProductId == g.Key && s.Status == SerialStatus.InStock && mine.Contains(s.SerialNo), ct);
            if (inStock != mine.Count) return $"{name}: a serial number isn't in stock (already sold, or not received).";
        }

        return picked.Any(p => !lines.Any(l => l.ProductId == p.ProductId)) ? "A serial number is for an item that isn't on the bill." : null;
    }

    /// <summary>Marks the bill's serials sold (warranty from today) and writes them on their lines. In the bill's transaction.</summary>
    public static async Task SellAsync(AppDbContext db, Guid billId, Guid? customerId, IReadOnlyList<BillLine> lines, IReadOnlyDictionary<Guid, Product> products, IReadOnlyList<BillSerialRequest>? serials, DateOnly today, CancellationToken ct)
    {
        var picked = (serials ?? []).Where(s => !string.IsNullOrWhiteSpace(s.SerialNo)).Select(s => (s.ProductId, Serial: Clean(s.SerialNo!))).ToList();
        if (picked.Count == 0)
        {
            return;
        }

        var all = picked.Select(p => p.Serial).ToList();
        var units = await db.ProductSerials.Where(s => all.Contains(s.SerialNo) && s.Status == SerialStatus.InStock).ToListAsync(ct);
        foreach (var g in picked.GroupBy(p => p.ProductId))
        {
            var months = products[g.Key].WarrantyMonths;
            var until = months is { } m ? today.AddMonths(m).AddDays(-1) : (DateOnly?)null;
            foreach (var u in units.Where(u => u.ProductId == g.Key && g.Any(p => p.Serial == u.SerialNo)))
            {
                (u.Status, u.BillId, u.CustomerId, u.SoldOn, u.WarrantyUntil) = (SerialStatus.Sold, billId, customerId, today, until);
            }

            var line = lines.First(l => l.ProductId == g.Key);
            var label = string.Join(", ", g.Select(p => p.Serial)) + (until is { } w ? $" · warranty till {w:dd MMM yyyy}" : "");
            line.Batch = (line.Batch is null ? $"S/N {label}" : $"{line.Batch}; S/N {label}") is var text && text.Length > 200 ? text[..199] + "…" : text;
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>A cancelled bill's units go back in stock, their warranty cleared.</summary>
    public static Task RestoreAsync(AppDbContext db, Guid billId, CancellationToken ct) =>
        db.ProductSerials.Where(s => s.BillId == billId).ExecuteUpdateAsync(u => u
            .SetProperty(s => s.Status, SerialStatus.InStock).SetProperty(s => s.BillId, (Guid?)null).SetProperty(s => s.CustomerId, (Guid?)null)
            .SetProperty(s => s.SoldOn, (DateOnly?)null).SetProperty(s => s.WarrantyUntil, (DateOnly?)null).SetProperty(s => s.WarrantyRegistered, false)
            .SetProperty(s => s.DeliveredOn, (DateOnly?)null).SetProperty(s => s.DeliveryChecks, (string?)null).SetProperty(s => s.DeliveryNote, (string?)null)
            .SetProperty(s => s.DeliveredByUserId, (Guid?)null), ct);
}
