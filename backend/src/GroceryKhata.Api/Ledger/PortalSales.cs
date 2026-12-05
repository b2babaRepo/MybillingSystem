using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A company's portal, as the shop set it up: where it is, and the header values that are the same on every sale
/// (they have no source in our bills). <see cref="PoLabel"/> and <see cref="PoDateLabel"/> name the shop's own bill
/// fields that hold the customer's PO number and date. The dispatch modes turn our way of sending into the portal's
/// word (Road, Courier, Air, Sea). <see cref="Remarks"/> may hold {bill}, {date} and {customer}.
/// </summary>
public sealed record PortalSettings(
    string? Url = null, string? Kind = null, string? SalesPerson = null, string? Terms = null, string? PoLabel = null, string? PoDateLabel = null, string? Remarks = null,
    string? PickupMode = null, string? OwnDeliveryMode = null, string? TransportMode = null, string? OrderTo = null, string? OrderType = null, string? OrderPlType = null)
{
    public const string EbizWiz = "ebizwiz";

    /// <summary>What a company starts with: eBizWiz, the PO in a bill field called "PO no.", our bill number in Remarks.</summary>
    public static readonly PortalSettings Defaults = new(Kind: EbizWiz, PoLabel: "PO no.", PoDateLabel: "PO date", Remarks: "Our bill {bill}", OwnDeliveryMode: "Road", TransportMode: "Road");

    public static PortalSettings Read(string? json) => json is null ? Defaults : JsonSerializer.Deserialize<PortalSettings>(json, Json) ?? Defaults;

    public string? ModeFor(DispatchMode mode) => mode switch
    {
        DispatchMode.Pickup => PickupMode,
        DispatchMode.OwnDelivery => OwnDeliveryMode,
        _ => TransportMode,
    };

    internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
}

/// <summary>
/// One line as the portal wants it: in the portal's unit (5 cans of a 2-can case are 2.5 cases, at the case rate),
/// rate before GST, net of goods already taken back. <see cref="TaxSet"/>: the portal's tax choice, "S &amp; C GST 18% HSN 34029051"
/// (in the state) or "IGST 18% HSN …" (to another state).
/// </summary>
public sealed record PortalSaleLineDto(int LineNo, Guid ProductId, string? ItemCode, string ItemName, string? Hsn, decimal? GstRate, string TaxSet, string? Uom, decimal Quantity,
    decimal Rate, decimal Taxable, decimal Gst, decimal Total, decimal ReturnedQuantity, string? Batch);

/// <summary>
/// One invoice ready (or not) for the portal: the party as the portal knows it, the header values, the lines.
/// <see cref="Problems"/>: why it can't go yet — noParty (a walk-in bill), notLinked, notApproved, noCode or noUnit (an
/// item without the company's code or the portal's unit). An empty list means the helper can fill it.
/// <see cref="SalesType"/>: Fresh, Against Order Received (made from a sale order) or Against Unbilled Challans.
/// </summary>
public sealed record PortalSaleDto(
    Guid BillId, string BillNo, DateOnly BillDate, string SalesType, Guid? CustomerId, string? Customer, string? PortalParty, string? PortalPartyCode, string? PartyGstin,
    string? PoNo, string? PoDate, string? DispatchMode, string? DispatchThrough, string? LrNo, DateOnly? LrDate, string? VehicleNo, string? SalesPerson, string? Terms,
    string? Remarks, decimal Taxable, decimal Gst, decimal CompanyTotal, string Status, string? PortalTrnNo, IReadOnlyList<string> Problems, IReadOnlyList<PortalSaleLineDto> Lines);

/// <summary>The month's sales for the portal: <see cref="Ready"/> to fill now, <see cref="Blocked"/> with the reason each can't go yet.</summary>
public sealed record PortalSalesDto(PortalSettings Settings, IReadOnlyList<PortalSaleDto> Ready, IReadOnlyList<PortalSaleDto> Blocked);

