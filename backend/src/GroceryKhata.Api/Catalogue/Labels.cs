using System.Security.Claims;
using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// The shop's own label paper, by name: a thermal roll with 1 to 4 labels across, or an A4 sticker sheet that isn't one
/// of the common ones. Sizes in millimetres.
/// </summary>
public sealed class LabelSize : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public required string Name { get; set; }

    public bool Roll { get; set; }

    public decimal Width { get; set; }

    public decimal Height { get; set; }

    /// <summary>Labels side by side.</summary>
    public int Across { get; set; }

    /// <summary>Rows on a sheet; 1 on a roll.</summary>
    public int Down { get; set; }

    public decimal Top { get; set; }

    public decimal Left { get; set; }

    public decimal GapX { get; set; }

    public decimal GapY { get; set; }
}

/// <summary>Labels printed once: which items, how many, and how they looked, so the same labels can be printed again.</summary>
public sealed class LabelPrint : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid ByUserId { get; set; }

    public required string Design { get; set; }

    /// <summary>The paper's name when it was printed.</summary>
    public required string Paper { get; set; }

    public int Labels { get; set; }

    /// <summary>JSON: the items (<see cref="LabelPrintLine"/>).</summary>
    public required string Lines { get; set; }

    /// <summary>JSON the app keeps for itself: paper, what is shown, and the dates and batches typed.</summary>
    public required string Setup { get; set; }
}

public sealed record LabelSizeDto(Guid Id, string? Name, bool Roll, decimal Width, decimal Height, int Across, int Down = 1, decimal Top = 0, decimal Left = 0, decimal GapX = 0, decimal GapY = 0);

public sealed record LabelPrintLine(Guid ProductId, string Name, int Count);

public sealed record LabelPrintRequest(Guid Id, string? Design, string? Paper, IReadOnlyList<LabelPrintLine>? Lines, JsonElement Setup);

public sealed record LabelPrintDto(Guid Id, DateTimeOffset At, string? By, string Design, string Paper, int Labels, IReadOnlyList<LabelPrintLine> Lines, JsonElement Setup);

public static class Labels
{
    /// <summary>Own sizes a shop can keep, and prints it can look back on: older prints drop off.</summary>
    public const int MaxSizes = 20, KeptPrints = 100;

