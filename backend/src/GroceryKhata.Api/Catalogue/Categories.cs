using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// One of the shop's item groups ("Atta &amp; rice"). Every item points at one, so a name is typed once and used the
/// same way on every screen; typing a new name on an item creates it. Names match ignoring case and extra spaces.
/// A merged category is kept (pointing at the one it went into) so a phone that was offline can still sync.
/// <see cref="Product.Category"/> keeps a copy of the name for the many screens that group by it.
/// </summary>
public sealed class Category : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public required string Name { get; set; }

    /// <summary>Lower case, trimmed, single spaces: what makes two spellings the same category.</summary>
    public required string NormalisedName { get; set; }

    /// <summary>The group above it ("Men's wear" › "Shirt" › "Formal" › "Full sleeve"), up to <see cref="Categories.MaxDepth"/> levels.</summary>
    public Guid? ParentId { get; set; }

    /// <summary>How far down the tree it sits: 0 for a top-level group.</summary>
    public int Depth { get; set; }

    /// <summary>The shop's word for this level ("Item", "Type", "Sub-type"), shown as a small tag. Optional.</summary>
    public string? Kind { get; set; }

    public int SortOrder { get; set; }

    public bool IsActive { get; set; } = true;

    public Guid? MergedIntoId { get; set; }

    /// <summary>Filled into a new item of this category when the item doesn't say.</summary>
    public decimal? DefaultGstRate { get; set; }

    public string? DefaultHsn { get; set; }

    public Unit? DefaultUnit { get; set; }

    /// <summary>Days of stock the shop wants on hand for this group.</summary>
    public int? TargetCoverDays { get; set; }

    /// <summary>Days held without a sale before an item counts as not selling (stock health). Default 30.</summary>
    public int? SlowAfterDays { get; set; }
}

public sealed record CategoryDto(Guid Id, string Name, Guid? ParentId, int Depth, string? Kind, int SortOrder, bool IsActive, int Items,
    decimal? DefaultGstRate, string? DefaultHsn, Unit? DefaultUnit, int? TargetCoverDays, int? SlowAfterDays);

public sealed record CategoryRequest(string? Name, Guid? ParentId = null, string? Kind = null, bool IsActive = true, decimal? DefaultGstRate = null, string? DefaultHsn = null,
    Unit? DefaultUnit = null, int? TargetCoverDays = null, int? SlowAfterDays = null);

public sealed record MergeCategoryRequest(Guid IntoId);

/// <summary>Items to put in a group, many at once (up to 500).</summary>
public sealed record MoveItemsRequest(IReadOnlyList<Guid>? ProductIds);

public sealed record CategoryOrderRequest(IReadOnlyList<Guid>? Ids);

public static class Categories
{
    public const int DefaultSlowAfterDays = 30;

    /// <summary>Levels a shop can nest: Category › Item › Type › Sub-type and two more for trades that need them.</summary>
    public const int MaxDepth = 6;

    private static readonly decimal[] GstRates = [0m, 0.25m, 3m, 5m, 12m, 18m, 28m, 40m];

    public static IEndpointRouteBuilder MapCategories(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/categories").WithTags("Items").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapPost("", CreateAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPut("/{id:guid}", UpdateAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/merge", MergeAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/order", OrderAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/items", MoveItemsAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/apply-defaults", ApplyDefaultsAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    /// <summary>"  Atta   &amp; RICE " → "atta &amp; rice".</summary>
    public static string Normalise(string name) => string.Join(' ', name.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)).ToLowerInvariant();

