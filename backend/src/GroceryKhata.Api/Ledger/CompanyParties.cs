using System.Text.RegularExpressions;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One of our customers as a party in a company's portal: the name the portal knows them by (what is typed into its
/// Party box), with its code and GSTIN if the portal's party list gives them. Each company's portal keeps its own
/// party list, so the same customer is linked once per company. A new party has to be approved in the portal (by the
/// company's TM, then its customer-service team) before sales can go in against it.
/// </summary>
public sealed class CompanyParty : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid SupplierId { get; set; }

    public Guid CustomerId { get; set; }

    public string PortalName { get; set; } = "";

    public string? PortalCode { get; set; }

    public string? PortalGstin { get; set; }

    /// <summary>Approved in the portal. False: added there, waiting for the company's approval.</summary>
    public bool Approved { get; set; } = true;

    public DateTimeOffset? LastUsedAt { get; set; }
}

/// <summary>
/// A customer who bought this company's items, with its portal party if linked. <see cref="Bills"/> and
/// <see cref="LastBill"/>: their bills with the company's items in the last year.
/// </summary>
public sealed record PortalPartyDto(Guid CustomerId, string Name, string? Phone, string? Gstin, int Bills, DateOnly? LastBill, string? PortalName, string? PortalCode,
    string? PortalGstin, bool Approved);

public sealed record PortalPartiesDto(IReadOnlyList<PortalPartyDto> Customers, int Linked, int NotLinked, int WaitingApproval, int WalkInBills);

public sealed record PortalPartyRequest(string? PortalName, string? PortalCode = null, string? PortalGstin = null, bool Approved = true);

public sealed record PortalPartyLink(Guid CustomerId, string? PortalName, string? PortalCode = null, string? PortalGstin = null, bool Approved = true);

public sealed record PortalPartyLinksRequest(IReadOnlyList<PortalPartyLink>? Links);

/// <summary>A line of the portal's party list (its Distributor Party report), as the owner pasted or uploaded it.</summary>
public sealed record PortalPartyRow(string? Name, string? Code = null, string? Gstin = null);

public sealed record PortalPartyMatchRequest(IReadOnlyList<PortalPartyRow>? Rows);

/// <summary>A suggested link: <see cref="By"/> is "gstin" (sure) or "name" (check it).</summary>
public sealed record PortalPartyMatch(Guid CustomerId, string Customer, string PortalName, string? PortalCode, string? PortalGstin, string By);

public sealed record PortalPartyMatchDto(IReadOnlyList<PortalPartyMatch> Matches, int Rows, int Unmatched);

public static partial class CompanyParties
{
    private const int MaxRows = 5000;

