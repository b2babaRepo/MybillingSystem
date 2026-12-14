using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// The size of each piece on a line sold or bought by measure, and how many pieces: 3 sheets of 8×4 ft (96 sq ft),
/// 10 lengths of beading at 7 ft (70 running ft), 6 planks of 12 ft × 6 in × 2 in (6 cft). Feet for lengths and
/// sheet sides; inches for the width and thickness of timber, as timber marts measure it.
/// </summary>
public sealed record LineSize(decimal Pieces, decimal Length, decimal? Width = null, decimal? Thickness = null, decimal? Girth = null);

/// <summary>Pieces of one size coming in or going out (a sale takes them out, a purchase brings them in), beside the item's stock in its unit.</summary>
public sealed class SheetMove : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid ProductId { get; set; }

    /// <summary>"8×4", "7 ft", "12′×6″×2″": the size as printed.</summary>
    public required string Size { get; set; }

    /// <summary>Plus in, minus out.</summary>
    public decimal Pieces { get; set; }

    /// <summary>"bill", "purchase" or "count", and that document's id.</summary>
    public required string RefType { get; set; }

    public Guid? RefId { get; set; }

    public DateTimeOffset OccurredAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}

public sealed record SheetCountRequest(string Size, decimal Pieces);

/// <summary>Pieces on hand of one size: <see cref="Measure"/> is what they add up to in the item's unit.</summary>
public sealed record SheetStockDto(Guid ProductId, string Size, decimal Pieces, decimal? Measure);

public static class SheetSizes
{
    /// <summary>The units a line can be measured in by size.</summary>
    public static bool Measured(Unit unit) => unit is Unit.SqFt or Unit.RunningFt or Unit.Cft or Unit.Metre;

    /// <summary>
    /// How much one piece is in <paramref name="unit"/> and the size's label, or a reason it won't do. Sq ft is length ×
    /// width in feet; running feet and metres are the length; cft is length (ft) × width (in) × thickness (in) ÷ 144.
    /// </summary>
    public static (decimal PerPiece, string Label)? Measure(Unit unit, LineSize size, out string? problem)
    {
        problem = null;
        static bool Bad(decimal? v, decimal most) => v is not { } x || x <= 0 || x > most || decimal.Round(x, 2) != x;
        if (size.Pieces <= 0 || size.Pieces > 100_000 || decimal.Round(size.Pieces, 3) != size.Pieces)
        {
            problem = "Pieces must be above 0.";
            return null;
        }

        if (Bad(size.Length, 200))
        {
            problem = "Give the length, up to 200, with at most two decimals.";
            return null;
        }

        switch (unit)
        {
            case Unit.SqFt:
                if (Bad(size.Width, 200))
                {
                    problem = "Give the width in feet too (8×4).";
                    return null;
                }

                return (size.Length * size.Width!.Value, $"{N(size.Length)}×{N(size.Width!.Value)}");
            case Unit.RunningFt:
                return (size.Length, $"{N(size.Length)} ft");
            case Unit.Metre:
                return (size.Length, $"{N(size.Length)} m");
            case Unit.Cft when size.Girth is not null:
                // A round log by the Hoppus rule timber marts use: (girth ÷ 4)² × length ÷ 144, girth in inches at the middle.
                if (Bad(size.Girth, 600))
                {
                    problem = "Give the girth in inches, up to 600.";
                    return null;
                }

                return (Hoppus(size.Length, size.Girth!.Value), $"{N(size.Length)}′ G{N(size.Girth!.Value)}″");
            case Unit.Cft:
                if (Bad(size.Width, 120) || Bad(size.Thickness, 120))
                {
                    problem = "Give the width and thickness in inches too (12 ft × 6 in × 2 in).";
                    return null;
                }

                return (size.Length * size.Width!.Value * size.Thickness!.Value / 144m, $"{N(size.Length)}′×{N(size.Width!.Value)}″×{N(size.Thickness!.Value)}″");
            default:
                problem = "Only items sold by sq ft, running ft, cft or metre take a size.";
                return null;
        }
    }

    /// <summary>Cft of a round log by the Hoppus rule: (girth in inches ÷ 4)² × length in feet ÷ 144.</summary>
    public static decimal Hoppus(decimal length, decimal girth) => girth / 4m * (girth / 4m) * length / 144m;

    /// <summary>The quantity a sized line comes to: pieces × one piece, to three decimals.</summary>
    public static decimal Quantity(decimal pieces, decimal perPiece) => decimal.Round(pieces * perPiece, 3);

    private static string N(decimal v) => v.ToString("0.##", System.Globalization.CultureInfo.InvariantCulture);

