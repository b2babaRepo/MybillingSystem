using System.Globalization;

namespace GroceryKhata.Helper.Core;

/// <summary>One value to put in one field.</summary>
public sealed record FillStep(RecipeField Field, string? Value);

/// <summary>The values for one invoice, in the recipe's order: the header, then each item line.</summary>
public sealed record InvoicePlan(Sale Sale, IReadOnlyList<FillStep> Header, IReadOnlyList<IReadOnlyList<FillStep>> Lines);

/// <summary>A required field has no value: the invoice is not started.</summary>
public sealed class MissingValueException(string field) : Exception($"No value for {field}.")
{
    public string Field { get; } = field;
}

/// <summary>Turns an invoice from our feed into the values the recipe's fields take. No browser here: it can be checked on its own.</summary>
public static class FillPlan
{
    public static InvoicePlan For(Recipe recipe, Sale sale)
    {
        var header = recipe.Header.Select(f => Step(f, Header(sale, f))).ToList();
        var lines = sale.Lines.Select(line => (IReadOnlyList<FillStep>)recipe.Lines.Fields.Select(f => Step(f, Line(line, f))).ToList()).ToList();
        return new InvoicePlan(sale, header, lines);
    }

    /// <summary>The claim header, field by field. A recipe with no claim form can't fill claims.</summary>
    public static IReadOnlyList<FillStep> ForClaim(Recipe recipe, PortalClaim claim) =>
        (recipe.Claim ?? throw new RecipeRefusedException("This portal recipe has no claim form yet.")).Fields.Select(f => Step(f, f.Source switch
        {
            ['=', .. var fixedText] => fixedText,
            "claim.refNo" => claim.RefNo,
            "claim.refDate" => Date(claim.RefDate, f),
            "claim.from" => Date(claim.From, f),
            "claim.to" => Date(claim.To, f),
            "claim.amount" => Money(claim.Amount),
            "claim.remarks" => claim.Remarks,
            _ => throw new RecipeRefusedException($"The recipe asks for an unknown value: {f.Source}."),
        })).ToList();

    /// <summary>Place Order, header and lines, field by field. A recipe with no order screen can't place orders.</summary>
    public static (IReadOnlyList<FillStep> Header, IReadOnlyList<IReadOnlyList<FillStep>> Lines) ForOrder(Recipe recipe, PortalOrder order)
    {
        var form = recipe.Order ?? throw new RecipeRefusedException("This portal recipe has no Place Order screen yet.");
        var header = form.Header.Select(f => Step(f, f.Source switch
        {
            ['=', .. var fixedText] => fixedText,
            "order.poNo" => order.PoNo,
            "order.poDate" => Date(order.PoDate, f),
            "order.orderTo" => order.OrderTo,
            "order.orderType" => order.OrderType,
            "order.orderPlType" => order.OrderPlType,
            "order.remarks" => order.Remarks,
            _ => throw new RecipeRefusedException($"The recipe asks for an unknown value: {f.Source}."),
        })).ToList();
        var lines = order.Lines.Select(l => (IReadOnlyList<FillStep>)form.Lines.Fields.Select(f => Step(f, f.Source switch
        {
            ['=', .. var fixedText] => fixedText,
            "line.itemCode" => l.Code,
            "line.itemName" => l.ItemName,
            "line.uom" => l.Uom,
            "line.quantity" => l.Quantity.ToString("0.####", CultureInfo.InvariantCulture),
            "line.rate" => l.Rate is { } r ? Money(r) : null,
            _ => throw new RecipeRefusedException($"The recipe asks for an unknown value: {f.Source}."),
        })).ToList()).ToList();
        return (header, lines);
    }

    private static FillStep Step(RecipeField field, string? value)
    {
        value = string.IsNullOrWhiteSpace(value) ? null : value.Trim();
        if (value is null && field.Required)
        {
            throw new MissingValueException(field.Name);
        }

        return new FillStep(field, value);
    }

    private static string? Header(Sale s, RecipeField f) => f.Source switch
    {
        ['=', .. var fixedText] => fixedText,
        "salesType" => s.SalesType,
        "party" => s.PortalParty,
        "partyCode" => s.PortalPartyCode,
        "partyGstin" => s.PartyGstin,
        "invoiceNo" => s.BillNo,
        "invoiceDate" => Date(s.BillDate, f),
        "poNo" => s.PoNo,
        "poDate" => s.PoDate,
        "dispatchMode" => s.DispatchMode,
        "dispatchThrough" => s.DispatchThrough,
        "lrNo" => s.LrNo,
        "lrDate" => s.LrDate is { } d ? Date(d, f) : null,
        "vehicleNo" => s.VehicleNo,
        "salesPerson" => s.SalesPerson,
        "terms" => s.Terms,
        "remarks" => s.Remarks,
        "companyTotal" => Money(s.CompanyTotal),
        _ => throw new RecipeRefusedException($"The recipe asks for an unknown value: {f.Source}."),
    };

    private static string? Line(SaleLine l, RecipeField f) => f.Source switch
    {
        ['=', .. var fixedText] => fixedText,
        "line.itemCode" => l.ItemCode,
        "line.itemName" => l.ItemName,
        "line.uom" => l.Uom,
        "line.quantity" => l.Quantity.ToString("0.####", CultureInfo.InvariantCulture),
        "line.rate" => Money(l.Rate),
        "line.taxSet" => l.TaxSet,
        "line.hsn" => l.Hsn,
        "line.gstRate" => l.GstRate?.ToString("0.##", CultureInfo.InvariantCulture),
        "line.batch" => l.Batch,
        _ => throw new RecipeRefusedException($"The recipe asks for an unknown value: {f.Source}."),
    };

    private static string Date(DateOnly d, RecipeField f) => d.ToString(f.DateFormat ?? "dd/MM/yyyy", CultureInfo.InvariantCulture);

    private static string Money(decimal x) => x.ToString("0.00", CultureInfo.InvariantCulture);
}
