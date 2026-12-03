using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Billing;

/// <summary>
/// A 👍 or 👎 a shop gave one AI result. Platform data (like AI usage), so the team sees how each AI feature does
/// across shops. Holds no customer data: the note is the shop's own words, cut short.
/// </summary>
public sealed class AiFeedback
{
    public Guid Id { get; set; }

    public Guid ShopId { get; set; }

    /// <summary>counter, collect, ask, purchaseBill, billPhoto, label, other.</summary>
    public string Feature { get; set; } = "";

    public bool Good { get; set; }

    public string? Note { get; set; }

    public DateTimeOffset At { get; set; }
}

/// <summary>
/// What a shop did with one AI read, counted when it saved the result: lines kept exactly as read, changed, removed
/// and added by hand, and how often each field was corrected. Counts only: no names or amounts.
/// </summary>
public sealed class AiOutcome
{
    public Guid Id { get; set; }

    public Guid ShopId { get; set; }

    /// <summary>counter or purchaseBill.</summary>
    public string Feature { get; set; } = "";

    public int Read { get; set; }

    public int Kept { get; set; }

    public int Changed { get; set; }

    public int Removed { get; set; }

    public int Added { get; set; }

    /// <summary>Corrections per field, e.g. {"quantity":2,"rate":1}.</summary>
    public Dictionary<string, int> Fields { get; set; } = [];

    public DateTimeOffset At { get; set; }
}

public sealed record AiOutcomeRequest(string? Feature, int Read, int Kept, int Changed, int Removed, int Added, Dictionary<string, int>? Fields);

/// <summary>Across a feature's saved reads: lines read and what happened to them, and corrections per field.</summary>
public sealed record AiOutcomeTotals(string Feature, int Saves, int Read, int Kept, int Changed, int Removed, int Added, int? KeptPercent, IReadOnlyDictionary<string, int> Fields);

public sealed record AiFeedbackRequest(string? Feature, bool Good, string? Note);

public sealed record AiFeatureScore(string Feature, int Good, int Bad, int? GoodPercent, IReadOnlyList<AiFeedbackNote> Recent);

public sealed record AiFeedbackNote(Guid ShopId, string ShopName, bool Good, string Note, DateTimeOffset At);

public sealed record AiQuality(int Days, int ShopsUsingAi, int CallsThisMonth, IReadOnlyList<AiFeatureScore> Features, IReadOnlyList<AiOutcomeTotals>? Outcomes = null);

public static class AiFeedbacks
{
    public static readonly string[] Features = ["counter", "collect", "ask", "purchaseBill", "billPhoto", "label", "other"];

    public static IEndpointRouteBuilder MapAiFeedback(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/ai/feedback", SaveAsync).WithTags("Billing").RequireAuthorization(Identity.AppPolicies.ShopMember);
        app.MapPost("/api/v1/ai/outcome", OutcomeAsync).WithTags("Billing").RequireAuthorization(Identity.AppPolicies.ShopMember);
        app.MapGet("/api/v1/platform/ai/quality", QualityAsync).WithTags("Platform").RequireAuthorization(Identity.AppPolicies.PlatformAdmin);
        return app;
    }

    private static async Task<IResult> SaveAsync(AiFeedbackRequest request, ITenantContext tenant, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (!Features.Contains(request.Feature))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Feature"] = ["Unknown AI feature."] });
        }

        var note = request.Note?.Trim() is { Length: > 0 } n ? n[..Math.Min(n.Length, 300)] : null;
        db.AiFeedbacks.Add(new AiFeedback { Id = Guid.CreateVersion7(), ShopId = tenant.ShopId, Feature = request.Feature!, Good = request.Good, Note = note, At = clock.GetUtcNow() });
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static readonly string[] OutcomeFeatures = ["counter", "purchaseBill"];

    private static readonly string[] OutcomeFields = ["item", "quantity", "rate", "gst", "discount", "batch", "expiry", "mrp"];

    private static async Task<IResult> OutcomeAsync(AiOutcomeRequest request, ITenantContext tenant, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        int[] counts = [request.Read, request.Kept, request.Changed, request.Removed, request.Added];
        if (!OutcomeFeatures.Contains(request.Feature) || counts.Any(c => c is < 0 or > 500) || request.Kept + request.Changed + request.Removed != request.Read)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Feature"] = ["Send the feature and line counts (kept + changed + removed = read)."] });
        }

        var fields = (request.Fields ?? []).Where(f => OutcomeFields.Contains(f.Key) && f.Value is > 0 and <= 500).ToDictionary(f => f.Key, f => f.Value);
        db.AiOutcomes.Add(new AiOutcome
        {
            Id = Guid.CreateVersion7(), ShopId = tenant.ShopId, Feature = request.Feature!, Read = request.Read, Kept = request.Kept, Changed = request.Changed,
            Removed = request.Removed, Added = request.Added, Fields = fields, At = clock.GetUtcNow(),
        });
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>For the team: 👍/👎 per AI feature over the last days, the latest notes, and this month's AI reads.</summary>
    private static async Task<IResult> QualityAsync(AppDbContext db, TimeProvider clock, int? days, CancellationToken ct)
    {
        var span = Math.Clamp(days ?? 30, 1, 365);
        var since = clock.GetUtcNow().AddDays(-span);
        var rows = await db.AiFeedbacks.AsNoTracking().IgnoreQueryFilters().Where(f => f.At >= since).ToListAsync(ct);
        var shopIds = rows.Where(r => r.Note != null).Select(r => r.ShopId).Distinct().ToList();
        var names = await db.Shops.AsNoTracking().IgnoreQueryFilters().Where(s => shopIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var month = AiAddOn.MonthOf(clock.GetUtcNow());
        var usage = await db.AiUsageMonths.AsNoTracking().Where(u => u.Month == month).ToListAsync(ct);
        var features = Features.Select(f =>
        {
            var mine = rows.Where(r => r.Feature == f).ToList();
            int good = mine.Count(r => r.Good), bad = mine.Count - good;
            return new AiFeatureScore(f, good, bad, mine.Count == 0 ? null : (int)Math.Round(100.0 * good / mine.Count),
                mine.Where(r => r.Note != null).OrderByDescending(r => r.At).Take(10)
                    .Select(r => new AiFeedbackNote(r.ShopId, names.GetValueOrDefault(r.ShopId, "?"), r.Good, r.Note!, r.At)).ToList());
        }).Where(f => f.Good + f.Bad > 0).ToList();
        var outcomes = (await db.AiOutcomes.AsNoTracking().Where(o => o.At >= since).ToListAsync(ct)).GroupBy(o => o.Feature)
            .Select(g =>
            {
                int read = g.Sum(o => o.Read), kept = g.Sum(o => o.Kept);
                var fields = g.SelectMany(o => o.Fields).GroupBy(f => f.Key).ToDictionary(f => f.Key, f => f.Sum(x => x.Value));
                return new AiOutcomeTotals(g.Key, g.Count(), read, kept, g.Sum(o => o.Changed), g.Sum(o => o.Removed), g.Sum(o => o.Added),
                    read == 0 ? null : (int)Math.Round(100.0 * kept / read), fields);
            }).OrderBy(o => o.Feature).ToList();
        return TypedResults.Ok(new AiQuality(span, usage.Count(u => u.Calls > 0), usage.Sum(u => u.Calls), features, outcomes));
    }
}
