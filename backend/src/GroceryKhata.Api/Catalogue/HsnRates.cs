using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>The GST rates the master lists use for an HSN code. Empty <see cref="Rates"/>: the code isn't known, so nothing is checked.</summary>
public sealed record HsnRatesDto(string Hsn, IReadOnlyList<decimal> Rates);

/// <summary>
/// HSN against GST: the usual rate for an HSN code, taken from the platform's master item lists (every trade), so an
/// item saved at 18% under HSN 34011190 (bath soap, 5%) is flagged. It only warns; the shop's rate stands, since a CA may know
/// better. Garments, footwear and made-ups (61–64) take 5% or 18% by piece price, so both are accepted there.
/// </summary>
public static class HsnRates
{
    public static IEndpointRouteBuilder MapHsnRates(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/hsn-rates", async (string? hsn, AppDbContext db, CancellationToken ct) =>
        {
            var code = Clean(hsn);
            if (code is null) return TypedResults.Ok(new HsnRatesDto(hsn ?? "", []));
            var known = await LoadAsync(db, code[..4], ct);
            return TypedResults.Ok(new HsnRatesDto(code, Usual(known, code)));
        }).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopMember);
        return app;
    }

    /// <summary>Master HSN codes with the rates used under each. <paramref name="heading"/>: only codes in that 4-digit heading.</summary>
    public static async Task<Dictionary<string, HashSet<decimal>>> LoadAsync(AppDbContext db, string? heading, CancellationToken ct)
    {
        var query = db.MasterItems.AsNoTracking().Where(m => m.IsActive && m.GstRate != null && m.HsnCode != null);
        if (heading is not null) query = query.Where(m => m.HsnCode!.StartsWith(heading));
        var rows = await query.Select(m => new { m.HsnCode, m.GstRate }).ToListAsync(ct);
        var map = new Dictionary<string, HashSet<decimal>>(StringComparer.Ordinal);
        foreach (var r in rows)
        {
            if (Clean(r.HsnCode) is not { } code) continue;
            if (!map.TryGetValue(code, out var rates)) map[code] = rates = [];
            rates.Add(r.GstRate!.Value);
        }

        return map;
    }

    /// <summary>
    /// The usual rates for <paramref name="hsn"/>: the same code; else the longest master code it starts with (a shop's
    /// 8-digit code under a master's 4-digit one); else every code in its 4-digit heading. Empty: not known.
    /// </summary>
    public static IReadOnlyList<decimal> Usual(Dictionary<string, HashSet<decimal>> known, string hsn)
    {
        HashSet<decimal>? rates = null;
        if (known.TryGetValue(hsn, out var exact)) rates = [.. exact];
        else if (known.Keys.Where(k => hsn.StartsWith(k, StringComparison.Ordinal)).OrderByDescending(k => k.Length).FirstOrDefault() is { } parent) rates = [.. known[parent]];
        else
        {
            var heading = known.Where(k => k.Key.StartsWith(hsn[..4], StringComparison.Ordinal)).SelectMany(k => k.Value).ToHashSet();
            if (heading.Count > 0) rates = heading;
        }

        if (rates is null) return [];
        if (GarmentGst.IsGarment(hsn) && rates.Overlaps([5m, 18m])) rates.UnionWith([5m, 18m]);
        return [.. rates.Order()];
    }

    /// <summary>Whether <paramref name="rate"/> under <paramref name="hsn"/> differs from every usual rate. False when either is missing or the code is unknown.</summary>
    public static bool Mismatch(Dictionary<string, HashSet<decimal>> known, string? hsn, decimal? rate, out IReadOnlyList<decimal> usual)
    {
        usual = [];
        if (rate is not { } r || Clean(hsn) is not { } code) return false;
        usual = Usual(known, code);
        return usual.Count > 0 && !usual.Contains(r);
    }

    /// <summary>The code as digits, or null when it isn't a 4–8 digit HSN/SAC.</summary>
    public static string? Clean(string? hsn)
    {
        var code = hsn?.Trim().Replace(" ", "", StringComparison.Ordinal);
        return code is { Length: >= 4 and <= 8 } && code.All(char.IsAsciiDigit) ? code : null;
    }
}
