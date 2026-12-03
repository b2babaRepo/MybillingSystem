using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

public sealed record CustomerFieldLabels(IReadOnlyList<string>? Labels);

public sealed record CustomerFieldValues(IReadOnlyList<BillFieldValue>? Fields);

/// <summary>
/// The shop's own customer fields: up to four labels the owner names (Village, Firm, Vehicle no., Farmer ID), filled in
/// per customer and printed under the buyer on their bills. The same limits as the shop's bill fields.
/// </summary>
public static class CustomerFields
{
    public static IEndpointRouteBuilder MapCustomerFields(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/shop/customer-fields", async (AppDbContext db, ITenantContext tenant, CancellationToken ct) =>
            TypedResults.Ok(new CustomerFieldLabels(BillFields.Labels(await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => s.CustomerFields).SingleOrDefaultAsync(ct)))));
        group.MapPut("/shop/customer-fields", SetLabelsAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/customers/{id:guid}/fields", async (Guid id, AppDbContext db, CancellationToken ct) =>
            await db.Customers.AsNoTracking().Where(c => c.Id == id).Select(c => new { c.Fields }).SingleOrDefaultAsync(ct) is { } c
                ? Results.Ok(new CustomerFieldValues(BillFields.Values(c.Fields) ?? [])) : Results.NotFound());
        group.MapPut("/customers/{id:guid}/fields", SetValuesAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> SetLabelsAsync(CustomerFieldLabels request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        if (BillFields.CleanLabels(request.Labels ?? []) is not { } labels)
        {
            return Common.Problems.Invalid("Labels", $"Up to {BillFields.MaxFields} customer fields, each under {BillFields.MaxLabel} letters.");
        }

        var shop = await db.Shops.SingleAsync(s => s.Id == tenant.ShopId, ct);
        shop.CustomerFields = BillFields.LabelsJson(labels);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerFieldLabels(labels));
    }

    /// <summary>Only the shop's current labels are kept; a blank value clears that field.</summary>
    private static async Task<IResult> SetValuesAsync(Guid id, CustomerFieldValues request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        var labels = BillFields.Labels(await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => s.CustomerFields).SingleOrDefaultAsync(ct));
        var wanted = (request.Fields ?? []).Where(f => labels.Contains(f.Label?.Trim() ?? "", StringComparer.OrdinalIgnoreCase)).ToList();
        var (json, problem) = BillFields.ValuesJson(wanted);
        if (problem is not null)
        {
            return Common.Problems.Invalid("Fields", problem);
        }

        customer.Fields = json;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerFieldValues(BillFields.Values(json) ?? []));
    }
}
