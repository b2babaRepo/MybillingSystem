using System.Globalization;
using System.Text.RegularExpressions;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// An e-way bill from a saved sale bill, as Marg makes one: the JSON the NIC e-way bill portal takes in its bulk upload
/// (ewaybillgst.gov.in, Generate → Bulk). The shop uploads it and gets the EWB number there; nothing is sent from here.
/// Needed when goods worth more than ₹50,000 move. The distance, vehicle and transporter are asked when it's made.
/// E-invoice (IRN and QR) needs a registered GSP or IRP connection, so it is not made here.
/// </summary>
public static partial class EwayBill
{
    /// <summary>Goods above this value need an e-way bill to move (most states).</summary>
    public const decimal Threshold = 50000m;

    public sealed record Problem(string Field, string Message);

    public static IEndpointRouteBuilder MapEwayBill(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/bills/{id:guid}/eway-bill.json", BuildAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    [GeneratedRegex(@"\b([1-9]\d{5})\b")]
    private static partial Regex PinRegex();

    /// <summary>The 6-digit PIN code in an address, if there is one.</summary>
    public static int Pin(string? address) => address is not null && PinRegex().Match(address) is { Success: true } m ? int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture) : 0;

    /// <summary>The portal's unit codes.</summary>
    public static string UnitCode(Unit unit) => unit switch
    {
        Unit.Kg => "KGS",
        Unit.G => "GMS",
        Unit.Litre => "LTR",
        Unit.Ml => "MLT",
        Unit.Packet => "PAC",
        Unit.Bag => "BAG",
        Unit.Tonne => "TON",
        Unit.Piece => "PCS",
        _ => "OTH",
    };

