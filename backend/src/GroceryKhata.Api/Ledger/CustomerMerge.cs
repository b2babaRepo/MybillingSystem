using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Npgsql;

namespace GroceryKhata.Api.Ledger;

/// <summary>Merge one customer into another: <see cref="Confirm"/> must be "MERGE", typed by the owner.</summary>
public sealed record MergeCustomerRequest(Guid IntoId, string? Confirm);

/// <summary>
/// Two khatas for one person ("Ramesh" and "Ramesh bhai") split their udhaar in two. Merging moves every bill, khata
/// entry, return, booking and the rest from the duplicate to the customer kept, fills the kept customer's blank details
/// from the duplicate, works the balance out again from the khata entries, and removes the duplicate. All in one
/// transaction: it all moves or none of it does. (From the VedBill review: their merge asks the user to type MERGE.)
/// </summary>
public static class CustomerMerge
{
    public static IEndpointRouteBuilder MapCustomerMerge(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/customers/{id:guid}/merge", MergeAsync).WithTags("Khata").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> MergeAsync(Guid id, MergeCustomerRequest request, AppDbContext db, CancellationToken ct)
    {
        if (!string.Equals(request.Confirm?.Trim(), "MERGE", StringComparison.Ordinal))
        {
            return Problems.Invalid(nameof(request.Confirm), "Type MERGE to confirm.");
        }

        var gone = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        var keep = await db.Customers.SingleOrDefaultAsync(c => c.Id == request.IntoId, ct);
        if (gone is null || keep is null || gone.Id == keep.Id)
        {
            return Problems.Invalid(nameof(request.IntoId), "Pick another customer of this shop to merge into.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        try
        {
            // Every column that points at a customer, found from the model, so a table added later is never missed.
            foreach (var (table, column) in CustomerColumns(db.Model))
            {
                // Table and column names come from the app's own EF model, never from a request; the ids are parameters.
                var sql = $"UPDATE {table} SET \"{column}\" = {{0}} WHERE \"{column}\" = {{1}}";
                await db.Database.ExecuteSqlRawAsync(sql, [keep.Id, gone.Id], ct);
            }

            keep.Phone ??= gone.Phone;
            keep.Gstin ??= gone.Gstin;
            keep.Address ??= gone.Address;
            keep.State ??= gone.State;
            keep.Birthday ??= gone.Birthday;
            keep.Anniversary ??= gone.Anniversary;
            keep.Balance = await db.LedgerEntries.Where(e => e.CustomerId == keep.Id).SumAsync(e => (decimal?)e.Amount, ct) ?? 0m;
            db.Customers.Remove(gone);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch (Exception e) when (e is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } || e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            await transaction.RollbackAsync(ct);
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict,
                detail: "Both customers have something only one may have (a loyalty card, a prepaid wallet or the like). Close one of them first, then merge.");
        }

        return TypedResults.Ok(new { keep.Id, keep.Name, keep.Balance });
    }

    /// <summary>("\"public\".\"bills\"", "customer_id") for each property named …CustomerId, outside the customers table.</summary>
    public static IEnumerable<(string Table, string Column)> CustomerColumns(IModel model) => LinkColumns(model, "CustomerId", typeof(Customer));

    /// <summary>Every Guid column named …<paramref name="suffix"/> in the model, outside <paramref name="owner"/>'s own table.</summary>
    public static IEnumerable<(string Table, string Column)> LinkColumns(IModel model, string suffix, Type owner)
    {
        foreach (var entity in model.GetEntityTypes())
        {
            if (entity.ClrType == owner || entity.GetTableName() is not { } table || entity.GetViewName() is not null)
            {
                continue;
            }

            var store = StoreObjectIdentifier.Table(table, entity.GetSchema());
            foreach (var property in entity.GetProperties())
            {
                if (property.Name.EndsWith(suffix, StringComparison.Ordinal) && (property.ClrType == typeof(Guid) || property.ClrType == typeof(Guid?))
                    && property.GetColumnName(store) is { } column)
                {
                    var qualified = entity.GetSchema() is { } schema ? $"\"{schema}\".\"{table}\"" : $"\"{table}\"";
                    yield return (qualified, column);
                }
            }
        }
    }
}
