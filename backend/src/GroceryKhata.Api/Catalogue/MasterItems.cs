using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// One item on the platform's master list for a trade ("kirana", "hardware"): what a shop of that trade picks its items
/// from. Shared by every shop, owned by none (no row-level security). An item sold in two trades has a row in each.
/// </summary>
public sealed class MasterItem
{
    public int Id { get; set; }

    /// <summary>The trade as the app writes it ("building_materials").</summary>
    public required string Trade { get; set; }

    public required string Category { get; set; }

    /// <summary>The name shops see; <see cref="NameHi"/> is the Hindi one when there is one.</summary>
    public required string Name { get; set; }

    public string? NameHi { get; set; }

    public Unit Unit { get; set; }

    /// <summary>Null when not checked: the shop sets it. A CA should confirm rates before they are filled in.</summary>
    public decimal? GstRate { get; set; }

    public string? HsnCode { get; set; }

    /// <summary>The grocery common-list item it stands for, so households' lists still find it.</summary>
    public int? CatalogueItemId { get; set; }

    /// <summary>False: no longer offered to new picks. Shops that took it keep their copy. Never deleted.</summary>
    public bool IsActive { get; set; } = true;

    /// <summary>The sizes it comes in ("500 g", "1 kg"): a shop that picks it gets one item per size, sold by the packet. Empty: one loose item.</summary>
    public List<string> PackSizes { get; set; } = [];

    /// <summary>When the platform team last set its photo (<see cref="MasterItemImage"/>); null: none yet.</summary>
    public DateTimeOffset? ImageAt { get; set; }

    /// <summary>The photo's credit line, when its source needs one; shops otherwise show "Representative image".</summary>
    public string? ImageCredit { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    /// <summary>When an admin added it; null for the list the app started with. Shops see it as new for a while after.</summary>
    public DateTimeOffset? CreatedAt { get; set; }

    /// <summary>An admin chose this category: start-up re-grouping from the built-in lists leaves it where it is.</summary>
    public bool CategoryPinned { get; set; }
}

/// <summary>
/// An item a shop asks to have on its trade's master list. Admins approve it (it becomes a master item) or turn it
/// down. Read across shops by admins, so it carries the shop's name and has no row-level security.
/// </summary>
public sealed class MasterSuggestion
{
    public int Id { get; set; }

    public Guid ShopId { get; set; }

    public required string ShopName { get; set; }

    public required string Trade { get; set; }

    public required string Category { get; set; }

    public required string Name { get; set; }

    public Unit Unit { get; set; }

    public string? Note { get; set; }

    public SuggestionStatus Status { get; set; }