    public static IEndpointRouteBuilder MapCompanyParties(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/{id:guid}/portal-parties").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", ListAsync);
        group.MapPut("/{customerId:guid}", SetAsync);
        group.MapPost("/links", LinkManyAsync);
        group.MapPost("/match", MatchAsync);
        return app;
    }

    /// <summary>"M/s. Hotel  Sagar Pvt. Ltd." → "hotel sagar": for matching names typed two ways.</summary>
    internal static string NameKey(string name)
    {
        var text = Words().Replace(name.ToLowerInvariant(), " ");
        text = Filler().Replace($" {text} ", " ");
        return Spaces().Replace(text, " ").Trim();
    }

    [GeneratedRegex(@"[^\p{L}\p{N}]+")]
    private static partial Regex Words();

    [GeneratedRegex(@"\s(m\s?s|messrs|the|pvt|private|ltd|limited|llp|co|company)(?=\s)")]
    private static partial Regex Filler();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();

    /// <summary>The company's linked parties for these customers, approved or not.</summary>
    internal static Task<Dictionary<Guid, CompanyParty>> LinksAsync(AppDbContext db, Guid supplierId, IReadOnlyCollection<Guid> customerIds, CancellationToken ct) =>
        db.CompanyParties.AsNoTracking().Where(p => p.SupplierId == supplierId && customerIds.Contains(p.CustomerId)).ToDictionaryAsync(p => p.CustomerId, ct);

    /// <summary>
    /// Everyone who bought this company's items in the last year, plus anyone already linked, each with its portal
    /// party. Walk-in bills are counted apart: the portal can't take a sale with no party.
    /// </summary>
    private static async Task<IResult> ListAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (!await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var since = IndiaTime.Day(IndiaTime.Today(clock).AddYears(-1)).Start;
        var items = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == id && (s.Dp != null || s.ListPrice != null)).Select(s => s.ProductId).ToListAsync(ct);
        var bills = await db.Bills.AsNoTracking()
            .Where(b => b.CancelledAt == null && b.OccurredAt >= since && db.BillLines.Any(l => l.BillId == b.Id && l.ProductId != null && items.Contains(l.ProductId.Value)))
            .Select(b => new { b.CustomerId, b.OccurredAt }).ToListAsync(ct);
        var bought = bills.Where(b => b.CustomerId != null).GroupBy(b => b.CustomerId!.Value)
            .ToDictionary(g => g.Key, g => (Count: g.Count(), Last: IndiaTime.DayOf(g.Max(b => b.OccurredAt))));
        var links = await db.CompanyParties.AsNoTracking().Where(p => p.SupplierId == id).ToDictionaryAsync(p => p.CustomerId, ct);
        var ids = bought.Keys.Union(links.Keys).ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => ids.Contains(c.Id)).Select(c => new { c.Id, c.Name, c.Phone, c.Gstin }).ToListAsync(ct);

        var rows = customers.Select(c =>
        {
            var link = links.GetValueOrDefault(c.Id);
            var (count, last) = bought.TryGetValue(c.Id, out var b) ? (b.Count, (DateOnly?)b.Last) : (0, null);
            return new PortalPartyDto(c.Id, c.Name, c.Phone, c.Gstin, count, last, link?.PortalName, link?.PortalCode, link?.PortalGstin, link?.Approved ?? false);
        }).OrderBy(r => r.PortalName is not null).ThenByDescending(r => r.Bills).ThenBy(r => r.Name).ToList();
        return TypedResults.Ok(new PortalPartiesDto(rows, rows.Count(r => r.PortalName is not null), rows.Count(r => r.PortalName is null),
            rows.Count(r => r.PortalName is not null && !r.Approved), bills.Count(b => b.CustomerId == null)));
    }

    private static IResult? Problem(string? name, string? code, string? gstin) =>
        name is not { Length: >= 2 and <= 120 } || code is { Length: > 40 } || gstin is { Length: > 15 }
            ? Invalid("PortalName", "Type the party's name as the portal shows it (2 to 120 letters); a code up to 40 and a GSTIN of 15.")
            : null;

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : Spaces().Replace(text.Trim(), " ");

    /// <summary>Links one customer (or changes the link); an empty name takes the link off.</summary>
    private static async Task<IResult> SetAsync(Guid id, Guid customerId, PortalPartyRequest r, AppDbContext db, CancellationToken ct)
    {
        if (!await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct) || !await db.Customers.AsNoTracking().AnyAsync(c => c.Id == customerId, ct))
        {
            return TypedResults.NotFound();
        }

        var (name, code, gstin) = (Clean(r.PortalName), Clean(r.PortalCode), Clean(r.PortalGstin)?.ToUpperInvariant());
        var link = await db.CompanyParties.SingleOrDefaultAsync(p => p.SupplierId == id && p.CustomerId == customerId, ct);
        if (name is null)
        {
            if (link is not null)
            {
                db.CompanyParties.Remove(link);
                await db.SaveChangesAsync(ct);
            }

            return TypedResults.NoContent();
        }

        if (Problem(name, code, gstin) is { } problem)
        {
            return problem;
        }

        Apply(db, link, id, customerId, name, code, gstin, r.Approved);
        return await SaveAsync(db, ct);
    }

    /// <summary>Links many at once, from a matched party list the owner confirmed. All are checked before any is saved.</summary>
    private static async Task<IResult> LinkManyAsync(Guid id, PortalPartyLinksRequest r, AppDbContext db, CancellationToken ct)
    {
        if (!await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var links = r.Links ?? [];
        if (links.Count is 0 or > MaxRows || links.Select(l => l.CustomerId).Distinct().Count() != links.Count)
        {
            return Invalid("Links", $"Send 1 to {MaxRows} links, each customer once.");
        }

        var ids = links.Select(l => l.CustomerId).ToList();
        if (await db.Customers.AsNoTracking().CountAsync(c => ids.Contains(c.Id), ct) != ids.Count)
        {
            return TypedResults.NotFound();
        }

        foreach (var l in links)
        {
            if (Problem(Clean(l.PortalName), Clean(l.PortalCode), Clean(l.PortalGstin)) is { } problem)
            {
                return problem;
            }
        }

        var existing = await db.CompanyParties.Where(p => p.SupplierId == id && ids.Contains(p.CustomerId)).ToDictionaryAsync(p => p.CustomerId, ct);
        foreach (var l in links)
        {
            Apply(db, existing.GetValueOrDefault(l.CustomerId), id, l.CustomerId, Clean(l.PortalName)!, Clean(l.PortalCode), Clean(l.PortalGstin)?.ToUpperInvariant(), l.Approved);
        }

        return await SaveAsync(db, ct);
    }

    private static void Apply(AppDbContext db, CompanyParty? link, Guid supplierId, Guid customerId, string name, string? code, string? gstin, bool approved)
    {
        if (link is null)
        {
            link = new CompanyParty { SupplierId = supplierId, CustomerId = customerId };
            db.CompanyParties.Add(link);
        }

        (link.PortalName, link.PortalCode, link.PortalGstin, link.Approved) = (name, code, gstin, approved);
    }

    private static async Task<IResult> SaveAsync(AppDbContext db, CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            return TypedResults.Conflict(new { message = "This customer was just linked: open the list again." });
        }

        return TypedResults.NoContent();
    }

    /// <summary>
    /// Matches the portal's party list to our customers not yet linked to this company: by GSTIN first (sure), then by
    /// name once filler words are set aside (to check). A portal party is suggested for one customer only, and a name
    /// two customers share is left for the owner. Nothing is saved: the owner confirms, then the links are sent.
    /// </summary>
    private static async Task<IResult> MatchAsync(Guid id, PortalPartyMatchRequest r, AppDbContext db, CancellationToken ct)
    {
        if (!await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var rows = (r.Rows ?? []).Select(x => new PortalPartyRow(Clean(x.Name), Clean(x.Code), Clean(x.Gstin)?.ToUpperInvariant())).Where(x => x.Name is { Length: >= 2 and <= 120 }).ToList();
        if (rows.Count is 0 || (r.Rows?.Count ?? 0) > MaxRows)
        {
            return Invalid("Rows", $"Send the portal's party list: 1 to {MaxRows} lines, each with the party's name.");
        }

        var linked = await db.CompanyParties.AsNoTracking().Where(p => p.SupplierId == id).Select(p => p.CustomerId).ToListAsync(ct);
        var customers = await db.Customers.AsNoTracking().Where(c => !linked.Contains(c.Id)).Select(c => new { c.Id, c.Name, c.Gstin }).ToListAsync(ct);
        var byGstin = customers.Where(c => !string.IsNullOrWhiteSpace(c.Gstin)).GroupBy(c => c.Gstin!.Trim().ToUpperInvariant())
            .Where(g => g.Count() == 1).ToDictionary(g => g.Key, g => g.Single());
        var byName = customers.GroupBy(c => NameKey(c.Name)).Where(g => g.Key.Length > 0 && g.Count() == 1).ToDictionary(g => g.Key, g => g.Single());

        var matches = new List<PortalPartyMatch>();
        var taken = new HashSet<Guid>();
        foreach (var pass in new[] { "gstin", "name" })
        {
            foreach (var row in rows)
            {
                if (matches.Any(m => m.PortalName == row.Name && m.PortalCode == row.Code))
                {
                    continue;
                }

                var customer = pass == "gstin"
                    ? row.Gstin is { } g ? byGstin.GetValueOrDefault(g) : null
                    : byName.GetValueOrDefault(NameKey(row.Name!));
                if (customer is not null && taken.Add(customer.Id))
                {
                    matches.Add(new PortalPartyMatch(customer.Id, customer.Name, row.Name!, row.Code, row.Gstin, pass));
                }
            }
        }

        return TypedResults.Ok(new PortalPartyMatchDto(matches, rows.Count, rows.Count - matches.Count));
    }
}