    private static readonly string[] Designs = ["simple", "price", "clothes", "medicine", "packed"];

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static IEndpointRouteBuilder MapLabels(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Labels").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/label-sizes", async (AppDbContext db, CancellationToken ct) =>
            (await db.LabelSizes.AsNoTracking().OrderBy(s => s.Name).ToListAsync(ct)).Select(ToDto).ToList());
        group.MapPut("/label-sizes/{id:guid}", SaveSizeAsync);
        group.MapDelete("/label-sizes/{id:guid}", async (Guid id, AppDbContext db, CancellationToken ct) =>
        {
            await db.LabelSizes.Where(s => s.Id == id).ExecuteDeleteAsync(ct);
            return TypedResults.NoContent();
        });
        group.MapGet("/label-prints", PrintsAsync);
        group.MapPost("/label-prints", AddPrintAsync);
        return app;
    }

    private static LabelSizeDto ToDto(LabelSize s) => new(s.Id, s.Name, s.Roll, s.Width, s.Height, s.Across, s.Down, s.Top, s.Left, s.GapX, s.GapY);

    /// <summary>What is wrong with a size, or null: every label must fit its paper (an A4 sheet, or a roll up to 120 mm wide).</summary>
    public static string? Problem(LabelSizeDto s)
    {
        if (s.Width is < 10 or > 210 || s.Height is < 8 or > 297)
        {
            return "Enter the label's width (10 to 210 mm) and height (8 to 297 mm).";
        }

        if (s.Top is < 0 or > 60 || s.Left is < 0 or > 60 || s.GapX is < 0 or > 30 || s.GapY is < 0 or > 30)
        {
            return "Margins can be up to 60 mm and gaps up to 30 mm.";
        }

        if (new[] { s.Width, s.Height, s.Top, s.Left, s.GapX, s.GapY }.Any(v => decimal.Round(v, 1) != v))
        {
            return "Give sizes to one decimal, like 38.1.";
        }

        if (s.Across < 1 || s.Across > (s.Roll ? 4 : 10) || s.Down < 1 || s.Down > (s.Roll ? 1 : 30))
        {
            return s.Roll ? "A roll has 1 to 4 labels across." : "A sheet has up to 10 labels across and 30 down.";
        }

        var wide = (s.Across * s.Width) + ((s.Across - 1) * s.GapX) + (s.Left * (s.Roll ? 2 : 1));
        var tall = (s.Down * s.Height) + ((s.Down - 1) * s.GapY) + s.Top;
        return s.Roll
            ? wide > 120 ? "These labels come to more than 120 mm across: label printers aren't that wide." : null
            : wide > 210.5m || tall > 297.5m ? "These labels don't fit an A4 sheet (210 x 297 mm)." : null;
    }

    private static async Task<IResult> SaveSizeAsync(Guid id, LabelSizeDto request, AppDbContext db, CancellationToken ct)
    {
        var name = string.Join(' ', (request.Name ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries));
        var problem = name.Length is < 1 or > 40 ? "Give the size a name (up to 40 letters)." : Problem(request);
        if (problem is null && await db.LabelSizes.AnyAsync(s => s.Id != id && s.Name.ToLower() == name.ToLower(), ct))
        {
            problem = "You already have a size with this name.";
        }

        var size = await db.LabelSizes.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (problem is null && size is null && await db.LabelSizes.CountAsync(ct) >= MaxSizes)
        {
            problem = $"You can keep {MaxSizes} sizes. Delete one you don't use.";
        }

        if (problem is not null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Size"] = [problem] });
        }

        if (size is null)
        {
            db.LabelSizes.Add(size = new LabelSize { Id = id, Name = name });
        }

        (size.Name, size.Roll, size.Width, size.Height, size.Across, size.Down) = (name, request.Roll, request.Width, request.Height, request.Across, request.Down);
        (size.Top, size.Left, size.GapX, size.GapY) = (request.Top, request.Left, request.GapX, request.GapY);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(size));
    }

    private static async Task<List<LabelPrintDto>> PrintsAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.LabelPrints.AsNoTracking().OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id).Take(50).ToListAsync(ct);
        var ids = rows.Select(r => r.ByUserId).Distinct().ToList();
        var names = await db.Users.AsNoTracking().Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        return rows.Select(r => new LabelPrintDto(r.Id, r.CreatedAt, names.GetValueOrDefault(r.ByUserId), r.Design, r.Paper, r.Labels,
            JsonSerializer.Deserialize<List<LabelPrintLine>>(r.Lines, Json) ?? [], JsonSerializer.Deserialize<JsonElement>(r.Setup))).ToList();
    }

    /// <summary>Notes a print. Its items now carry their price, so they leave the reprint list. Sent twice, it counts once.</summary>
    private static async Task<IResult> AddPrintAsync(LabelPrintRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var lines = (request.Lines ?? []).Where(l => l.Count > 0).ToList();
        var paper = (request.Paper ?? "").Trim();
        var setup = request.Setup.ValueKind == JsonValueKind.Object ? request.Setup.GetRawText() : "";
        if (request.Id == Guid.Empty || !Designs.Contains(request.Design) || paper.Length is < 1 or > 80 || lines.Count is < 1 or > 500
            || lines.Any(l => l.Count > 500 || string.IsNullOrWhiteSpace(l.Name) || l.Name.Length > 200) || setup.Length is < 2 or > 60_000)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["Choose the items and how many labels of each (up to 500)."] });
        }

        if (await db.LabelPrints.AnyAsync(p => p.Id == request.Id, ct))
        {
            return TypedResults.NoContent();
        }

        db.LabelPrints.Add(new LabelPrint
        {
            Id = request.Id, ByUserId = user.UserId()!.Value, Design = request.Design!, Paper = paper, Labels = lines.Sum(l => l.Count),
            Lines = JsonSerializer.Serialize(lines, Json), Setup = setup,
        });
        await db.SaveChangesAsync(ct);

        var (ids, now) = (lines.Select(l => l.ProductId).Distinct().ToList(), clock.GetUtcNow());
        await db.Products.Where(p => ids.Contains(p.Id)).ExecuteUpdateAsync(s => s.SetProperty(p => p.LabelPrintedAt, now), ct);
        var old = await db.LabelPrints.OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id).Skip(KeptPrints).Select(p => p.Id).ToListAsync(ct);
        if (old.Count > 0)
        {
            await db.LabelPrints.Where(p => old.Contains(p.Id)).ExecuteDeleteAsync(ct);
        }

        return TypedResults.NoContent();
    }
}