    /// <summary>The master item it became, once approved.</summary>
    public int? MasterItemId { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? DecidedAt { get; set; }
}

public enum SuggestionStatus
{
    Pending,
    Approved,
    Rejected,
}

public sealed record SuggestRequest(string? Trade, string? Category, string? Name, Unit? Unit, string? Note);

public sealed record SuggestionDto(int Id, string ShopName, string Trade, string Category, string Name, Unit Unit, string? Note, SuggestionStatus Status, int? MasterItemId, DateTimeOffset CreatedAt);

/// <summary>The master list's GST rate or HSN for an item the shop has differs from the shop's own.</summary>
public sealed record MasterChangeDto(Guid ProductId, string ProductName, decimal? GstFrom, decimal? GstTo, string? HsnFrom, string? HsnTo);

/// <summary>What the master list offers a shop: corrections to its items, and items added to its trades lately that it doesn't have.</summary>
public sealed record MasterUpdatesDto(IReadOnlyList<MasterChangeDto> Changes, IReadOnlyList<MasterItemDto> NewItems);

public sealed record ApplyChangesRequest(IReadOnlyList<Guid>? ProductIds);

public sealed record MasterItemDto(int Id, string Trade, string Category, string Name, string? NameHi, Unit Unit, decimal? GstRate, string? HsnCode, bool IsActive, IReadOnlyList<string> PackSizes,
    DateTimeOffset? ImageAt = null, string? ImageCredit = null, bool Popular = false);

public sealed record MasterItemRequest(string? Trade, string? Category, string? Name, string? NameHi, Unit? Unit, decimal? GstRate, string? HsnCode, bool? IsActive = null, IReadOnlyList<string>? PackSizes = null);

/// <summary><see cref="Sizes"/>: for an item with pack sizes, the sizes the shop sells (by master id); none listed = every size.</summary>
public sealed record PickRequest(IReadOnlyList<int>? Ids, IReadOnlyDictionary<int, IReadOnlyList<string>>? Sizes = null);

/// <summary>One line per item: name, Hindi name, category, unit, GST %, HSN, pack sizes split by "|". Existing names in the trade are updated.</summary>
public sealed record MasterImportRequest(string? Trade, string? Text);

public sealed record MasterImportResult(int Added, int Updated, IReadOnlyList<string> Problems);

public static partial class MasterItems
{
    public static IEndpointRouteBuilder MapMasterItems(this IEndpointRouteBuilder app)
    {
        // Shops: the lists of their own trades, and picking from them.
        app.MapGet("/api/v1/master-items", ShopListAsync).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopMember);
        app.MapPost("/api/v1/products/from-master", PickAsync).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopMember);
        app.MapGet("/api/v1/master-items/updates", UpdatesAsync).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopMember);
        app.MapPost("/api/v1/master-items/updates/apply", ApplyChangesAsync).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopMember);
        app.MapPost("/api/v1/master-items/suggest", SuggestAsync).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopMember);

        // Platform admins look after the lists.
        var admin = app.MapGroup("/api/v1/platform/master-items").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdmin).RecordsActivity();
        admin.MapGet("", AdminListAsync);
        admin.MapPost("", AddAsync).RequireAuthorization(AppPolicies.PlatformCatalogue);
        admin.MapPut("/{id:int}", ChangeAsync).RequireAuthorization(AppPolicies.PlatformCatalogue);
        admin.MapPost("/import", ImportAsync).RequireAuthorization(AppPolicies.PlatformCatalogue);
        admin.MapGet("/suggestions", SuggestionsAsync);
        admin.MapPost("/suggestions/{id:int}/approve", ApproveAsync).RequireAuthorization(AppPolicies.PlatformCatalogue);
        admin.MapPost("/suggestions/{id:int}/reject", RejectAsync).RequireAuthorization(AppPolicies.PlatformCatalogue);
        return app;
    }

    /// <summary>
    /// Fills the master list from the lists the app was built with: the grocery common list and each trade's starter
    /// items. Runs at start-up and fills only trades with no rows yet, so a trade added later gets its list while
    /// trades admins already look after are left alone.
    /// </summary>
    public static async Task SeedAsync(IServiceProvider services, CancellationToken ct = default)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var filled = (await db.MasterItems.Select(i => i.Trade).Distinct().ToListAsync(ct)).ToHashSet();
        var now = DateTimeOffset.UtcNow;
        if (!filled.Contains("kirana"))
        {
            db.MasterItems.AddRange(CommonCatalogue.Items.Select(i => new MasterItem
            {
                Trade = "kirana", Category = i.Category, Name = i.NameEn, NameHi = i.Name, Unit = i.Unit, CatalogueItemId = i.Id, UpdatedAt = now,
            }));
        }

        foreach (var type in Enum.GetValues<ShopType>().Where(t => t != ShopType.Kirana && !filled.Contains(ShopTypes.Name(t))))
        {
            db.MasterItems.AddRange(StarterItems.For(type).Select(r => new MasterItem
            {
                Trade = ShopTypes.Name(type), Category = r.Category ?? "Other", Name = r.Name!, Unit = r.Unit ?? Unit.Piece, GstRate = r.GstRate, HsnCode = r.HsnCode, UpdatedAt = now,
            }));
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// Adds a trade's long list (a CSV built into the app: name, Hindi name, category, unit, GST, HSN, pack sizes) to the master list.
    /// Only names not already there are added, so it is safe at every start-up and never undoes an admin's edits or
    /// removals. GST is left empty where the research couldn't confirm it: the shop or a CA sets it.
    /// </summary>
    public static async Task SeedListsAsync(IServiceProvider services, CancellationToken ct = default)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var assembly = typeof(MasterItems).Assembly;
        foreach (var (resource, trade) in new[] { ("medical-master.csv", ShopTypes.Name(ShopType.Medical)), ("kirana-master.csv", ShopTypes.Name(ShopType.Kirana)),
            ("paint-master.csv", ShopTypes.Name(ShopType.Paint)), ("hardware-master.csv", ShopTypes.Name(ShopType.Hardware)),
            ("beauty-master.csv", ShopTypes.Name(ShopType.Beauty)), ("clothes-master.csv", ShopTypes.Name(ShopType.Clothes)),
            ("electrical-master.csv", ShopTypes.Name(ShopType.Electrical)),
            ("sweets-master.csv", ShopTypes.Name(ShopType.Sweets)),
            ("dairy-master.csv", ShopTypes.Name(ShopType.Dairy)),
            ("toys-master.csv", ShopTypes.Name(ShopType.Toys)),
            ("jewellery-master.csv", ShopTypes.Name(ShopType.Jewellery)),
            ("water-supply-master.csv", ShopTypes.Name(ShopType.WaterSupply)),
            ("woodwork-master.csv", ShopTypes.Name(ShopType.Woodwork)),
            ("restaurant-master.csv", ShopTypes.Name(ShopType.Restaurant)),
            ("banquet-master.csv", ShopTypes.Name(ShopType.Banquet)),
            ("lodge-master.csv", ShopTypes.Name(ShopType.Lodge)),
            ("sales-service-master.csv", ShopTypes.Name(ShopType.SalesService)),
            ("agri-equipment-master.csv", ShopTypes.Name(ShopType.AgriEquipment)),
            ("hygiene-master.csv", ShopTypes.Name(ShopType.Hygiene)) })
        {
            var name = assembly.GetManifestResourceNames().FirstOrDefault(n => n.EndsWith(resource, StringComparison.OrdinalIgnoreCase));
            if (name is null)
            {
                continue;
            }

            using var reader = new StreamReader(assembly.GetManifestResourceStream(name)!);
            var existing = (await db.MasterItems.Where(i => i.Trade == trade).ToListAsync(ct)).GroupBy(i => i.Name.ToLower()).ToDictionary(g => g.Key, g => g.First());
            var have = existing.Keys.ToHashSet();
            var listed = new Dictionary<string, string>();
            var now = DateTimeOffset.UtcNow;
            var added = new List<MasterItem>();
            var matched = 0;
            var first = true;
            while (await reader.ReadLineAsync(ct) is { } line)
            {
                if (first)
                {
                    first = false; // header
                    continue;
                }

                var f = SplitCsv(line);
                if (f.Length < 6 || f[0].Trim() is not { Length: >= 2 and <= 120 } item)
                {
                    continue;
                }

                listed[item.ToLower()] = f[2];
                if (!have.Add(item.ToLower()))
                {
                    matched++;
                    // Already there (a starter item, or added before): fill only what it lacks, never overwrite an admin's edit.
                    if (existing.GetValueOrDefault(item.ToLower()) is { } old)
                    {
                        // 12% and 28% ended in Sept 2025: a row still on one takes the list's current rate.
                        if (old.GstRate is 12m or 28m && decimal.TryParse(f[4], System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var current) && current is not (12m or 28m))
                        {
                            (old.GstRate, old.UpdatedAt) = (current, now);
                        }

                        if (old.NameHi is null && f[1].Length > 0)
                        {
                            (old.NameHi, old.UpdatedAt) = (f[1], now);
                        }

                        if (old.PackSizes.Count == 0 && f.Length > 6 && Sizes(f[6].Split('|')) is { Count: > 0 } fill)
                        {
                            (old.PackSizes, old.UpdatedAt) = (fill, now);
                        }
                    }

                    continue;
                }

                var row = new MasterItem
                {
                    Trade = trade, Name = item, NameHi = f[1].Length > 0 ? f[1] : null, Category = f[2].Length > 0 ? f[2][..Math.Min(60, f[2].Length)] : "Other",
                    Unit = Enum.TryParse<Unit>(f[3], ignoreCase: true, out var unit) ? unit : Unit.Piece,
                    GstRate = decimal.TryParse(f[4], System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var gst) ? gst : null,
                    HsnCode = f[5].Length > 0 ? f[5] : null, UpdatedAt = now,
                    // An optional seventh column: the sizes it comes in ("100 g|500 g"), one shop item per size when picked.
                    PackSizes = f.Length > 6 ? Sizes(f[6].Split('|')) : [],
                };
                db.MasterItems.Add(row);
                added.Add(row);
            }

            // Rows added to a list that was mostly there already (a later update) show as new to its shops for a
            // month. The first fill of a trade, on top of a few starter items, does not.
            if (matched * 2 >= listed.Count)
            {
                added.ForEach(r => r.CreatedAt = now);
            }

            // The list's categories were once finer (143 for medical, now about 24 groups). A row still in an old
            // category moves to its group; one an admin has put in a current group is left as it is.
            var groups = listed.Values.ToHashSet();
            foreach (var (key, row) in existing.Where(e => !e.Value.CategoryPinned && !groups.Contains(e.Value.Category)))
            {
                var group = listed.GetValueOrDefault(key) ?? StarterGroups.GetValueOrDefault(row.Category);
                if (group is not null)
                {
                    (row.Category, row.UpdatedAt) = (group, now);
                }
            }
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>Starter items' old categories (medical, hardware, paint), and the groups they now belong to.</summary>
    private static readonly Dictionary<string, string> StarterGroups = new()
    {
        // Clothes starter items from before the clothes list (only clothes uses these names).
        ["Men"] = "Men · Shirts and T-shirts", ["Women"] = "Women · Ethnic wear", ["Kids"] = "Kids · Girls",
        // Hardware and paint starter items, folded into the long lists' groups.
        ["Hinges"] = "Door and furniture fittings", ["Fittings"] = "Door and furniture fittings", ["Tools"] = "Hand tools", ["Plumbing"] = "Pipes and fittings",
        ["Screws & nails"] = "Fasteners", ["Bolts"] = "Fasteners", ["Adhesives"] = "Adhesives and tapes",
        ["Interior"] = "Interior emulsion", ["Exterior"] = "Exterior emulsion", ["Enamel"] = "Enamel and metal paint", ["Primer & putty"] = "Primer",
        ["Antibiotics"] = "Antibiotics & infections", ["Antibiotics (Schedule H)"] = "Antibiotics & infections", ["Baby care"] = "Baby & mother care",
        ["Cold & allergy"] = "Cold, cough & allergy", ["Devices"] = "Diagnostic devices", ["First aid"] = "First aid & wound care",
        ["Stomach"] = "Stomach & digestion", ["Vitamins"] = "Vitamins & supplements", ["Diabetes & BP"] = "Heart & BP",
    };

    private static MasterItemDto ToDto(MasterItem i) => new(i.Id, i.Trade, i.Category, i.Name, i.NameHi, i.Unit, i.GstRate, i.HsnCode, i.IsActive, SizesOf(i), i.ImageAt, i.ImageCredit);

    /// <summary>A trade's active items, or every trade the shop works in.</summary>
    private static async Task<IReadOnlyList<MasterItemDto>> ShopListAsync(string? trade, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Type, s.ExtraTypes }).SingleAsync(ct);
        var trades = ShopTypes.Lists(shop.Type, shop.ExtraTypes);
        if (trade is not null)
        {
            trades = trades.Where(t => t == trade).ToList();
        }

        var items = await db.MasterItems.AsNoTracking().Where(i => i.IsActive && trades.Contains(i.Trade))
            .OrderBy(i => i.Trade).ThenBy(i => i.Category).ThenBy(i => i.Name).ToListAsync(ct);
        return items.Select(i => ToDto(i) with { Popular = IsPopular(i) }).ToList();
    }

    /// <summary>The sizes to add for a picked item: the ones the shop chose (when it chose any that the item has), else all.</summary>
    private static IReadOnlyList<string> SizesFor(MasterItem item, IReadOnlyDictionary<int, IReadOnlyList<string>>? sizes)
    {
        var has = SizesOf(item);
        // An app open since before the sizes were tidied still sends them as the list wrote them.
        var chosen = sizes?.GetValueOrDefault(item.Id)?.Select(s => has.FirstOrDefault(h => string.Equals(h, s, StringComparison.OrdinalIgnoreCase))
            ?? (item.PackSizes.FindIndex(raw => string.Equals(raw, s, StringComparison.OrdinalIgnoreCase)) is >= 0 and var at && at < has.Count ? has[at] : null))
            .OfType<string>().Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        return chosen is { Count: > 0 } ? chosen : has;
    }

    /// <summary>Each trade's starter items, by name: the everyday items a new shop of that trade nearly always sells.</summary>
    private static readonly Dictionary<string, HashSet<string>> StarterNames = Enum.GetValues<ShopType>()
        .ToDictionary(ShopTypes.Name, t => StarterItems.For(t).Select(r => r.Name!.Trim()).ToHashSet(StringComparer.OrdinalIgnoreCase));

    /// <summary>
    /// "Popular": what a new shop of the trade starts with. For kirana, the common-list items (atta, dal, sugar...);
    /// for other trades, their starter items. The picker offers them as one starter bundle.
    /// </summary>
    private static bool IsPopular(MasterItem i) =>
        i.CatalogueItemId != null || (StarterNames.TryGetValue(i.Trade, out var names) && names.Contains(i.Name.Trim()));

    /// <summary>Adds the picked items to the shop, with no price yet (set on the rates screen or the first bill). Items it has are skipped.</summary>
    private static async Task<IResult> PickAsync(PickRequest request, ClaimsPrincipal user, AppDbContext db, ITenantContext tenant, StockService stock, CancellationToken ct)
    {
        var ids = (request.Ids ?? []).Distinct().ToList();
        if (ids.Count is 0 or > 500)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Ids"] = ["Choose up to 500 items."] });
        }

        return await AddToShopAsync(ids, user.UserId()!.Value, db, tenant, stock, ct, request.Sizes);
    }

    /// <summary>Gives a shop just opened by an admin every item on its trade's list, as a working start (the owner removes what it doesn't sell).</summary>
    public static async Task AddTradeListAsync(IServiceScopeFactory scopes, Guid shopId, Guid userId, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(shopId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var trade = await db.Shops.AsNoTracking().Where(s => s.Id == shopId).Select(s => s.Type).SingleAsync(ct);
        var lists = ShopTypes.Lists(trade, []);
        var ids = await db.MasterItems.AsNoTracking().Where(i => i.IsActive && lists.Contains(i.Trade)).Select(i => i.Id).ToListAsync(ct);
        if (ids.Count > 0)
        {
            await AddToShopAsync(ids, userId, db, scope.ServiceProvider.GetRequiredService<ITenantContext>(), scope.ServiceProvider.GetRequiredService<StockService>(), ct);
        }
    }

    private static async Task<IResult> AddToShopAsync(List<int> ids, Guid userId, AppDbContext db, ITenantContext tenant, StockService stock, CancellationToken ct,
        IReadOnlyDictionary<int, IReadOnlyList<string>>? sizes = null)
    {
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Type, s.ExtraTypes }).SingleAsync(ct);
        var trades = ShopTypes.Lists(shop.Type, shop.ExtraTypes);
        var items = await db.MasterItems.AsNoTracking().Where(i => ids.Contains(i.Id) && i.IsActive && trades.Contains(i.Trade)).ToListAsync(ct);
        if (items.Count == 0)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Ids"] = ["These items aren't on your trades' lists."] });
        }

        // Items take the name in the owner's language: the Hindi name for a shop run in Hindi, else the English one,
        // so a search for "jeans" finds the jeans. Either name still finds the item on the master list.
        var hindi = await db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.PreferredLanguage).SingleOrDefaultAsync(ct) == "hi";
        string NameOf(MasterItem i) => hindi ? i.NameHi ?? i.Name : i.Name;
        var rows = items.SelectMany(i => i.PackSizes.Count == 0
            ? [new ImportRow(NameOf(i), i.Unit, 0, null, i.Category, null, null, i.CatalogueItemId, GstRate: i.GstRate, HsnCode: i.HsnCode, MasterItemId: i.Id, Schedule: ScheduleOf(i),
                // Dishes are cooked to order: nobody counts them, so a new kitchen can bill them at once.
                Uncounted: i.Trade == ShopTypes.Name(ShopType.Restaurant))]
            : SizesFor(i, sizes).Select(size => new ImportRow($"{NameOf(i)} {size}", IsTin(i) ? Unit.Piece : PackUnit(i.Unit), 0, null, i.Category, null, null, i.CatalogueItemId, GstRate: i.GstRate, HsnCode: i.HsnCode, MasterItemId: i.Id,
                // Clothes sizes make one style: "Men jeans" in 30, 32, 34. Grocery pack sizes stay separate items.
                StyleName: IsWearSize(i) ? NameOf(i) : null, Size: IsWearSize(i) ? size : null, Schedule: ScheduleOf(i))))
            .ToList();
        var (result, errors) = await stock.ImportAsync(new ImportRequest(rows), userId, ct);
        if (errors is null)
        {
            var sacks = items.Where(i => i.PackSizes.Count == 0 && i.Unit == Unit.Kg && SackGroups.Contains(i.Category)).Select(i => i.Id).ToList();
            if (sacks.Count > 0)
            {
                await db.Products.Where(p => p.MasterItemId != null && sacks.Contains(p.MasterItemId.Value) && p.Unit == Unit.Kg && p.BagSize == null)
                    .ExecuteUpdateAsync(s => s.SetProperty(p => p.BagSize, 50m), ct);
            }
        }

        return errors is null ? TypedResults.Ok(result) : TypedResults.ValidationProblem(errors);
    }

    /// <summary>Adds or updates many items of one trade from pasted CSV lines. Bad lines are reported and skipped.</summary>
    private static async Task<IResult> ImportAsync(MasterImportRequest request, AppDbContext db, CancellationToken ct)
    {
        var lines = (request.Text ?? "").Split('\n').Select(l => l.Trim()).Where(l => l.Length > 0).ToList();
        if (lines.Count is 0 or > 5000)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Text"] = ["Paste 1 to 5,000 lines."] });
        }

        var (added, updated, problems) = (0, 0, new List<string>());
        var inPaste = new Dictionary<string, MasterItem>();
        foreach (var (line, index) in lines.Select((l, i) => (l, i + 1)))
        {
            var f = SplitCsv(line);
            if (index == 1 && f[0].Equals("name", StringComparison.OrdinalIgnoreCase))
            {
                continue; // a header row
            }

            string? At(int i) => f.Length > i && f[i].Length > 0 ? f[i] : null;
            var row = new MasterItemRequest(request.Trade, At(2), At(0), At(1),
                At(3) is { } u && u.All(char.IsAsciiDigit) ? null : Enum.TryParse<Unit>(At(3) ?? "piece", ignoreCase: true, out var unit) ? unit : null,
                decimal.TryParse(At(4)?.TrimEnd('%'), System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var gst) ? gst : null, At(5), null, At(6)?.Split('|'));
            if (Check(row) is { Count: > 0 } errors)
            {
                problems.Add($"Line {index}: {string.Join(" ", errors.Values.SelectMany(v => v))}");
                continue;
            }

            var key = row.Name!.Trim().ToLower();
            var trade = ShopTypes.Name(Enum.Parse<ShopType>(row.Trade!.Replace("_", ""), ignoreCase: true));
            var item = inPaste.GetValueOrDefault($"{trade}|{key}") ?? await db.MasterItems.FirstOrDefaultAsync(i => i.Trade == trade && i.Name.ToLower() == key, ct);
            if (item is null)
            {
                item = new MasterItem { Trade = "", Category = "", Name = "", CreatedAt = DateTimeOffset.UtcNow };
                inPaste[$"{trade}|{key}"] = item;
                db.MasterItems.Add(item);
                added++;
            }
            else
            {
                updated++;
            }

            // A pasted line updates only what it fills in: a short list (name, category, unit) doesn't wipe the
            // Hindi name, GST, HSN or pack sizes an admin set before.
            Apply(item, row, keepBlanks: item.Id != 0);
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new MasterImportResult(added, updated, problems.Take(50).ToList()));
    }

    /// <summary>A packed size of something sold by weight or volume is sold by the packet; a sized bag or piece keeps its unit.</summary>
    /// <summary>A size that makes a style (clothes: 32, M, 34B, 0-3M), not a pack weight (500 g).</summary>
    /// <summary>Kirana groups bought loose in 50 kg bags (बोरी): grain, dal, flour, sugar, jaggery.</summary>
    private static readonly HashSet<string> SackGroups = ["आटा, चावल, दाल", "चीनी, नमक, गुड़"];

    private static bool IsWearSize(MasterItem item) => item.Trade == ShopTypes.Name(ShopType.Clothes);

    private static Unit PackUnit(Unit unit) => unit is Unit.Kg or Unit.G or Unit.Litre or Unit.Ml ? Unit.Packet : unit;

    /// <summary>Paint by the litre comes in tins, counted as pieces, not packets.</summary>
    private static bool IsTin(MasterItem item) => item.Trade == "paint" && item.Unit is (Unit.Litre or Unit.Ml);

    /// <summary>
    /// The item's sizes as a shop should read them. The lists were typed from catalogues, with a "?" where a size was not
    /// sure and the unit written once at the end ("1 | 5 | 10 | 20? kg"): the mark goes, and each number takes the weight or
    /// volume that follows it. Sizes that count something else (6 pads, Rs 10) stay as they are.
    /// </summary>
    public static List<string> SizesOf(MasterItem item)
    {
        var sizes = item.PackSizes.Select(s => s.Replace("(?)", "").Replace("?", "").Replace("  ", " ").Trim()).ToList();
        if (item.Trade == ShopTypes.Name(ShopType.Clothes))
        {
            return sizes;
        }

        string? unit = sizes.Any(s => s.Any(char.IsLetter)) ? null : item.Unit switch { Unit.Litre => "L", Unit.Kg => "kg", _ => null };
        for (var i = sizes.Count - 1; i >= 0; i--)
        {
            if (MeasuredSize().Match(sizes[i]) is { Success: true } m)
            {
                unit = m.Groups[1].Value;
            }
            else if (!BareNumber().IsMatch(sizes[i]))
            {
                unit = null;
            }
            else if (unit is not null)
            {
                sizes[i] = $"{sizes[i]} {unit}";
            }
        }

        return sizes;
    }

    [System.Text.RegularExpressions.GeneratedRegex(@"^\d+(?:\.\d+)?\s*(kg|g|gm|ml|l|m)$", System.Text.RegularExpressions.RegexOptions.IgnoreCase)]
    private static partial System.Text.RegularExpressions.Regex MeasuredSize();

    [System.Text.RegularExpressions.GeneratedRegex(@"^\d+(?:\.\d+)?$")]
    private static partial System.Text.RegularExpressions.Regex BareNumber();

    private static List<string> Sizes(IReadOnlyList<string>? sizes) =>
        (sizes ?? []).Select(s => s.Trim()).Where(s => s.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase).ToList();

    /// <summary>How long an item an admin adds to a trade's list shows as new to its shops (edits don't count).</summary>
    private static readonly TimeSpan NewFor = TimeSpan.FromDays(30);

    /// <summary>
    /// The shop's items matched to its trades' master items by their link (so a renamed item still matches), or by the
    /// name picking gives them for an old unlinked item, paired where the master's GST rate or HSN (when set) differs.
    /// </summary>
    private static async Task<(List<(Product Product, MasterItem Master)> Changed, List<MasterItem> Fresh)> CompareAsync(AppDbContext db, ITenantContext tenant, bool track, CancellationToken ct)
    {
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Type, s.ExtraTypes }).SingleAsync(ct);
        var trades = ShopTypes.Lists(shop.Type, shop.ExtraTypes);
        var masters = await db.MasterItems.AsNoTracking().Where(i => i.IsActive && trades.Contains(i.Trade)).ToListAsync(ct);
        var products = await (track ? db.Products : db.Products.AsNoTracking()).Where(p => p.IsActive).ToListAsync(ct);

        var byName = NamesFor(masters);

        var byId = masters.ToDictionary(m => m.Id);
        var paired = products
            .Select(p => (Product: p, Master: p.MasterItemId is { } id ? byId.GetValueOrDefault(id) : byName.GetValueOrDefault(p.Name.Trim())))
            .Where(x => x.Master is not null)
            .Select(x => (x.Product, Master: x.Master!))
            .ToList();
        var changed = paired
            .Where(x => (x.Master.GstRate is { } g && x.Product.GstRate != g) || (x.Master.HsnCode is { } h && x.Product.HsnCode != h))
            .ToList();
        var held = paired.Select(x => x.Master.Id).ToHashSet();
        var since = DateTimeOffset.UtcNow - NewFor;
        var fresh = masters
            .Where(m => m.CreatedAt >= since && !held.Contains(m.Id))
            .OrderBy(m => m.Category).ThenBy(m => m.Name).Take(200).ToList();
        return (changed, fresh);
    }

    /// <summary>Molecules on Schedule H1 (sold only with a prescription, entered in the H1 register).</summary>
    private static readonly string[] H1Molecules =
    [
        "alprazolam", "clonazepam", "diazepam", "lorazepam", "nitrazepam", "zolpidem", "codeine", "tramadol", "buprenorphine", "pentazocine",
        "cefixime", "cefpodoxime", "ceftriaxone", "cefuroxime", "levofloxacin", "moxifloxacin", "gemifloxacin", "ofloxacin",
        "isoniazid", "rifampicin", "ethambutol", "pyrazinamide", "rifabutin", "capreomycin", "cycloserine", "ethionamide", "clofazimine",
        "cefdinir", "cefditoren", "cefepime", "cefetamet", "cefoperazone", "cefotaxime", "cefpirome", "ceftazidime", "ceftibuten", "ceftizoxime",
        "balofloxacin", "prulifloxacin", "sparfloxacin", "meropenem", "imipenem", "ertapenem", "doripenem", "faropenem",
        "chlordiazepoxide", "midazolam", "diphenoxylate",
        // The list names most medicines by brand, which doesn't show the salt: brands of the molecules above.
        "alprax", "restyl", "clonotril", "rivotril", "zifi", "taxim", "mahacef", "cepodem", "monocef", "ceftum", "cefakind", "levoflox", "oflox", "vigamox", "moxicip", "ultracet",
    ];

    /// <summary>
    /// Prescription medicines (Schedule H) outside the prescription groups, by brand or salt: pain killers, inhalers, steroid creams,
    /// hormones. Household ones (paracetamol, balms, antacids, ORS) stay over the counter.
    /// </summary>
    private static readonly string[] PrescriptionNames =
    [
        "brufen", "ibugesic", "ibuprofen", "combiflam", "etoshine", "febustat", "zyloric", "hifenac", "ketorol", "meftal", "myospaz", "naprosyn", "nimulid", "thiocolchicoside",
        "voveran", "dynapar", "zerodol", "drotin", "cyclopam", "spasmonil",
        "asthalin", "budecort", "deriphyllin", "doxofylline", "duolin", "foracort", "seroflo",
        "ascoril", "atarax", "avil injection", "chericof", "tossex", "corex", "grilinctus-bm", "montair", "montek", "montina", "flutibact", "flomist",
        "candibiotic", "ciplox eye", "lotepred", "olopat", "toba-dm", "tobaflam",
        "manforce 50", "suhagra", "urimax",
        "betnovate", "candid-b", "fucidin", "lobate", "panderm", "quadriderm", "t-bact", "tenovate", "luliconazole",
        "colospa", "domstal", "emeset", "ondem", "vomikind", "perinorm", "nexpro", "omez", "pan 40", "pan-d", "pantocid", "pantop", "rablet", "razo", "practin", "udiliv",
        "clomiphene", "duphaston", "meprate", "mifepristone", "misoprostol", "pause-mf", "trapic", "primolut", "susten",
    ];

    /// <summary>In a prescription group but sold to anyone: syringes, pen needles, dusting powders, ring guards.</summary>
    private static readonly string[] OverTheCounterNames = ["syringe", "pen needle", "dusting powder", "itch guard", "ring guard"];

    /// <summary>Prescription medicine groups: Schedule H unless the molecule is on H1.</summary>
    private static readonly string[] PrescriptionGroups = ["Antibiotics", "Heart", "Diabetes", "Thyroid", "Brain"];

    /// <summary>
    /// A medicine's drug schedule when it comes from the master list (which carries none): H1 for the H1 molecules,
    /// H for prescription groups, else none. A starting point the owner can change on the item.
    /// </summary>
    private static DrugSchedule? ScheduleOf(MasterItem i)
    {
        if (i.Trade != "medical")
        {
            return null;
        }

        return ScheduleFor(i.Name, i.Category);
    }

    public static DrugSchedule? ScheduleFor(string medicine, string category)
    {
        var name = medicine.ToLowerInvariant();
        // At the start of a word, so "pan 40" isn't found inside another name.
        bool Has(string word) => System.Text.RegularExpressions.Regex.IsMatch(name, $@"(?<![a-z]){System.Text.RegularExpressions.Regex.Escape(word)}");
        if (OverTheCounterNames.Any(Has))
        {
            return null;
        }

        if (H1Molecules.Any(Has))
        {
            return DrugSchedule.H1;
        }

        return PrescriptionNames.Any(Has) || PrescriptionGroups.Any(g => category.StartsWith(g, StringComparison.OrdinalIgnoreCase)) ? DrugSchedule.H : null;
    }

    /// <summary>Every name picking gives a master item's shop items ("तूर दाल", "Bhujia 1 kg"), to find them again by name.</summary>
    private static Dictionary<string, MasterItem> NamesFor(IEnumerable<MasterItem> masters)
    {
        var byName = new Dictionary<string, MasterItem>(StringComparer.OrdinalIgnoreCase);
        foreach (var m in masters)
        {
            var name = m.NameHi ?? m.Name;
            foreach (var n in m.PackSizes.Count == 0 ? [name, m.Name] : m.PackSizes.Union(SizesOf(m)).SelectMany(size => new[] { $"{name} {size}", $"{m.Name} {size}" }))
            {
                byName.TryAdd(n, m);
            }
        }

        return byName;
    }

    /// <summary>
    /// Items picked before shop items remembered their master item (or typed with the same name) are linked to it by
    /// name, so they show its photo too. Runs with the owner's update check; items already linked are left alone.
    /// </summary>
    public static async Task<int> LinkByNameAsync(AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Type, s.ExtraTypes }).SingleAsync(ct);
        var trades = ShopTypes.Lists(shop.Type, shop.ExtraTypes);
        var unlinked = await db.Products.AsNoTracking().Where(p => p.IsActive && p.MasterItemId == null).Select(p => new { p.Id, p.Name }).ToListAsync(ct);
        if (unlinked.Count == 0)
        {
            return 0;
        }

        var byName = NamesFor(await db.MasterItems.AsNoTracking().Where(i => i.IsActive && trades.Contains(i.Trade)).ToListAsync(ct));
        var linked = 0;
        foreach (var group in unlinked.Where(p => byName.ContainsKey(p.Name.Trim())).GroupBy(p => byName[p.Name.Trim()].Id))
        {
            var ids = group.Select(p => p.Id).ToList();
            linked += await db.Products.Where(p => ids.Contains(p.Id) && p.MasterItemId == null).ExecuteUpdateAsync(s => s.SetProperty(p => p.MasterItemId, group.Key), ct);
        }

        return linked;
    }

    private static async Task<MasterUpdatesDto> UpdatesAsync(AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        await LinkByNameAsync(db, tenant, ct);
        var (changed, fresh) = await CompareAsync(db, tenant, track: false, ct);
        return new MasterUpdatesDto(
            changed.Select(x => new MasterChangeDto(x.Product.Id, x.Product.Name, x.Product.GstRate, x.Master.GstRate ?? x.Product.GstRate, x.Product.HsnCode, x.Master.HsnCode ?? x.Product.HsnCode)).ToList(),
            fresh.Select(ToDto).ToList());
    }

    /// <summary>Takes the master's GST rate and HSN for the chosen items. Bills already made keep the rate they were made with.</summary>
    private static async Task<IResult> ApplyChangesAsync(ApplyChangesRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var ids = (request.ProductIds ?? []).ToHashSet();
        var (changed, _) = await CompareAsync(db, tenant, track: true, ct);
        var applied = 0;
        foreach (var (product, master) in changed.Where(x => ids.Contains(x.Product.Id)))
        {
            (product.GstRate, product.HsnCode) = (master.GstRate ?? product.GstRate, master.HsnCode ?? product.HsnCode);
            applied++;
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { applied });
    }

    private static SuggestionDto ToDto(MasterSuggestion s) => new(s.Id, s.ShopName, s.Trade, s.Category, s.Name, s.Unit, s.Note, s.Status, s.MasterItemId, s.CreatedAt);

    /// <summary>A shop asks for an item missing from one of its trades' lists. Its own copy is made the usual way; this only reaches the admins.</summary>
    private static async Task<IResult> SuggestAsync(SuggestRequest request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Name, s.Type, s.ExtraTypes }).SingleAsync(ct);
        var trades = ShopTypes.Lists(shop.Type, shop.ExtraTypes);
        var trade = request.Trade ?? ShopTypes.Name(shop.Type);
        var errors = Check(new MasterItemRequest(trade, request.Category, request.Name, null, request.Unit, null, null));
        if (!trades.Contains(trade)) errors["Trade"] = ["Suggest for one of your shop's trades."];
        if (request.Note?.Length > 200) errors["Note"] = ["Keep the note under 200 letters."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var name = request.Name!.Trim();
        if (await db.MasterSuggestions.AnyAsync(s => s.ShopId == tenant.ShopId && s.Trade == trade && s.Status == SuggestionStatus.Pending && s.Name.ToLower() == name.ToLower(), ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "You've already suggested this item.");
        }

        var suggestion = new MasterSuggestion
        {
            ShopId = tenant.ShopId, ShopName = shop.Name, Trade = trade, Category = request.Category!.Trim(), Name = name, Unit = request.Unit!.Value,
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim(), CreatedAt = DateTimeOffset.UtcNow,
        };
        db.MasterSuggestions.Add(suggestion);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(suggestion));
    }

    private static async Task<IReadOnlyList<SuggestionDto>> SuggestionsAsync(SuggestionStatus? status, AppDbContext db, CancellationToken ct) =>
        await db.MasterSuggestions.AsNoTracking().Where(s => s.Status == (status ?? SuggestionStatus.Pending))
            .OrderBy(s => s.CreatedAt).Take(500).Select(s => ToDto(s)).ToListAsync(ct);

    /// <summary>Puts the suggested item on the master list, with the admin's corrections (name, Hindi name, GST, HSN, sizes).</summary>
    private static async Task<IResult> ApproveAsync(int id, MasterItemRequest request, AppDbContext db, CancellationToken ct)
    {
        var suggestion = await db.MasterSuggestions.SingleOrDefaultAsync(s => s.Id == id && s.Status == SuggestionStatus.Pending, ct);
        if (suggestion is null)
        {
            return TypedResults.NotFound();
        }

        var added = await AddAsync(request with { Trade = suggestion.Trade }, db, ct);
        if (added is not Microsoft.AspNetCore.Http.HttpResults.Ok<MasterItemDto> ok)
        {
            return added;
        }

        (suggestion.Status, suggestion.MasterItemId, suggestion.DecidedAt) = (SuggestionStatus.Approved, ok.Value!.Id, DateTimeOffset.UtcNow);
        await db.SaveChangesAsync(ct);
        return added;
    }

    private static async Task<IResult> RejectAsync(int id, AppDbContext db, CancellationToken ct)
    {
        var suggestion = await db.MasterSuggestions.SingleOrDefaultAsync(s => s.Id == id && s.Status == SuggestionStatus.Pending, ct);
        if (suggestion is null)
        {
            return TypedResults.NotFound();
        }

        (suggestion.Status, suggestion.DecidedAt) = (SuggestionStatus.Rejected, DateTimeOffset.UtcNow);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>One CSV line's fields: commas inside double quotes stay in the field, and "" is a quote.</summary>
    private static string[] SplitCsv(string line)
    {
        var (fields, field, quoted) = (new List<string>(), new System.Text.StringBuilder(), false);
        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (c == '"' && quoted && i + 1 < line.Length && line[i + 1] == '"')
            {
                field.Append('"');
                i++;
            }
            else if (c == '"')
            {
                quoted = !quoted;
            }
            else if (c == ',' && !quoted)
            {
                fields.Add(field.ToString().Trim());
                field.Clear();
            }
            else
            {
                field.Append(c);
            }
        }

        fields.Add(field.ToString().Trim());
        return [.. fields];
    }

    private static async Task<IReadOnlyList<MasterItemDto>> AdminListAsync(string? trade, string? q, AppDbContext db, CancellationToken ct)
    {
        var query = db.MasterItems.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(trade))
        {
            query = query.Where(i => i.Trade == trade);
        }

        if (!string.IsNullOrWhiteSpace(q))
        {
            var pattern = $"%{q.Trim()}%";
            query = query.Where(i => EF.Functions.ILike(i.Name, pattern) || (i.NameHi != null && EF.Functions.ILike(i.NameHi, pattern)) || EF.Functions.ILike(i.Category, pattern));
        }

        return await query.OrderBy(i => i.Trade).ThenBy(i => i.Category).ThenBy(i => i.Name).Take(1000).Select(i => ToDto(i)).ToListAsync(ct);
    }

    private static Dictionary<string, string[]> Check(MasterItemRequest r)
    {
        var errors = new Dictionary<string, string[]>();
        if (r.Trade is null || !Enum.TryParse<ShopType>(r.Trade.Replace("_", ""), ignoreCase: true, out _)) errors["Trade"] = ["Choose the trade."];
        if (r.Name?.Trim() is not { Length: >= 2 and <= 120 }) errors["Name"] = ["Enter the item's name."];
        if (r.Category?.Trim() is not { Length: >= 2 and <= 60 }) errors["Category"] = ["Enter its category."];
        if (r.Unit is null) errors["Unit"] = ["Choose the unit."];
        if (r.GstRate is { } rate && rate is not (0m or 0.25m or 3m or 5m or 18m or 40m)) errors["GstRate"] = ["Choose a GST rate: 0, 5, 18 or 40%."];
        if (!string.IsNullOrWhiteSpace(r.HsnCode) && (r.HsnCode.Trim().Length is < 4 or > 8 || !r.HsnCode.Trim().All(char.IsAsciiDigit))) errors["HsnCode"] = ["An HSN or SAC code is 4 to 8 digits."];
        if (Sizes(r.PackSizes) is { } sizes && (sizes.Count > 10 || sizes.Any(s => s.Length > 20))) errors["PackSizes"] = ["Up to 10 pack sizes, each up to 20 letters."];
        return errors;
    }

    /// <param name="keepBlanks">An import line: an empty column keeps what the item has instead of clearing it.</param>
    private static void Apply(MasterItem i, MasterItemRequest r, bool keepBlanks = false)
    {
        i.Trade = ShopTypes.Name(Enum.Parse<ShopType>(r.Trade!.Replace("_", ""), ignoreCase: true));
        var category = r.Category!.Trim();
        if (i.Category.Length > 0 && i.Category != category)
        {
            i.CategoryPinned = true;
        }

        (i.Category, i.Name, i.Unit) = (category, r.Name!.Trim(), r.Unit!.Value);
        var hindi = string.IsNullOrWhiteSpace(r.NameHi) ? null : r.NameHi.Trim();
        var hsn = string.IsNullOrWhiteSpace(r.HsnCode) ? null : r.HsnCode.Trim();
        var sizes = Sizes(r.PackSizes);
        i.NameHi = keepBlanks && hindi is null ? i.NameHi : hindi;
        i.GstRate = keepBlanks && r.GstRate is null ? i.GstRate : r.GstRate;
        i.HsnCode = keepBlanks && hsn is null ? i.HsnCode : hsn;
        i.PackSizes = keepBlanks && sizes.Count == 0 ? i.PackSizes : sizes;
        (i.IsActive, i.UpdatedAt) = (r.IsActive ?? i.IsActive, DateTimeOffset.UtcNow);
    }

    private static async Task<IResult> AddAsync(MasterItemRequest request, AppDbContext db, CancellationToken ct)
    {
        if (Check(request) is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var item = new MasterItem { Trade = "", Category = "", Name = "", CreatedAt = DateTimeOffset.UtcNow };
        Apply(item, request);
        if (await db.MasterItems.AnyAsync(i => i.Trade == item.Trade && i.Name.ToLower() == item.Name.ToLower(), ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This trade already has an item with that name.");
        }

        db.MasterItems.Add(item);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(item));
    }

    private static async Task<IResult> ChangeAsync(int id, MasterItemRequest request, AppDbContext db, CancellationToken ct)
    {
        var item = await db.MasterItems.SingleOrDefaultAsync(i => i.Id == id, ct);
        if (item is null)
        {
            return TypedResults.NotFound();
        }

        if (Check(request) is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var trade = ShopTypes.Name(Enum.Parse<ShopType>(request.Trade!.Replace("_", ""), ignoreCase: true));
        var name = request.Name!.Trim().ToLower();
        if (await db.MasterItems.AnyAsync(i => i.Id != id && i.Trade == trade && i.Name.ToLower() == name, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This trade already has an item with that name.");
        }

        Apply(item, request);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(item));
    }
}
