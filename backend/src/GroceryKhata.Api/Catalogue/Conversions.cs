using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

public sealed record ConversionLineRequest(Guid ProductId, decimal Quantity);

/// <summary>Make or repack: items used up on the left, items made on the right. <see cref="Id"/> makes a retry safe.</summary>
public sealed record ConversionRequest(Guid Id, IReadOnlyList<ConversionLineRequest>? Used, IReadOnlyList<ConversionLineRequest>? Made, string? Note = null);

public sealed record ConversionLine(Guid ProductId, string Name, decimal Quantity, decimal? UnitCost);

public sealed record ConversionDto(Guid Id, DateTimeOffset OccurredAt, string? Note, string By, decimal Cost, IReadOnlyList<ConversionLine> Used, IReadOnlyList<ConversionLine> Made);

/// <summary>
/// Make / repack (BUSY's stock journal): one entry takes some items off the shelf and puts others on, and the cost of
/// what was used goes into what was made (split by quantity), so the made items' cost price and profit stay true.
/// </summary>
public static class Conversions
{
    private const int MaxLines = 30;

    public static IEndpointRouteBuilder MapConversions(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/stock/conversions").WithTags("Stock").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapPost("", SaveAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> SaveAsync(ConversionRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.StockMovements.AnyAsync(m => m.RefType == "make" && m.RefId == request.Id, ct))
        {
            return Results.Ok((await LoadAsync(db, request.Id, ct))[0]);
        }

        var used = (request.Used ?? []).GroupBy(l => l.ProductId).Select(g => (Id: g.Key, Qty: g.Sum(l => l.Quantity))).ToList();
        var made = (request.Made ?? []).GroupBy(l => l.ProductId).Select(g => (Id: g.Key, Qty: g.Sum(l => l.Quantity))).ToList();
        if (request.Id == Guid.Empty || used.Count == 0 || made.Count == 0 || used.Count + made.Count > MaxLines)
        {
            return Bad("Lines", "Add what is used up and what is made.");
        }

        if (used.Concat(made).Any(l => l.Qty is <= 0 or > 1_000_000))
        {
            return Bad("Lines", "Each quantity must be above 0.");
        }

        if (used.Select(l => l.Id).Intersect(made.Select(l => l.Id)).Any())
        {
            return Bad("Lines", "An item can't be both used up and made in one entry.");
        }

        var ids = used.Concat(made).Select(l => l.Id).ToList();
        var products = await db.Products.Where(p => ids.Contains(p.Id) && !p.IsService).ToDictionaryAsync(p => p.Id, ct);
        if (products.Count != ids.Count)
        {
            return Bad("Lines", "Pick items from the list (not services).");
        }

        if (used.FirstOrDefault(l => !products[l.Id].Uncounted && products[l.Id].Stock < l.Qty) is { Id: var shortId } shortLine && shortId != Guid.Empty)
        {
            return Bad("Used", $"Only {Math.Max(0, products[shortId].Stock):0.###} of {products[shortId].Name} is in stock.");
        }

        var userId = user.UserId()!.Value;
        var now = clock.GetUtcNow();
        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim()[..Math.Min(200, request.Note.Trim().Length)];
        // What was used, at cost; shared over what was made by quantity.
        var cost = used.Sum(l => l.Qty * (products[l.Id].CostPrice ?? 0));
        var madeQty = made.Sum(l => l.Qty);
        var unitCost = madeQty > 0 && cost > 0 ? decimal.Round(cost / madeQty, 2) : (decimal?)null;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        foreach (var (id, qty) in used)
        {
            db.StockMovements.Add(new StockMovement
            {
                ProductId = id, Kind = StockMovementKind.UsedToMake, Quantity = -qty, CostPrice = products[id].CostPrice, RefType = "make", RefId = request.Id,
                Note = note ?? "Used to make", OccurredAt = now, CreatedByUserId = userId,
            });
            products[id].Stock -= qty;
        }

        foreach (var (id, qty) in made)
        {
            var p = products[id];
            db.StockMovements.Add(new StockMovement
            {
                ProductId = id, Kind = StockMovementKind.Made, Quantity = qty, CostPrice = unitCost, RefType = "make", RefId = request.Id,
                Note = note ?? "Made", OccurredAt = now, CreatedByUserId = userId,
            });
            // The made item's cost becomes the average of what it held and what was just made.
            if (unitCost is { } u)
            {
                var before = Math.Max(0, p.Stock);
                p.CostPrice = p.CostPrice is { } old && before > 0 ? decimal.Round(((before * old) + (qty * u)) / (before + qty), 2) : u;
            }

            p.Stock += qty;
        }

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Results.Ok((await LoadAsync(db, request.Id, ct))[0]);
    }

    private static async Task<IResult> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var ids = await db.StockMovements.AsNoTracking().Where(m => m.RefType == "make" && m.RefId != null)
            .GroupBy(m => m.RefId!.Value).Select(g => new { g.Key, At = g.Max(m => m.OccurredAt) }).OrderByDescending(g => g.At).Take(50).Select(g => g.Key).ToListAsync(ct);
        return Results.Ok(await LoadAsync(db, ids, ct));
    }

    private static Task<List<ConversionDto>> LoadAsync(AppDbContext db, Guid id, CancellationToken ct) => LoadAsync(db, [id], ct);

    private static async Task<List<ConversionDto>> LoadAsync(AppDbContext db, IReadOnlyList<Guid> ids, CancellationToken ct)
    {
        var moves = await db.StockMovements.AsNoTracking().Where(m => m.RefType == "make" && m.RefId != null && ids.Contains(m.RefId.Value)).ToListAsync(ct);
        var productIds = moves.Select(m => m.ProductId).Distinct().ToList();
        var names = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        var userIds = moves.Select(m => m.CreatedByUserId).Distinct().ToList();
        var users = await db.Users.AsNoTracking().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        return moves.GroupBy(m => m.RefId!.Value).OrderByDescending(g => g.Max(m => m.OccurredAt)).Select(g =>
        {
            ConversionLine Line(StockMovement m) => new(m.ProductId, names.GetValueOrDefault(m.ProductId) ?? "", Math.Abs(m.Quantity), m.CostPrice);
            var first = g.First();
            return new ConversionDto(g.Key, first.OccurredAt, first.Note is "Used to make" or "Made" ? null : first.Note, users.GetValueOrDefault(first.CreatedByUserId) ?? "—",
                decimal.Round(g.Where(m => m.Kind == StockMovementKind.UsedToMake).Sum(m => -m.Quantity * (m.CostPrice ?? 0)), 2),
                g.Where(m => m.Kind == StockMovementKind.UsedToMake).Select(Line).ToList(), g.Where(m => m.Kind == StockMovementKind.Made).Select(Line).ToList());
        }).ToList();
    }

    private static IResult Bad(string key, string message) => Results.ValidationProblem(new Dictionary<string, string[]> { [key] = [message] });
}