    /// <summary>Pieces on hand by size, for one item or all: sizes that came to nothing are left out.</summary>
    public static async Task<List<SheetStockDto>> OnHandAsync(AppDbContext db, Guid? productId, CancellationToken ct)
    {
        var rows = await db.SheetMoves.AsNoTracking().Where(m => productId == null || m.ProductId == productId)
            .GroupBy(m => new { m.ProductId, m.Size }).Select(g => new { g.Key.ProductId, g.Key.Size, Pieces = g.Sum(m => m.Pieces) })
            .Where(g => g.Pieces != 0).ToListAsync(ct);
        var ids = rows.Select(r => r.ProductId).Distinct().ToList();
        var units = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Unit, ct);
        return rows.Select(r => new SheetStockDto(r.ProductId, r.Size, r.Pieces, PerPiece(units.GetValueOrDefault(r.ProductId), r.Size) is { } per ? Quantity(r.Pieces, per) : null))
            .OrderBy(r => r.ProductId).ThenBy(r => r.Size, StringComparer.Ordinal).ToList();
    }

    /// <summary>Reads a label back ("8×4" → 32 for sq ft): null when it can't.</summary>
    public static decimal? PerPiece(Unit unit, string label)
    {
        // A round log: "12′ G48″".
        if (unit == Unit.Cft && label.Split(" G", StringSplitOptions.TrimEntries) is [var l, var g]
            && decimal.TryParse(l.Replace("′", ""), System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var logLength)
            && decimal.TryParse(g.Replace("″", ""), System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var girth))
        {
            return Hoppus(logLength, girth);
        }

        var parts = label.Replace("ft", "").Replace("m", "").Replace("′", "").Replace("″", "").Split('×', StringSplitOptions.TrimEntries);
        var nums = new List<decimal>();
        foreach (var part in parts)
        {
            if (!decimal.TryParse(part, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var n))
            {
                return null;
            }

            nums.Add(n);
        }

        return unit switch
        {
            Unit.SqFt when nums.Count == 2 => nums[0] * nums[1],
            Unit.RunningFt or Unit.Metre when nums.Count == 1 => nums[0],
            Unit.Cft when nums.Count == 3 => nums[0] * nums[1] * nums[2] / 144m,
            _ => null,
        };
    }

    public static IEndpointRouteBuilder MapSheetSizes(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Items").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/sheets", async (AppDbContext db, CancellationToken ct) => Results.Ok(await OnHandAsync(db, null, ct)));
        group.MapGet("/products/{id:guid}/sheets", async (Guid id, AppDbContext db, CancellationToken ct) => Results.Ok(await OnHandAsync(db, id, ct)));

        // A count of one size on the shelf (opening, or after a stocktake): the difference is booked, the item's stock in its unit isn't touched.
        group.MapPost("/products/{id:guid}/sheets/count", async (Guid id, SheetCountRequest request, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct) =>
        {
            var product = await db.Products.AsNoTracking().SingleOrDefaultAsync(p => p.Id == id, ct);
            if (product is null)
            {
                return Results.NotFound();
            }

            var size = request.Size?.Trim() ?? "";
            if (!Measured(product.Unit) || size.Length is < 1 or > 30 || PerPiece(product.Unit, size) is null
                || request.Pieces < 0 || request.Pieces > 100_000 || decimal.Round(request.Pieces, 3) != request.Pieces)
            {
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["Size"] = ["Give a size like 8×4 and the pieces on the shelf."] });
            }

            var now = await db.SheetMoves.Where(m => m.ProductId == id && m.Size == size).SumAsync(m => (decimal?)m.Pieces, ct) ?? 0;
            if (now != request.Pieces)
            {
                // The sheets found or missing move the item's stock too: 2 sheets of 8×4 short is 64 sq ft out, as a count correction.
                var moveId = Guid.CreateVersion7();
                var change = Quantity(request.Pieces - now, PerPiece(product.Unit, size)!.Value);
                await using var transaction = await db.Database.BeginTransactionAsync(ct);
                db.SheetMoves.Add(new SheetMove
                {
                    ProductId = id, Size = size, Pieces = request.Pieces - now, RefType = "count", RefId = moveId, OccurredAt = clock.GetUtcNow(),
                    CreatedByUserId = user.UserId()!.Value,
                });
                if (change != 0)
                {
                    db.StockMovements.Add(new StockMovement
                    {
                        Id = moveId, ProductId = id, Kind = StockMovementKind.Adjustment, Reason = StockReason.CountCorrection, Quantity = change,
                        CostPrice = product.CostPrice, Note = $"Size count: {size}", OccurredAt = clock.GetUtcNow(),
                        CreatedByUserId = user.UserId()!.Value,
                    });
                }

                await db.SaveChangesAsync(ct);
                if (change != 0)
                {
                    await db.Products.Where(p => p.Id == id).ExecuteUpdateAsync(x => x.SetProperty(p => p.Stock, p => p.Stock + change), ct);
                    await Batches.AdjustAsync(db, id, change, ct);
                }

                await transaction.CommitAsync(ct);
            }

            return Results.Ok(await OnHandAsync(db, id, ct));
        }).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }
}
