using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace GroceryKhata.Api.Catalogue;

/// <summary>Merge one item into another: <see cref="Confirm"/> must be "MERGE", typed by the owner.</summary>
public sealed record MergeItemRequest(Guid IntoId, string? Confirm);

/// <summary>
/// One item entered twice ("Tata Salt 1kg" and "TATA SALT 1 KG") splits its stock and sales in two. Merging moves every
/// bill line, purchase, stock movement, batch, rate and the rest to the item kept, adds the stock together, keeps the
/// duplicate's barcodes as extra barcodes, fills blank details, and removes the duplicate, in one transaction.
/// Items must share a unit: kg and pieces can't be added up. (From the VedBill review: merge duplicates.)
/// </summary>
public static class ItemMerge
{
    public static IEndpointRouteBuilder MapItemMerge(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/products/{id:guid}/merge", MergeAsync).WithTags("Items").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> MergeAsync(Guid id, MergeItemRequest request, AppDbContext db, CancellationToken ct)
    {
        if (!string.Equals(request.Confirm?.Trim(), "MERGE", StringComparison.Ordinal))
        {
            return Problems.Invalid(nameof(request.Confirm), "Type MERGE to confirm.");
        }

        var gone = await db.Products.SingleOrDefaultAsync(p => p.Id == id, ct);
        var keep = await db.Products.SingleOrDefaultAsync(p => p.Id == request.IntoId, ct);
        if (gone is null || keep is null || gone.Id == keep.Id)
        {
            return Problems.Invalid(nameof(request.IntoId), "Pick another item of this shop to merge into.");
        }

        if (gone.Unit != keep.Unit)
        {
            return Problems.Invalid(nameof(request.IntoId), $"These are sold in different units ({gone.Unit} and {keep.Unit}), so their stock can't be added up.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        try
        {
            // The duplicate's barcode is freed first (barcodes are unique among active items), then kept as an extra one.
            var barcodes = new[] { gone.Barcode }.Concat(gone.ExtraBarcodes).Where(b => !string.IsNullOrWhiteSpace(b) && b != keep.Barcode).Select(b => b!).ToList();
            (gone.Barcode, gone.IsActive) = (null, false);
            await db.SaveChangesAsync(ct);

            foreach (var (table, column) in CustomerMerge.LinkColumns(db.Model, "ProductId", typeof(Product)))
            {
                // Table and column names come from the app's own EF model, never from a request; the ids are parameters.
                var sql = $"UPDATE {table} SET \"{column}\" = {{0}} WHERE \"{column}\" = {{1}}";
                await db.Database.ExecuteSqlRawAsync(sql, [keep.Id, gone.Id], ct);
            }

            keep.Stock += gone.Stock;
            keep.ExtraBarcodes = keep.ExtraBarcodes.Concat(barcodes).Distinct().ToArray();
            keep.CostPrice ??= gone.CostPrice;
            keep.Mrp ??= gone.Mrp;
            keep.HsnCode ??= gone.HsnCode;
            keep.GstRate ??= gone.GstRate;
            keep.CategoryId ??= gone.CategoryId;
            db.Products.Remove(gone);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch (Exception e) when (e is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } || e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            await transaction.RollbackAsync(ct);
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict,
                detail: "Both items have something only one may have (the same rate for one customer, or the like). Remove it from one of them first, then merge.");
        }

        return TypedResults.Ok(new { keep.Id, keep.Name, keep.Stock });
    }
}
