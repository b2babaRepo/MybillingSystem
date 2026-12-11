using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A rate a supplier quoted for one item (BUSY's purchase quotation): nothing is ordered and nothing is owed; it is kept to
/// compare suppliers before ordering.
/// </summary>
public sealed class SupplierQuote : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>All the items quoted together share it.</summary>
    public Guid QuoteId { get; set; }

    public Guid SupplierId { get; set; }

    public Guid ProductId { get; set; }

    public decimal Rate { get; set; }

    public DateOnly QuotedOn { get; set; }

    public DateOnly? ValidUntil { get; set; }

    public string? Note { get; set; }
}

public sealed record QuoteLineRequest(Guid ProductId, decimal Rate);

public sealed record SupplierQuoteRequest(Guid Id, Guid SupplierId, IReadOnlyList<QuoteLineRequest>? Lines, DateOnly? QuotedOn = null, DateOnly? ValidUntil = null, string? Note = null);

/// <summary>One supplier's latest rate for an item; <see cref="Best"/>: the lowest of those still valid.</summary>
public sealed record QuoteRate(Guid SupplierId, string Supplier, decimal Rate, DateOnly QuotedOn, DateOnly? ValidUntil, bool Expired, bool Best);

/// <summary>An item with every supplier's latest quoted rate, cheapest first, beside what it costs the shop now.</summary>
public sealed record QuoteComparison(Guid ProductId, string Item, decimal? CostNow, IReadOnlyList<QuoteRate> Rates);

public static class SupplierQuotes
{
    public static IEndpointRouteBuilder MapSupplierQuotes(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/quotes").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("", AddAsync);
        group.MapGet("/compare", CompareAsync);
        return app;
    }

    private static IResult Invalid(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    private static async Task<IResult> AddAsync(SupplierQuoteRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.SupplierQuotes.AnyAsync(q => q.QuoteId == request.Id, ct))
        {
            return TypedResults.Ok(new { request.Id });
        }

        var lines = request.Lines ?? [];
        if (request.Id == Guid.Empty) return Invalid("Id", "The app must send an ID for every new record.");
        if (!await db.Suppliers.AnyAsync(s => s.Id == request.SupplierId, ct)) return Invalid("SupplierId", "Choose the supplier.");
        var ids = lines.Select(l => l.ProductId).Distinct().ToList();
        if (lines.Count is 0 or > 100 || ids.Count != lines.Count || lines.Any(l => l.Rate <= 0 || !Money.IsValidAmount(l.Rate))
            || await db.Products.CountAsync(p => ids.Contains(p.Id), ct) != ids.Count)
        {
            return Invalid("Lines", "Add the items with the rate quoted for each.");
        }

        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var on = request.QuotedOn is { } d && d <= today ? d : today;
        if (request.ValidUntil is { } until && until < on) return Invalid("ValidUntil", "Valid till can't be before the quote's date.");
        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim()[..Math.Min(request.Note.Trim().Length, 200)];
        db.SupplierQuotes.AddRange(lines.Select(l => new SupplierQuote
        {
            QuoteId = request.Id, SupplierId = request.SupplierId, ProductId = l.ProductId, Rate = l.Rate, QuotedOn = on, ValidUntil = request.ValidUntil, Note = note,
        }));
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { request.Id });
    }

    /// <summary>Every quoted item (or those matching <paramref name="item"/>), with each supplier's latest rate.</summary>
    private static async Task<IReadOnlyList<QuoteComparison>> CompareAsync(string? item, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
        var quotes = await db.SupplierQuotes.AsNoTracking().OrderByDescending(q => q.QuotedOn).ThenByDescending(q => q.CreatedAt).Take(5000).ToListAsync(ct);
        var productIds = quotes.Select(q => q.ProductId).Distinct().ToList();
        var products = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => new { p.Name, p.CostPrice }, ct);
        var suppliers = await db.Suppliers.AsNoTracking().ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        return quotes.GroupBy(q => q.ProductId)
            .Where(g => products.ContainsKey(g.Key) && (string.IsNullOrWhiteSpace(item) || products[g.Key].Name.Contains(item.Trim(), StringComparison.OrdinalIgnoreCase)))
            .Select(g =>
            {
                var latest = g.GroupBy(q => q.SupplierId).Select(s => s.First()).ToList();
                var best = latest.Where(q => q.ValidUntil is null || q.ValidUntil >= today).OrderBy(q => q.Rate).FirstOrDefault();
                var rates = latest.OrderBy(q => q.Rate).Select(q => new QuoteRate(q.SupplierId, suppliers.GetValueOrDefault(q.SupplierId) ?? "", q.Rate, q.QuotedOn, q.ValidUntil,
                    q.ValidUntil < today, q == best)).ToList();
                return new QuoteComparison(g.Key, products[g.Key].Name, products[g.Key].CostPrice, rates);
            })
            .OrderBy(c => c.Item).ToList();
    }
}
