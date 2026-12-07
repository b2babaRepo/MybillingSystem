using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One bill as the e-way bill portal's bulk-upload JSON and as the e-invoice (IRP schema 1.1) JSON. The shop uploads
/// these itself; getting an IRN or EWB number straight from the app needs a GSP/IRP API account, which we don't have.
/// </summary>
public static class GstDocuments
{
    public static IEndpointRouteBuilder MapGstDocuments(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/bills").WithTags("GST").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/{id:guid}/eway.json", EwayAsync).RequireFeature(Features.GstExport);
        group.MapGet("/{id:guid}/einvoice.json", EinvoiceAsync).RequireFeature(Features.GstExport);
        return app;
    }

    private sealed record Doc(Bill Bill, string ShopName, string ShopGstin, string? ShopAddress, string? ShopCity, string? BuyerName, string? BuyerAddress, List<string> Warnings);

    private static async Task<(Doc? Doc, IResult? Error)> LoadAsync(Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var bill = await db.Bills.AsNoTracking().Include(b => b.Lines).SingleOrDefaultAsync(b => b.Id == id, ct);
        if (bill is null) return (null, Results.NotFound());
        if (bill.CancelledAt is not null) return (null, TypedResults.Problem("This bill is cancelled.", statusCode: 400));
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Name, s.Gstin, s.Address, s.City }).SingleAsync(ct);
        var gstin = bill.Gstin ?? shop.Gstin;
        if (string.IsNullOrWhiteSpace(gstin)) return (null, TypedResults.Problem("Add the shop's GSTIN first.", statusCode: 400));
        var buyer = bill.CustomerId is { } cid ? await db.Customers.AsNoTracking().Where(c => c.Id == cid).Select(c => new { c.Name, c.Address }).SingleOrDefaultAsync(ct) : null;
        var warnings = new List<string> { "pincode" };
        if (bill.Lines.Any(l => string.IsNullOrWhiteSpace(l.HsnCode))) warnings.Add("no_hsn");
        return (new Doc(bill, shop.Name, gstin, shop.Address, shop.City, buyer?.Name, buyer?.Address, warnings), null);
    }

    private static string State(string? gstin) => gstin is { Length: >= 2 } ? gstin[..2] : "";
    private static decimal Taxable(BillLine l) => l.TaxableValue ?? l.Amount;
    private static decimal Tax(decimal? v) => v ?? 0m;

    private static async Task<IResult> EwayAsync(Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var (doc, error) = await LoadAsync(id, db, tenant, ct);
        if (doc is null) return error!;
        var b = doc.Bill;
        var toState = b.BuyerGstin is not null ? State(b.BuyerGstin) : b.PlaceOfSupply ?? State(doc.ShopGstin);
        var bill = new Dictionary<string, object?>
        {
            ["userGstin"] = doc.ShopGstin, ["supplyType"] = "O", ["subSupplyType"] = 1, ["docType"] = "INV",
            ["docNo"] = b.BillNo, ["docDate"] = IndiaTime.DayOf(b.OccurredAt).ToString("dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture),
            ["transType"] = 1,
            ["fromGstin"] = doc.ShopGstin, ["fromTrdName"] = doc.ShopName, ["fromAddr1"] = doc.ShopAddress ?? "", ["fromPlace"] = doc.ShopCity ?? "",
            ["fromPincode"] = 0, ["fromStateCode"] = int.Parse(State(doc.ShopGstin)), ["actualFromStateCode"] = int.Parse(State(doc.ShopGstin)),
            ["toGstin"] = b.BuyerGstin ?? "URP", ["toTrdName"] = doc.BuyerName ?? "", ["toAddr1"] = doc.BuyerAddress ?? "", ["toPlace"] = "",
            ["toPincode"] = 0, ["toStateCode"] = int.TryParse(toState, out var ts) ? ts : 0, ["actualToStateCode"] = int.TryParse(toState, out var ts2) ? ts2 : 0,
            ["totalValue"] = b.Lines.Sum(Taxable), ["cgstValue"] = b.Lines.Sum(l => Tax(l.Cgst)), ["sgstValue"] = b.Lines.Sum(l => Tax(l.Sgst)),
            ["igstValue"] = b.Lines.Sum(l => Tax(l.Igst)), ["cessValue"] = 0, ["totInvValue"] = b.Total,
            ["transMode"] = 1, ["transDistance"] = 0, ["vehicleNo"] = b.VehicleNumber?.Replace(" ", "") ?? "", ["vehicleType"] = "R",
            ["itemList"] = b.Lines.Select((l, i) => new Dictionary<string, object?>
            {
                ["itemNo"] = i + 1, ["productName"] = l.Name, ["productDesc"] = l.Name, ["hsnCode"] = l.HsnCode ?? "",
                ["quantity"] = l.Quantity, ["qtyUnit"] = GstReturns.Uqc(l.Unit), ["taxableAmount"] = Taxable(l),
                ["cgstRate"] = l.Cgst is > 0 ? (l.GstRate ?? 0) / 2 : 0, ["sgstRate"] = l.Sgst is > 0 ? (l.GstRate ?? 0) / 2 : 0,
                ["igstRate"] = l.Igst is > 0 ? l.GstRate ?? 0 : 0, ["cessRate"] = 0,
            }).ToList(),
        };
        if (b.VehicleNumber is null) doc.Warnings.Add("vehicle");
        doc.Warnings.Add("distance");
        return Results.Ok(new { file = new { version = "1.0.0621", billLists = new[] { bill } }, warnings = doc.Warnings });
    }

    private static async Task<IResult> EinvoiceAsync(Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var (doc, error) = await LoadAsync(id, db, tenant, ct);
        if (doc is null) return error!;
        var b = doc.Bill;
        if (b.BuyerGstin is null) return TypedResults.Problem("An e-invoice is only for a bill to a registered buyer (with their GSTIN).", statusCode: 400);
        var pos = b.PlaceOfSupply ?? State(b.BuyerGstin);
        var invoice = new Dictionary<string, object?>
        {
            ["Version"] = "1.1",
            ["TranDtls"] = new { TaxSch = "GST", SupTyp = "B2B", RegRev = "N", IgstOnIntra = "N" },
            ["DocDtls"] = new { Typ = "INV", No = b.BillNo, Dt = IndiaTime.DayOf(b.OccurredAt).ToString("dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture) },
            ["SellerDtls"] = new { Gstin = doc.ShopGstin, LglNm = doc.ShopName, Addr1 = doc.ShopAddress ?? "", Loc = doc.ShopCity ?? "", Pin = 0, Stcd = State(doc.ShopGstin) },
            ["BuyerDtls"] = new { Gstin = b.BuyerGstin, LglNm = doc.BuyerName ?? "", Pos = pos, Addr1 = doc.BuyerAddress ?? "", Loc = "", Pin = 0, Stcd = State(b.BuyerGstin) },
            ["ItemList"] = b.Lines.Select((l, i) => new
            {
                SlNo = (i + 1).ToString(), PrdDesc = l.Name, IsServc = "N", HsnCd = l.HsnCode ?? "", Qty = l.Quantity, Unit = GstReturns.Uqc(l.Unit),
                UnitPrice = l.Quantity == 0 ? 0 : Math.Round(Taxable(l) / l.Quantity, 3), TotAmt = Taxable(l), Discount = 0, AssAmt = Taxable(l),
                GstRt = l.GstRate ?? 0, IgstAmt = Tax(l.Igst), CgstAmt = Tax(l.Cgst), SgstAmt = Tax(l.Sgst),
                TotItemVal = Taxable(l) + Tax(l.Igst) + Tax(l.Cgst) + Tax(l.Sgst),
            }).ToList(),
            ["ValDtls"] = new
            {
                AssVal = b.Lines.Sum(Taxable), CgstVal = b.Lines.Sum(l => Tax(l.Cgst)), SgstVal = b.Lines.Sum(l => Tax(l.Sgst)), IgstVal = b.Lines.Sum(l => Tax(l.Igst)),
                RndOffAmt = b.Total - b.Lines.Sum(l => Taxable(l) + Tax(l.Igst) + Tax(l.Cgst) + Tax(l.Sgst)), TotInvVal = b.Total,
            },
        };
        // The IRP schema is case-sensitive (Version, TranDtls…): written as is, not camel-cased.
        return Results.Json(new { file = invoice, warnings = doc.Warnings }, new System.Text.Json.JsonSerializerOptions());
    }
}