    private static async Task<IResult> BuildAsync(Guid id, int? distance, string? vehicle, string? transporterId, string? transporterName,
        string? mode, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var bill = await db.Bills.AsNoTracking().Include(b => b.Lines).SingleOrDefaultAsync(b => b.Id == id, ct);
        if (bill is null)
        {
            return TypedResults.NotFound();
        }

        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Name, s.Address, s.City }).SingleAsync(ct);
        var buyer = bill.CustomerId is { } cid
            ? await db.Customers.AsNoTracking().Where(c => c.Id == cid).Select(c => new { c.Name, c.Address, c.State }).SingleOrDefaultAsync(ct)
            : null;
        var (json, problems) = Build(bill, shop.Name, shop.Address, shop.City, buyer?.Name, buyer?.Address, buyer?.State, distance, vehicle, transporterId, transporterName, mode);
        if (problems.Count > 0)
        {
            return TypedResults.ValidationProblem(problems.GroupBy(p => p.Field).ToDictionary(g => g.Key, g => g.Select(p => p.Message).ToArray()));
        }

        return TypedResults.Ok(json);
    }

    /// <summary>The portal's JSON for one bill, or what stops it.</summary>
    public static (object? Json, List<Problem> Problems) Build(Bill bill, string shopName, string? shopAddress, string? shopCity,
        string? buyerName, string? buyerAddress, string? buyerState, int? distance, string? vehicle, string? transporterId, string? transporterName, string? mode)
    {
        var problems = new List<Problem>();
        if (bill.Gstin is null || bill.BillOfSupply)
        {
            problems.Add(new("Bill", "An e-way bill is made from a GST tax invoice: this bill has no GST on it."));
        }

        if (bill.CancelledAt is not null)
        {
            problems.Add(new("Bill", "This bill is cancelled."));
        }

        var transMode = (mode ?? "road").ToLowerInvariant() switch { "road" => 1, "rail" => 2, "air" => 3, "ship" => 4, _ => 0 };
        if (transMode == 0)
        {
            problems.Add(new("Mode", "Mode is road, rail, air or ship."));
        }

        var vehicleNo = string.IsNullOrWhiteSpace(vehicle) ? bill.VehicleNumber : vehicle.Trim().ToUpperInvariant().Replace(" ", "", StringComparison.Ordinal);
        var transId = string.IsNullOrWhiteSpace(transporterId) ? null : transporterId.Trim().ToUpperInvariant();
        if (transMode == 1 && string.IsNullOrWhiteSpace(vehicleNo) && transId is null)
        {
            problems.Add(new("Vehicle", "Give the vehicle number, or the transporter's ID if they will add it."));
        }

        if (transId is not null && !GstExport.IsValidGstin(transId))
        {
            problems.Add(new("TransporterId", "The transporter ID is their 15-character GSTIN or TRANSIN."));
        }

        if (distance is not (>= 0 and <= 4000))
        {
            problems.Add(new("Distance", "Distance in km, 0 to 4000 (0 lets the portal work it out from the PIN codes)."));
        }

        var fromPin = Pin(shopAddress);
        if (fromPin == 0)
        {
            problems.Add(new("ShopAddress", "Add the shop's 6-digit PIN code to its address in shop settings."));
        }

        var buyerGstin = bill.BuyerGstin is { } g && GstExport.IsValidGstin(g) ? g : null;
        var homeState = bill.Gstin is { Length: 15 } own ? own[..2] : "";
        var toState = buyerGstin?[..2] ?? bill.PlaceOfSupply ?? buyerState ?? homeState;
        var toPin = Pin(buyerAddress);
        if (toPin == 0)
        {
            problems.Add(new("BuyerAddress", "Add the buyer's 6-digit PIN code to their address."));
        }

        if (problems.Count > 0)
        {
            return (null, problems);
        }

        var lines = bill.Lines.OrderBy(l => l.LineNo).Select(l => (Line: l, Tax: GstExport.LineTax(l))).ToList();
        var inter = toState != homeState;
        decimal Rate(BillLine l) => l.GstRate ?? 0;
        var items = lines.Select((x, i) => new
        {
            itemNo = i + 1,
            productName = Short(x.Line.Name, 100),
            productDesc = Short(x.Line.Name, 100),
            hsnCode = int.TryParse(x.Line.HsnCode, NumberStyles.None, CultureInfo.InvariantCulture, out var hsn) ? hsn : 0,
            quantity = x.Line.Quantity + x.Line.FreeQuantity,
            qtyUnit = UnitCode(x.Line.Unit),
            taxableAmount = x.Tax.Taxable,
            sgstRate = inter ? 0 : Rate(x.Line) / 2,
            cgstRate = inter ? 0 : Rate(x.Line) / 2,
            igstRate = inter ? Rate(x.Line) : 0,
            cessRate = 0,
        }).ToList();
        var main = lines.OrderByDescending(x => x.Tax.Taxable).First().Line.HsnCode;
        var json = new
        {
            version = "1.0.0621",
            billLists = new[]
            {
                new
                {
                    userGstin = bill.Gstin,
                    supplyType = "O",
                    subSupplyType = 1,
                    subSupplyDesc = "",
                    docType = "INV",
                    docNo = bill.BillNo,
                    docDate = bill.OccurredAt.ToOffset(IndiaTime.Offset).ToString("dd/MM/yyyy", CultureInfo.InvariantCulture),
                    fromGstin = bill.Gstin,
                    fromTrdName = Short(shopName, 100),
                    fromAddr1 = Short(shopAddress ?? "", 120),
                    fromAddr2 = "",
                    fromPlace = Short(shopCity ?? "", 50),
                    fromPincode = fromPin,
                    fromStateCode = int.Parse(homeState, CultureInfo.InvariantCulture),
                    actFromStateCode = int.Parse(homeState, CultureInfo.InvariantCulture),
                    toGstin = buyerGstin ?? "URP",
                    toTrdName = Short(buyerName ?? "Cash customer", 100),
                    toAddr1 = Short(buyerAddress ?? "", 120),
                    toAddr2 = "",
                    toPlace = "",
                    toPincode = toPin,
                    toStateCode = int.Parse(toState, CultureInfo.InvariantCulture),
                    actToStateCode = int.Parse(toState, CultureInfo.InvariantCulture),
                    transactionType = 1,
                    totalValue = lines.Sum(x => x.Tax.Taxable),
                    cgstValue = lines.Sum(x => x.Tax.Cgst),
                    sgstValue = lines.Sum(x => x.Tax.Sgst),
                    igstValue = lines.Sum(x => x.Tax.Igst),
                    cessValue = 0m,
                    totInvValue = bill.Total,
                    transMode,
                    transDistance = distance!.Value,
                    transporterName = Short(transporterName ?? "", 100),
                    transporterId = transId ?? "",
                    transDocNo = "",
                    transDocDate = "",
                    vehicleNo = vehicleNo ?? "",
                    vehicleType = "R",
                    mainHsnCode = int.TryParse(main, NumberStyles.None, CultureInfo.InvariantCulture, out var mainHsn) ? mainHsn : 0,
                    itemList = items,
                },
            },
        };
        return (json, problems);
    }

    private static string Short(string text, int max) => text.Length <= max ? text : text[..max];
}