public static class PortalSales
{
    public const string Fresh = "Fresh";
    public const string AgainstOrder = "Against Order Received";
    public const string AgainstChallan = "Against Unbilled Challans";

    private const int MaxText = 200;

    public static IEndpointRouteBuilder MapPortalSales(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/{id:guid}").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/portal-settings", GetSettingsAsync);
        group.MapPut("/portal-settings", SetSettingsAsync);
        group.MapGet("/portal-sales", ListAsync);
        group.MapPut("/portal-sales/{billId:guid}", (Guid id, Guid billId, PortalBillRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct) =>
            CompanyBillReports.SaveAsync(db, id, billId, r, user, clock, ct));
        return app;
    }

    private static async Task<IResult> GetSettingsAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var supplier = await db.Suppliers.AsNoTracking().Where(s => s.Id == id).Select(s => new { s.PortalSettings }).SingleOrDefaultAsync(ct);
        return supplier is null ? TypedResults.NotFound() : TypedResults.Ok(PortalSettings.Read(supplier.PortalSettings));
    }

    private static async Task<IResult> SetSettingsAsync(Guid id, PortalSettings r, AppDbContext db, CancellationToken ct)
    {
        static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
        var settings = new PortalSettings(Clean(r.Url), Clean(r.Kind)?.ToLowerInvariant() ?? PortalSettings.EbizWiz, Clean(r.SalesPerson), Clean(r.Terms), Clean(r.PoLabel),
            Clean(r.PoDateLabel), Clean(r.Remarks), Clean(r.PickupMode), Clean(r.OwnDeliveryMode), Clean(r.TransportMode),
            Clean(r.OrderTo), Clean(r.OrderType), Clean(r.OrderPlType));
        if (settings.Url is { } url && (url.Length > MaxText || !Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps))
        {
            return Invalid("Url", "Enter the portal's full address, starting https://");
        }

        if (settings.Kind != PortalSettings.EbizWiz)
        {
            return Invalid("Kind", "Only eBizWiz portals can be filled for now.");
        }

        string?[] shortOnes = [settings.SalesPerson, settings.PoLabel, settings.PoDateLabel, settings.PickupMode, settings.OwnDeliveryMode, settings.TransportMode, settings.OrderTo, settings.OrderType,
            settings.OrderPlType];
        if (shortOnes.Any(x => x is { Length: > 60 }) || settings.Terms is { Length: > MaxText } || settings.Remarks is { Length: > MaxText })
        {
            return Invalid("Terms", "Keep names to 60 letters, and the terms and remarks to 200.");
        }

        var supplier = await db.Suppliers.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (supplier is null)
        {
            return TypedResults.NotFound();
        }

        supplier.PortalSettings = JsonSerializer.Serialize(settings, PortalSettings.Json);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(settings);
    }

    /// <summary>
    /// Every bill in the dates with this company's items, as invoices for the portal. Cancelled bills are left out;
    /// <paramref name="status"/> "pending" keeps only those not yet reported or skipped (failed and half-filled ones stay).
    /// </summary>
    internal static async Task<IResult> ListAsync(Guid id, DateOnly from, DateOnly to, string? status, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().Where(s => s.Id == id).Select(s => new { s.PortalSettings }).SingleOrDefaultAsync(ct);
        if (company is null)
        {
            return TypedResults.NotFound();
        }

        if (CompanyClaims.PeriodProblem(from, to, IndiaTime.Today(clock)) is { } problem)
        {
            return problem;
        }

        var onlyOpen = status?.Trim().ToLowerInvariant() switch
        {
            null or "" or "all" => false,
            CompanyBillReport.Pending => true,
            _ => (bool?)null,
        };
        if (onlyOpen is null)
        {
            return Invalid("Status", "Pick pending or all.");
        }

        var settings = PortalSettings.Read(company.PortalSettings);
        var items = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == id && (s.Dp != null || s.ListPrice != null))
            .ToDictionaryAsync(s => s.ProductId, s => new { s.SupplierCode, s.PortalUom, s.PortalFactor }, ct);
        var ids = items.Keys.ToList();
        var (start, end) = (IndiaTime.Day(from).Start, IndiaTime.Day(to).End);
        var bills = await db.Bills.AsNoTracking().Include(b => b.Lines)
            .Where(b => b.CancelledAt == null && b.OccurredAt >= start && b.OccurredAt < end && b.Lines.Any(l => l.ProductId != null && ids.Contains(l.ProductId.Value)))
            .OrderBy(b => b.OccurredAt).ThenBy(b => b.Number)
            .ToListAsync(ct);
        var billIds = bills.Select(b => b.Id).ToList();
        var marks = await db.CompanyBillReports.AsNoTracking().Where(r => r.SupplierId == id && billIds.Contains(r.BillId)).ToDictionaryAsync(r => r.BillId, ct);
        if (onlyOpen == true)
        {
            bills = bills.Where(b => marks.GetValueOrDefault(b.Id)?.Status is null or CompanyBillReport.Failed or CompanyBillReport.Filled).ToList();
            billIds = bills.Select(b => b.Id).ToList();
        }

        var returned = (await (from nl in db.CreditNoteLines.AsNoTracking()
                               join n in db.CreditNotes.AsNoTracking() on nl.CreditNoteId equals n.Id
                               where billIds.Contains(n.BillId)
                               select new { n.BillId, nl.BillLineNo, nl.Quantity }).ToListAsync(ct))
            .GroupBy(x => (x.BillId, x.BillLineNo)).ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));
        var customerIds = bills.Where(b => b.CustomerId != null).Select(b => b.CustomerId!.Value).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        var parties = await CompanyParties.LinksAsync(db, id, customerIds, ct);
        var dispatches = await db.SaleDispatches.AsNoTracking().Where(d => d.Doc == DispatchDoc.Bill && billIds.Contains(d.DocId)).ToDictionaryAsync(d => d.DocId, ct);
        var fromChallans = (await db.Challans.AsNoTracking().Where(c => c.InvoiceId != null && billIds.Contains(c.InvoiceId.Value)).Select(c => c.InvoiceId!.Value).ToListAsync(ct)).ToHashSet();
        var fromOrders = await OrderedBillsAsync(db, billIds, ct);

        var sales = bills.Select(b =>
        {
            var lines = new List<PortalSaleLineDto>();
            var problems = new List<string>();
            foreach (var l in b.Lines.Where(l => l.ProductId is { } p && items.ContainsKey(p)).OrderBy(l => l.LineNo))
            {
                var back = returned.GetValueOrDefault((b.Id, l.LineNo));
                var quantity = l.Quantity - back;
                if (l.Quantity <= 0 || quantity <= 0)
                {
                    continue;
                }

                var item = items[l.ProductId!.Value];
                var share = quantity / l.Quantity;
                var taxable = Round((l.TaxableValue ?? l.Amount) * share);
                var total = Round(l.Amount * share);
                var factor = item.PortalFactor ?? 1m;
                var rate = Round((l.TaxableValue ?? l.Amount) / l.Quantity * factor);
                if (item.SupplierCode is null && !problems.Contains("noCode"))
                {
                    problems.Add("noCode");
                }

                if (item.PortalUom is null && !problems.Contains("noUnit"))
                {
                    problems.Add("noUnit");
                }

                lines.Add(new PortalSaleLineDto(l.LineNo, l.ProductId.Value, item.SupplierCode, l.Name, l.HsnCode, l.GstRate, TaxSet(l.GstRate, l.HsnCode, l.Igst > 0), item.PortalUom,
                    decimal.Round(quantity / factor, 4, MidpointRounding.AwayFromZero), rate, taxable, total - taxable, total, back, l.Batch));
            }

            var party = b.CustomerId is { } c ? parties.GetValueOrDefault(c) : null;
            if (b.CustomerId is null)
            {
                problems.Insert(0, "noParty");
            }
            else if (party is null)
            {
                problems.Insert(0, "notLinked");
            }
            else if (!party.Approved)
            {
                problems.Insert(0, "notApproved");
            }

            var fields = BillFields.Values(b.Fields) ?? [];
            var dispatch = dispatches.GetValueOrDefault(b.Id);
            var mark = marks.GetValueOrDefault(b.Id);
            var day = IndiaTime.DayOf(b.OccurredAt);
            var customer = b.CustomerId is { } cid ? customers.GetValueOrDefault(cid) : null;
            var salesType = fromChallans.Contains(b.Id) ? AgainstChallan : fromOrders.Contains(b.Id) ? AgainstOrder : Fresh;
            return new PortalSaleDto(b.Id, b.BillNo, day, salesType, b.CustomerId, customer, party?.PortalName, party?.PortalCode, party?.PortalGstin ?? b.BuyerGstin,
                Field(fields, settings.PoLabel), Field(fields, settings.PoDateLabel), dispatch is null ? null : settings.ModeFor(dispatch.Mode), dispatch?.Transporter, dispatch?.LrNo,
                dispatch?.DispatchedAt is { } sent ? IndiaTime.DayOf(sent) : null, dispatch?.VehicleNo ?? b.VehicleNumber, settings.SalesPerson, settings.Terms,
                Remarks(settings.Remarks, b.BillNo, day, customer), lines.Sum(x => x.Taxable), lines.Sum(x => x.Gst), lines.Sum(x => x.Total),
                mark?.Status ?? CompanyBillReport.Pending, mark?.PortalTrnNo, problems, lines);
        }).Where(s => s.Lines.Count > 0).ToList();

        return TypedResults.Ok(new PortalSalesDto(settings, sales.Where(s => s.Problems.Count == 0).ToList(), sales.Where(s => s.Problems.Count > 0).ToList()));
    }

    /// <summary>"S &amp; C GST 18% HSN 34029051" for a sale in the state, "IGST 18% HSN …" to another state.</summary>
    public static string TaxSet(decimal? gstRate, string? hsn, bool interstate)
    {
        var rate = (gstRate ?? 0).ToString("0.##", CultureInfo.InvariantCulture);
        var head = gstRate is null or 0 ? $"GST {rate}%" : interstate ? $"IGST {rate}%" : $"S & C GST {rate}%";
        return string.IsNullOrWhiteSpace(hsn) ? head : $"{head} HSN {hsn.Trim()}";
    }

    /// <summary>The bills a sale order was delivered on. Orders keep their bills as a JSON list.</summary>
    private static async Task<HashSet<Guid>> OrderedBillsAsync(AppDbContext db, List<Guid> billIds, CancellationToken ct)
    {
        if (billIds.Count == 0)
        {
            return [];
        }

        var lists = await db.SaleOrders.AsNoTracking().Select(o => o.BillIds).ToListAsync(ct);
        var wanted = billIds.ToHashSet();
        return lists.SelectMany(j => JsonSerializer.Deserialize<List<Guid>>(j) ?? []).Where(wanted.Contains).ToHashSet();
    }

    /// <summary>A bill field by its label, ignoring case, spaces and dots ("PO No" finds "PO no.").</summary>
    private static string? Field(IReadOnlyList<BillFieldValue> fields, string? label)
    {
        if (label is null)
        {
            return null;
        }

        static string Key(string? x) => new((x ?? "").Where(char.IsLetterOrDigit).Select(char.ToLowerInvariant).ToArray());
        var key = Key(label);
        return fields.FirstOrDefault(f => Key(f.Label) == key)?.Value;
    }

    private static string? Remarks(string? template, string billNo, DateOnly day, string? customer) =>
        template?.Replace("{bill}", billNo).Replace("{date}", day.ToString("dd-MM-yyyy", CultureInfo.InvariantCulture)).Replace("{customer}", customer ?? "");

    private static decimal Round(decimal x) => decimal.Round(x, 2, MidpointRounding.AwayFromZero);
}
