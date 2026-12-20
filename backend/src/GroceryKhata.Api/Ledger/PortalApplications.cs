using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One application from the government's public subsidy list, kept once for the whole platform. It is not a shop's data:
/// each farm equipment shop gets its own copy of the farmers in its area (<see cref="SubsidyFarmer"/>), and its phone
/// numbers, notes and follow-up stay only there. The list's caste category is never stored.
/// </summary>
public sealed class PortalApplication : Entity
{
    public required string ReferenceNo { get; set; }

    public string? RegistrationId { get; set; }

    public required string Name { get; set; }

    public string? District { get; set; }

    public string? Block { get; set; }

    public string? Panchayat { get; set; }

    public string? Village { get; set; }

    public required string Implement { get; set; }

    public string? Make { get; set; }

    public DateOnly? AppliedOn { get; set; }

    public string? PortalStatus { get; set; }

    public string? Scheme { get; set; }

    public DateTimeOffset ListedAt { get; set; }
}

/// <summary>What one shop got from an upload.</summary>
public sealed record PortalShopShare(Guid Id, string Name, int Created, int Updated);

public sealed record PortalImportResult(int Created, int Updated, int NewlySelected, int Erased, IReadOnlyList<string> Problems, IReadOnlyList<PortalShopShare> Shops);

/// <summary><see cref="Key"/>: how a shop's areas name the place ("BUXAR|BRAHMPUR").</summary>
public sealed record PortalPlace(string Key, string District, string Block, int Selected, int Total, DateTimeOffset LastListAt);

/// <summary><see cref="Areas"/> null: the shop's own district is used. <see cref="Farmers"/>: applications on the list in its area.</summary>
public sealed record PortalShop(Guid Id, string Name, string? District, IReadOnlyList<string>? Areas, int Farmers);

public sealed record PortalOverview(IReadOnlyList<PortalPlace> Places, IReadOnlyList<PortalShop> Shops);

/// <summary>Districts ("BUXAR") or blocks ("BUXAR|BRAHMPUR"); null goes back to the shop's own district.</summary>
public sealed record FarmerAreasRequest(IReadOnlyList<string>? Areas);

public static class PortalApplications
{
    private sealed record FarmShop(Guid Id, string Name, string? District, string[]? FarmerAreas);