    private static string Tidy(string name) => string.Join(' ', name.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    /// <summary>
    /// The category for a typed name: the existing one (following a merge), or a new one made on the spot. Safe when two
    /// items name a new category at once (the insert skips on conflict).
    /// </summary>
    public static async Task<Category?> ResolveAsync(AppDbContext db, string? name, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return null;
        }

        // A path from the group picker ("Men's wear › Shirt › Formal") means that exact group, when every step exists.
        if (name.Contains('›'))
        {
            var steps = name.Split('›', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).Select(Normalise).ToList();
            if (steps.Count is > 0 and <= MaxDepth)
            {
                var live = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null).ToListAsync(ct);
                Category? at = null;
                foreach (var step in steps)
                {
                    at = live.FirstOrDefault(c => c.ParentId == at?.Id && c.NormalisedName == step);
                    if (at is null) break;
                }

                if (at is not null)
                {
                    return at;
                }
            }

            // A path that doesn't fully exist: its last step is the name, as if typed alone.
            name = name.Split('›', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries).LastOrDefault() ?? "";
            if (name.Length == 0) return null;
        }

        var tidy = Tidy(name);
        tidy = tidy[..Math.Min(60, tidy.Length)];
        var norm = Normalise(tidy);
        // One name can now sit under several parents ("Formal" under Shirt and under Trouser): a typed name means the
        // shallowest one, so an item typed without a path lands where it always did.
        var found = await db.Categories.AsNoTracking().Where(c => c.NormalisedName == norm && c.MergedIntoId == null)
            .OrderBy(c => c.Depth).ThenBy(c => c.SortOrder).FirstOrDefaultAsync(ct);
        // A name that was merged away still means the category it went into (a phone that was offline may send it).
        if (found is null && await db.Categories.AsNoTracking().Where(c => c.NormalisedName == norm && c.MergedIntoId != null).Select(c => c.MergedIntoId).FirstOrDefaultAsync(ct) is { } into)
        {
            found = await db.Categories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == into && c.MergedIntoId == null, ct);
        }
        if (found is null)
        {
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO categories (id, shop_id, name, normalised_name, sort_order, is_active, created_at, updated_at)
                VALUES (gen_random_uuid(), NULLIF(current_setting('app.shop_id', true), '')::uuid, {tidy}, {norm},
                        COALESCE((SELECT max(sort_order) + 1 FROM categories), 0), true, now(), now())
                ON CONFLICT DO NOTHING
                """, ct);
            found = await db.Categories.AsNoTracking().Where(c => c.NormalisedName == norm && c.MergedIntoId == null)
                .OrderBy(c => c.Depth).FirstAsync(ct);
        }

        return found;
    }

    /// <summary>Points the item at the category it names and copies the category's own spelling onto it.</summary>
    public static async Task LinkAsync(AppDbContext db, Product product, CancellationToken ct, Dictionary<string, Category?>? cache = null)
    {
        Category? category;
        var key = product.Category is null ? "" : Normalise(product.Category);
        if (cache is not null && cache.TryGetValue(key, out var hit))
        {
            category = hit;
        }
        else
        {
            category = await ResolveAsync(db, product.Category, ct);
            cache?.TryAdd(key, category);
        }

        (product.CategoryId, product.Category) = (category?.Id, category?.Name);
    }

    private static CategoryDto ToDto(Category c, int items) =>
        new(c.Id, c.Name, c.ParentId, c.Depth, c.Kind, c.SortOrder, c.IsActive, items, c.DefaultGstRate, c.DefaultHsn, c.DefaultUnit, c.TargetCoverDays, c.SlowAfterDays);

    /// <summary>Every category in the shop's order, with how many active items each holds.</summary>
    private static async Task<IReadOnlyList<CategoryDto>> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var counts = await db.Products.AsNoTracking().Where(p => p.IsActive && p.CategoryId != null)
            .GroupBy(p => p.CategoryId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var rows = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null).OrderBy(c => c.SortOrder).ThenBy(c => c.Name).ToListAsync(ct);
        return rows.Select(c => ToDto(c, counts.GetValueOrDefault(c.Id))).ToList();
    }

    private static Dictionary<string, string[]> Check(CategoryRequest r)
    {
        var errors = new Dictionary<string, string[]>();
        if (r.Name is null || Tidy(r.Name).Length is < 1 or > 60) errors["Name"] = ["Enter a name up to 60 letters."];
        if (r.DefaultGstRate is { } g && !GstRates.Contains(g)) errors["DefaultGstRate"] = ["Pick a GST rate."];
        if (r.DefaultHsn is { Length: > 0 } h && (h.Trim().Length is < 4 or > 8 || !h.Trim().All(char.IsAsciiDigit))) errors["DefaultHsn"] = ["HSN is 4 to 8 digits."];
        if (r.TargetCoverDays is < 1 or > 365) errors["TargetCoverDays"] = ["Between 1 and 365 days."];
        if (r.SlowAfterDays is < 7 or > 730) errors["SlowAfterDays"] = ["Between 7 and 730 days."];
        if (r.DefaultUnit is { } u && !Enum.IsDefined(u)) errors["DefaultUnit"] = ["Pick a unit."];
        if (r.Kind is { } k && Tidy(k).Length > 20) errors["Kind"] = ["Up to 20 letters."];
        return errors;
    }

    private static void Apply(Category c, CategoryRequest r)
    {
        c.Kind = string.IsNullOrWhiteSpace(r.Kind) ? null : Tidy(r.Kind);
        (c.IsActive, c.DefaultGstRate, c.DefaultUnit, c.TargetCoverDays, c.SlowAfterDays) = (r.IsActive, r.DefaultGstRate, r.DefaultUnit, r.TargetCoverDays, r.SlowAfterDays);
        c.DefaultHsn = string.IsNullOrWhiteSpace(r.DefaultHsn) ? null : r.DefaultHsn.Trim();
    }

    /// <summary>
    /// A parent must be another live group, not the group itself or anything under it (that would make a loop), and the
    /// group with everything under it must still fit in <see cref="MaxDepth"/> levels. Gives the new depth when it fits.
    /// </summary>
    private static async Task<(int Depth, string? Problem)> ParentProblemAsync(AppDbContext db, Guid? id, Guid? parentId, CancellationToken ct)
    {
        if (parentId is not { } p)
        {
            return (0, id is { } top && await SubtreeHeightAsync(db, top, ct) >= MaxDepth ? $"A group can be at most {MaxDepth} levels deep." : null);
        }

        var all = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null).Select(c => new { c.Id, c.ParentId }).ToDictionaryAsync(c => c.Id, c => c.ParentId, ct);
        if (!all.ContainsKey(p))
        {
            return (0, "Pick a group to put it under.");
        }

        // Walk up from the new parent: meeting this group means it would sit under itself.
        var depth = 1;
        for (Guid? at = p; at is { } a; at = all.GetValueOrDefault(a), depth++)
        {
            if (a == id)
            {
                return (0, "A group can't go under itself or a group inside it.");
            }

            if (depth > MaxDepth + 1)
            {
                break;
            }
        }

        depth--;
        var height = id is { } self ? await SubtreeHeightAsync(db, self, ct) : 1;
        return depth + height > MaxDepth ? (0, $"A group can be at most {MaxDepth} levels deep.") : (depth, null);
    }

    /// <summary>Levels from this group down to its deepest group, counting itself (a group with no children is 1).</summary>
    private static async Task<int> SubtreeHeightAsync(AppDbContext db, Guid id, CancellationToken ct)
    {
        var children = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null && c.ParentId != null).Select(c => new { c.Id, c.ParentId }).ToListAsync(ct);
        var byParent = children.ToLookup(c => c.ParentId!.Value, c => c.Id);
        int Height(Guid g, int guard) => guard > MaxDepth + 2 ? guard : 1 + byParent[g].Select(c => Height(c, guard + 1)).DefaultIfEmpty(0).Max();
        return Height(id, 0);
    }

    /// <summary>After a group moves, every group under it gets its new depth.</summary>
    /// <summary>
    /// For each group inside another, the names of the groups above it, so an offer on "Shirt" also takes in an item in
    /// "Shirt › Formal › Full sleeve". Empty for a shop whose groups are all at the top.
    /// </summary>
    public static async Task<IReadOnlyDictionary<Guid, string[]>> AboveAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null).Select(c => new { c.Id, c.ParentId, c.Name }).ToListAsync(ct);
        if (!rows.Any(r => r.ParentId != null))
        {
            return new Dictionary<Guid, string[]>();
        }

        var byId = rows.ToDictionary(r => r.Id);
        var above = new Dictionary<Guid, string[]>();
        foreach (var row in rows.Where(r => r.ParentId != null))
        {
            var names = new List<string>();
            for (var at = row.ParentId; at is { } id && byId.TryGetValue(id, out var parent) && names.Count < MaxDepth; at = parent.ParentId)
            {
                names.Add(parent.Name);
            }

            above[row.Id] = [.. names];
        }

        return above;
    }

    /// <summary>The item is in a group of this name, or in a group inside one.</summary>
    public static bool InGroup(string? category, Guid? categoryId, string? want, IReadOnlyDictionary<Guid, string[]>? above) =>
        want is not null && ((category is { } c && string.Equals(c, want, StringComparison.OrdinalIgnoreCase))
            || (categoryId is { } id && above?.GetValueOrDefault(id) is { } names && names.Any(n => string.Equals(n, want, StringComparison.OrdinalIgnoreCase))));

    /// <summary>Puts the chosen items in this group (after a ready-made set, the old items move in a few taps).</summary>
    private static async Task<IResult> MoveItemsAsync(Guid id, MoveItemsRequest request, AppDbContext db, CancellationToken ct)
    {
        var ids = (request.ProductIds ?? []).Distinct().ToList();
        if (ids.Count is 0 or > 500)
        {
            return Invalid("ProductIds", "Pick between 1 and 500 items.");
        }

        if (await db.Categories.AsNoTracking().FirstOrDefaultAsync(c => c.Id == id && c.MergedIntoId == null, ct) is not { } target)
        {
            return TypedResults.NotFound();
        }

        var moved = await db.Products.Where(p => ids.Contains(p.Id))
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.CategoryId, target.Id).SetProperty(p => p.Category, target.Name), ct);
        return TypedResults.Ok(new { Moved = moved });
    }

    /// <summary>
    /// The group's GST rate and HSN code onto the items already in it and in the groups inside it. A group inside that
    /// sets its own keeps it for its items. <c>Apply</c> false only counts what would change, for the shopkeeper to confirm.
    /// Units are left alone: changing one would change what the stock count means.
    /// </summary>
    private static async Task<IResult> ApplyDefaultsAsync(Guid id, ApplyDefaultsRequest request, AppDbContext db, CancellationToken ct)
    {
        var live = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null).ToListAsync(ct);
        if (live.FirstOrDefault(c => c.Id == id) is not { } top)
        {
            return TypedResults.NotFound();
        }

        if (top.DefaultGstRate is null && string.IsNullOrEmpty(top.DefaultHsn))
        {
            return Invalid("DefaultGstRate", "Set the group's GST rate or HSN code first.");
        }

        // Each group's own value, or the nearest one above it up to this group.
        var plan = new List<(Guid Group, decimal? Gst, string? Hsn)>();
        var byParent = live.Where(c => c.ParentId != null).ToLookup(c => c.ParentId!.Value);
        void Walk(Category g, decimal? gst, string? hsn, int guard)
        {
            if (guard > MaxDepth + 2) return;
            gst = g.DefaultGstRate ?? gst;
            hsn = string.IsNullOrEmpty(g.DefaultHsn) ? hsn : g.DefaultHsn;
            plan.Add((g.Id, gst, hsn));
            foreach (var child in byParent[g.Id]) Walk(child, gst, hsn, guard + 1);
        }

        Walk(top, null, null, 0);
        var changed = 0;
        foreach (var (group, gst, hsn) in plan)
        {
            var items = db.Products.Where(p => p.CategoryId == group && p.IsActive
                && ((gst != null && p.GstRate != gst) || (hsn != null && p.HsnCode != hsn)));
            changed += request.Apply
                ? await items.ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.GstRate, p => gst ?? p.GstRate)
                    .SetProperty(p => p.HsnCode, p => hsn ?? p.HsnCode), ct)
                : await items.CountAsync(ct);
        }

        return TypedResults.Ok(new { Changed = changed, Applied = request.Apply });
    }

    /// <summary>The GST rate and HSN code a new item in this group takes: the group's own, else the nearest group above's.</summary>
    public static async Task<(decimal? Gst, string? Hsn)> DefaultsAsync(AppDbContext db, Guid id, CancellationToken ct)
    {
        var live = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null).ToListAsync(ct);
        decimal? gst = null;
        string? hsn = null;
        var at = live.FirstOrDefault(c => c.Id == id);
        for (var n = 0; at is not null && n <= MaxDepth + 1 && (gst is null || hsn is null); n++)
        {
            gst ??= at.DefaultGstRate;
            hsn ??= string.IsNullOrEmpty(at.DefaultHsn) ? null : at.DefaultHsn;
            at = at.ParentId is { } up ? live.FirstOrDefault(c => c.Id == up) : null;
        }

        return (gst, hsn);
    }

    private static async Task RedepthAsync(AppDbContext db, Guid id, int depth, CancellationToken ct)
    {
        var live = await db.Categories.Where(c => c.MergedIntoId == null).ToListAsync(ct);
        var byParent = live.Where(c => c.ParentId != null).ToLookup(c => c.ParentId!.Value);
        void Set(Guid g, int d, int guard)
        {
            if (guard > MaxDepth + 2) return;
            foreach (var child in byParent[g])
            {
                child.Depth = d + 1;
                Set(child.Id, d + 1, guard + 1);
            }
        }

        if (live.FirstOrDefault(c => c.Id == id) is { } self)
        {
            self.Depth = depth;
        }

        Set(id, depth, 0);
        await db.SaveChangesAsync(ct);
    }

    /// <summary>Another live group with this name right beside it (same parent).</summary>
    private static Task<bool> SiblingNamedAsync(AppDbContext db, Guid? id, Guid? parentId, string norm, CancellationToken ct) =>
        db.Categories.AnyAsync(c => c.Id != id && c.ParentId == parentId && c.NormalisedName == norm && c.MergedIntoId == null, ct);

    private static async Task<IResult> CreateAsync(CategoryRequest request, AppDbContext db, CancellationToken ct)
    {
        if (Check(request) is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var (depth, problem) = await ParentProblemAsync(db, null, request.ParentId, ct);
        if (problem is not null)
        {
            return Invalid("ParentId", problem);
        }

        var name = Tidy(request.Name!);
        var norm = Normalise(name);
        // The same name beside it is the same group: hand that one back rather than making a second.
        var category = await db.Categories.FirstOrDefaultAsync(c => c.ParentId == request.ParentId && c.NormalisedName == norm && c.MergedIntoId == null, ct);
        if (category is null)
        {
            var order = await db.Categories.Where(c => c.MergedIntoId == null).Select(c => (int?)c.SortOrder).MaxAsync(ct) ?? -1;
            category = new Category { Name = name, NormalisedName = norm, ParentId = request.ParentId, Depth = depth, SortOrder = order + 1 };
            db.Categories.Add(category);
        }

        Apply(category, request);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(category, await db.Products.CountAsync(p => p.IsActive && p.CategoryId == category.Id, ct)));
    }

    /// <summary>Rename (every item follows), move under a group, hide, or set the defaults.</summary>
    private static async Task<IResult> UpdateAsync(Guid id, CategoryRequest request, AppDbContext db, CancellationToken ct)
    {
        if (Check(request) is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var category = await db.Categories.SingleOrDefaultAsync(c => c.Id == id && c.MergedIntoId == null, ct);
        if (category is null)
        {
            return TypedResults.NotFound();
        }

        var (depth, problem) = await ParentProblemAsync(db, id, request.ParentId, ct);
        if (problem is not null)
        {
            return Invalid("ParentId", problem);
        }

        var name = Tidy(request.Name!);
        var norm = Normalise(name);
        if (await SiblingNamedAsync(db, id, request.ParentId, norm, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "There is already a category with that name: merge into it instead.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        (category.Name, category.NormalisedName, category.ParentId) = (name, norm, request.ParentId);
        Apply(category, request);
        await db.SaveChangesAsync(ct);
        await db.Products.Where(p => p.CategoryId == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.Category, name), ct);
        await RedepthAsync(db, id, depth, ct);
        await transaction.CommitAsync(ct);
        return TypedResults.Ok(ToDto(category, await db.Products.CountAsync(p => p.IsActive && p.CategoryId == id, ct)));
    }

    /// <summary>Two names for one group: every item moves into the other, and this one is kept only as a pointer.</summary>
    private static async Task<IResult> MergeAsync(Guid id, MergeCategoryRequest request, AppDbContext db, CancellationToken ct)
    {
        var from = await db.Categories.SingleOrDefaultAsync(c => c.Id == id && c.MergedIntoId == null, ct);
        var into = await db.Categories.SingleOrDefaultAsync(c => c.Id == request.IntoId && c.MergedIntoId == null, ct);
        if (from is null || into is null || from.Id == into.Id)
        {
            return Invalid("IntoId", "Pick another category to merge into.");
        }

        // Merging into a group that sits anywhere under this one would leave it pointing at itself.
        var parents = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null).ToDictionaryAsync(c => c.Id, c => c.ParentId, ct);
        for (Guid? at = into.ParentId; at is { } a; at = parents.GetValueOrDefault(a))
        {
            if (a == from.Id)
            {
                return Invalid("IntoId", "That group sits under this one: move it out first.");
            }
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        (from.MergedIntoId, from.IsActive) = (into.Id, false);
        await db.SaveChangesAsync(ct);
        await db.Products.Where(p => p.CategoryId == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.CategoryId, into.Id).SetProperty(p => p.Category, into.Name), ct);
        await db.Categories.Where(c => c.MergedIntoId == id).ExecuteUpdateAsync(s => s.SetProperty(c => c.MergedIntoId, into.Id), ct);
        // Groups under it move under the one it went into, joining any group there with the same name.
        await MoveChildrenAsync(db, id, into.Id, ct);
        await RedepthAsync(db, into.Id, into.Depth, ct);
        await transaction.CommitAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task MoveChildrenAsync(AppDbContext db, Guid from, Guid into, CancellationToken ct)
    {
        var children = await db.Categories.Where(c => c.ParentId == from && c.MergedIntoId == null).ToListAsync(ct);
        foreach (var child in children)
        {
            var twin = await db.Categories.FirstOrDefaultAsync(c => c.ParentId == into && c.NormalisedName == child.NormalisedName && c.MergedIntoId == null && c.Id != child.Id, ct);
            if (twin is null)
            {
                child.ParentId = into;
                await db.SaveChangesAsync(ct);
                continue;
            }

            (child.MergedIntoId, child.IsActive) = (twin.Id, false);
            await db.SaveChangesAsync(ct);
            await db.Products.Where(p => p.CategoryId == child.Id).ExecuteUpdateAsync(s => s.SetProperty(p => p.CategoryId, twin.Id).SetProperty(p => p.Category, twin.Name), ct);
            await db.Categories.Where(c => c.MergedIntoId == child.Id).ExecuteUpdateAsync(s => s.SetProperty(c => c.MergedIntoId, twin.Id), ct);
            await MoveChildrenAsync(db, child.Id, twin.Id, ct);
        }
    }

    /// <summary>The shop's own order for the chips and lists: the ids top to bottom.</summary>
    private static async Task<IResult> OrderAsync(CategoryOrderRequest request, AppDbContext db, CancellationToken ct)
    {
        var ids = request.Ids ?? [];
        if (ids.Count is 0 or > 1000 || ids.Distinct().Count() != ids.Count)
        {
            return Invalid("Ids", "Send each category once.");
        }

        var rows = await db.Categories.Where(c => ids.Contains(c.Id)).ToListAsync(ct);
        foreach (var c in rows)
        {
            c.SortOrder = ids.ToList().IndexOf(c.Id);
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}

public sealed record ApplyDefaultsRequest(bool Apply = false);