    public static IEndpointRouteBuilder MapPortalApplications(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformSupport).RecordsActivity();
        group.MapGet("/subsidy-list", OverviewAsync);
        group.MapPost("/subsidy-list", ImportAsync);
        group.MapPut("/shops/{id:guid}/farmer-areas", AreasAsync);
        return app;
    }

    /// <summary>"Buxar District" and "BUXAR" are one place.</summary>
    internal static string Key(string? place)
    {
        var text = (place ?? "").Trim().ToUpperInvariant();
        if (text.EndsWith(" DISTRICT", StringComparison.Ordinal)) text = text[..^9];
        return string.Concat(text.Where(char.IsLetterOrDigit));
    }

    private static HashSet<string> AreasOf(FarmShop shop) =>
        shop.FarmerAreas is { } set ? [.. set] : Key(shop.District) is { Length: > 0 } own ? [own] : [];

    private static bool Covers(HashSet<string> areas, string? district, string? block) =>
        areas.Contains(Key(district)) || areas.Contains($"{Key(district)}|{Key(block)}");

    private static IQueryable<FarmShop> FarmShops(AppDbContext db, Guid? only = null)
    {
        var farm = ShopTypes.Name(ShopType.AgriEquipment);
        return db.Shops.AsNoTracking().Where(s => s.IsActive && (only == null || s.Id == only) && (s.Type == ShopType.AgriEquipment || s.ExtraTypes.Contains(farm)))
            .OrderBy(s => s.Name).Select(s => new FarmShop(s.Id, s.Name, s.District, s.FarmerAreas));
    }

    private static async Task<PortalOverview> OverviewAsync(AppDbContext db, CancellationToken ct)
    {
        var raw = await db.PortalApplications.AsNoTracking().GroupBy(a => new { a.District, a.Block })
            .Select(g => new { g.Key.District, g.Key.Block, Selected = g.Count(a => a.Scheme != null), Total = g.Count(), Last = g.Max(a => a.ListedAt) }).ToListAsync(ct);
        var places = raw.GroupBy(p => $"{Key(p.District)}|{Key(p.Block)}")
            .Select(g => new PortalPlace(g.Key, g.First().District ?? "", g.First().Block ?? "", g.Sum(p => p.Selected), g.Sum(p => p.Total), g.Max(p => p.Last)))
            .OrderBy(p => p.Key, StringComparer.Ordinal).ToList();
        var shops = (await FarmShops(db).ToListAsync(ct)).Select(s =>
        {
            var areas = AreasOf(s);
            return new PortalShop(s.Id, s.Name, s.District, s.FarmerAreas, places.Where(p => Covers(areas, p.District, p.Block)).Sum(p => p.Total));
        }).ToList();
        return new PortalOverview(places, shops);
    }

    /// <summary>Adds a part of the downloaded list once, then gives every farm equipment shop the farmers in its area.</summary>
    private static async Task<IResult> ImportAsync(FarmerImportRequest request, AppDbContext db, IServiceScopeFactory scopes, TimeProvider clock, CancellationToken ct)
    {
        if (request.ImportId == Guid.Empty) return Invalid("ImportId", "The app must send an ID for every upload.");
        if (request.Rows is not { Count: > 0 } sent) return Invalid("Rows", "The list is empty.");
        if (sent.Count > SubsidyFarmers.MaxRows) return Invalid("Rows", $"Send at most {SubsidyFarmers.MaxRows} rows at a time.");

        var problems = new List<string>();
        var rows = SubsidyFarmers.Usable(sent, problems);
        var numbers = rows.Keys.ToList();
        var have = await db.PortalApplications.Where(a => numbers.Contains(a.ReferenceNo)).ToDictionaryAsync(a => a.ReferenceNo, ct);
        var now = clock.GetUtcNow();
        int created = 0, updated = 0, fresh = 0;
        foreach (var (number, row) in rows)
        {
            var scheme = SubsidyFarmers.Clean(row.Scheme, 40);
            if (!have.TryGetValue(number, out var a))
            {
                a = new PortalApplication { ReferenceNo = number, Name = "", Implement = "", CreatedAt = now, UpdatedAt = now };
                db.PortalApplications.Add(a);
                created++;
            }
            else
            {
                updated++;
                if (a.Scheme is null && scheme is not null) fresh++;
            }

            a.RegistrationId = SubsidyFarmers.Clean(row.RegistrationId, 30) ?? a.RegistrationId;
            a.Name = SubsidyFarmers.Clean(row.Name)!;
            a.Implement = SubsidyFarmers.Clean(row.Implement, 200)!;
            a.District = SubsidyFarmers.Clean(row.District) ?? a.District;
            a.Block = SubsidyFarmers.Clean(row.Block) ?? a.Block;
            a.Panchayat = SubsidyFarmers.Clean(row.Panchayat) ?? a.Panchayat;
            a.Village = SubsidyFarmers.Clean(row.Village) ?? a.Village;
            a.Make = SubsidyFarmers.Clean(row.Make);
            a.AppliedOn = row.AppliedOn ?? a.AppliedOn;
            a.PortalStatus = SubsidyFarmers.Clean(row.Status, 40);
            a.Scheme = scheme;
            a.ListedAt = now;
        }

        await db.SaveChangesAsync(ct);

        var shares = new List<PortalShopShare>();
        foreach (var shop in await FarmShops(db).ToListAsync(ct))
        {
            var areas = AreasOf(shop);
            var mine = rows.Values.Where(r => Covers(areas, r.District, r.Block)).ToList();
            if (mine.Count == 0) continue;
            var got = await AddToShopAsync(shop.Id, request.ImportId, mine, scopes, clock, ct);
            shares.Add(new PortalShopShare(shop.Id, shop.Name, got.Created, got.Updated));
        }

        return TypedResults.Ok(new PortalImportResult(created, updated, fresh, 0, problems, shares));
    }

    /// <summary>Sets which farmers a shop gets, and gives it those already on the list. Farmers it has stay, with its follow-up.</summary>
    private static async Task<IResult> AreasAsync(Guid id, FarmerAreasRequest request, AppDbContext db, IServiceScopeFactory scopes, TimeProvider clock, CancellationToken ct)
    {
        var areas = request.Areas?.Select(a => string.Join('|', (a ?? "").Split('|', 2).Select(Key))).Where(a => a.Length > 0).Distinct().ToArray();
        if (areas is { Length: > 600 } || areas?.Any(a => a.Length > 170) == true) return Invalid("Areas", "Choose fewer areas.");
        if (await FarmShops(db, id).SingleOrDefaultAsync(ct) is not { } shop) return Invalid("Shop", "Only an open farm equipment shop can have this list.");

        await db.Shops.Where(s => s.Id == id).ExecuteUpdateAsync(x => x.SetProperty(s => s.FarmerAreas, areas), ct);
        var set = AreasOf(shop with { FarmerAreas = areas });
        var places = (await db.PortalApplications.AsNoTracking().Select(a => new { a.District, a.Block }).Distinct().ToListAsync(ct)).Where(p => Covers(set, p.District, p.Block)).ToList();
        var importId = Guid.CreateVersion7();
        int created = 0, updated = 0;
        foreach (var place in places)
        {
            var rows = await db.PortalApplications.AsNoTracking().Where(a => a.District == place.District && a.Block == place.Block)
                .Select(a => new FarmerRow(a.ReferenceNo, a.RegistrationId, a.Name, a.District, a.Block, a.Panchayat, a.Village, a.Implement, a.Make, a.AppliedOn, a.Scheme, a.PortalStatus)).ToListAsync(ct);
            foreach (var part in rows.Chunk(SubsidyFarmers.MaxRows))
            {
                var got = await AddToShopAsync(id, importId, part, scopes, clock, ct);
                created += got.Created;
                updated += got.Updated;
            }
        }

        return TypedResults.Ok(new PortalShopShare(id, shop.Name, created, updated));
    }

    /// <summary>Works as that shop, in a scope of its own, so row-level security still applies.</summary>
    private static async Task<FarmerImportResult> AddToShopAsync(Guid shopId, Guid importId, IReadOnlyList<FarmerRow> rows, IServiceScopeFactory scopes, TimeProvider clock, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(shopId);
        return await SubsidyFarmers.AddRowsAsync(importId, rows, scope.ServiceProvider.GetRequiredService<AppDbContext>(), clock, ct);
    }
}
