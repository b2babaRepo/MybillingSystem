using System.Security.Claims;
using System.Security.Cryptography;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A portal helper on the dealer's PC, linked to one shop. The owner makes a short code; the helper trades it once for
/// its own key (gkh_…). The key reads only the portal feed of the companies named here, and marks bills only when
/// <see cref="CanReport"/>. Kept outside row-level security on purpose, like <see cref="MallFeed"/>: the key says which
/// shop it is for, so it is looked up before any shop is chosen. Code and key are kept only as hashes.
/// </summary>
public sealed class HelperDevice : Entity
{
    public Guid ShopId { get; set; }

    /// <summary>"Office PC".</summary>
    public required string Name { get; set; }

    public Guid[] SupplierIds { get; set; } = [];

    /// <summary>May mark bills as entered (or failed) in the portal; otherwise it only reads.</summary>
    public bool CanReport { get; set; } = true;

    /// <summary>The pairing code's hash, until it is used or runs out.</summary>
    public string? CodeHash { get; set; }

    public DateTimeOffset? CodeExpiresAt { get; set; }

    public string? KeyPrefix { get; set; }

    public string? KeyHash { get; set; }

    public DateTimeOffset? PairedAt { get; set; }

    public DateTimeOffset? LastUsedAt { get; set; }

    public DateTimeOffset? RevokedAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}

public sealed record HelperDeviceRequest(string? Name, Guid[]? SupplierIds, bool? CanReport);

/// <param name="Waiting">Made, the code not used yet (and not run out).</param>
public sealed record HelperDeviceDto(Guid Id, string Name, IReadOnlyList<Guid> SupplierIds, IReadOnlyList<string> Companies, bool CanReport, string? KeyPrefix, DateTimeOffset CreatedAt,
    DateTimeOffset? PairedAt, DateTimeOffset? LastUsedAt, DateTimeOffset? RevokedAt, bool Waiting);

/// <summary>A new helper with its pairing code, shown this once, and when the code runs out.</summary>
public sealed record HelperDeviceCreated(HelperDeviceDto Device, string Code, DateTimeOffset ExpiresAt);

public sealed record HelperPairRequest(string? Code);

/// <summary>What the helper gets for its code: its key (shown once), the shop, and the companies it may fill.</summary>
public sealed record HelperPaired(string Key, string Shop, string Device, bool CanReport, IReadOnlyList<HelperCompanyDto> Companies);

public sealed record HelperCompanyDto(Guid Id, string Name, PortalSettings Portal);

public static class PortalHelpers
{
    public const string KeyHeader = "X-Helper-Key";
    public const string KeyStart = "gkh_";
    public const int CodeLength = 8;
    public static readonly TimeSpan CodeLife = TimeSpan.FromMinutes(10);

    // No 0/O or 1/I/L: the code is read off a screen and typed in.
    private const string CodeLetters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private const int MaxDevices = 10;

    public static IEndpointRouteBuilder MapPortalHelpers(this IEndpointRouteBuilder app)
    {
        // The owner's linked helpers.
        var owner = app.MapGroup("/api/v1/helpers").WithTags("Helpers").RequireAuthorization(AppPolicies.ShopOwner);
        owner.MapGet("", ListAsync);
        owner.MapPost("", CreateAsync);
        owner.MapPost("/{id:guid}/revoke", async (Guid id, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct) =>
            await db.HelperDevices.Where(d => d.Id == id && d.ShopId == tenant.ShopId && d.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(d => d.RevokedAt, clock.GetUtcNow()).SetProperty(d => d.CodeHash, (string?)null), ct) > 0
                ? (IResult)TypedResults.NoContent() : TypedResults.NotFound());

        // What the helper calls with its key. A normal login does not open these, and the key opens nothing else.
        var helper = app.MapGroup("/api/helper/v1").WithTags("Helpers").AllowAnonymous().RequireRateLimiting(AuthSetup.AuthRateLimit);
        helper.MapPost("/pair", PairAsync);
        helper.MapGet("/me", MeAsync);
        helper.MapGet("/suppliers/{id:guid}/portal-sales", SalesAsync);
        helper.MapPut("/suppliers/{id:guid}/portal-sales/{billId:guid}", MarkAsync);
        helper.MapPost("/suppliers/{id:guid}/portal-runs", RunAsync);
        helper.MapGet("/suppliers/{id:guid}/claims", ClaimsAsync);
        helper.MapGet("/suppliers/{id:guid}/portal-orders", OrdersAsync);
        helper.MapPost("/suppliers/{id:guid}/portal-orders/{orderId:guid}/placed", OrderPlacedAsync);
        helper.MapGet("/suppliers/{id:guid}/portal-orders/status-due", StatusDueAsync);
        helper.MapPost("/suppliers/{id:guid}/portal-orders/{orderId:guid}/status", OrderStatusAsync);
        helper.MapPost("/suppliers/{id:guid}/claims/{claimId:guid}/sent", ClaimSentAsync);
        return app;
    }

    private static string Hash(string secret) => Secrets.Sha256Hex(secret);

    /// <summary>"ab cd-ef12 gh" → "ABCDEF12GH": spaces and dashes typed with the code don't count.</summary>
    internal static string CleanCode(string? code) => new((code ?? "").Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());

    private static async Task<List<HelperDeviceDto>> DtosAsync(AppDbContext db, IEnumerable<HelperDevice> devices, TimeProvider clock, CancellationToken ct)
    {
        var list = devices.ToList();
        var ids = list.SelectMany(d => d.SupplierIds).Distinct().ToList();
        var names = await db.Suppliers.AsNoTracking().Where(s => ids.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var now = clock.GetUtcNow();
        return list.Select(d => new HelperDeviceDto(d.Id, d.Name, d.SupplierIds, d.SupplierIds.Select(s => names.GetValueOrDefault(s)).OfType<string>().ToList(), d.CanReport, d.KeyPrefix,
            d.CreatedAt, d.PairedAt, d.LastUsedAt, d.RevokedAt, d.KeyHash is null && d.RevokedAt is null && d.CodeExpiresAt > now)).ToList();
    }

    private static async Task<IResult> ListAsync(AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        // A code nobody used is dropped from the list once it runs out.
        var devices = await db.HelperDevices.AsNoTracking().Where(d => d.ShopId == tenant.ShopId && (d.KeyHash != null || d.CodeExpiresAt > now)).OrderBy(d => d.CreatedAt).ToListAsync(ct);
        return TypedResults.Ok(await DtosAsync(db, devices, clock, ct));
    }

    private static async Task<IResult> CreateAsync(HelperDeviceRequest request, AppDbContext db, ITenantContext tenant, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        var name = request.Name?.Trim();
        if (name is not { Length: >= 2 and <= 60 })
        {
            return Invalid("Name", "Name the computer, like Office PC.");
        }

        var supplierIds = (request.SupplierIds ?? []).Distinct().ToArray();
        if (supplierIds.Length == 0 || await db.Suppliers.CountAsync(s => supplierIds.Contains(s.Id) && s.GivesClaims, ct) != supplierIds.Length)
        {
            return Invalid("SupplierIds", "Pick the companies whose portal this helper fills.");
        }

        var now = clock.GetUtcNow();
        if (await db.HelperDevices.CountAsync(d => d.ShopId == tenant.ShopId && d.RevokedAt == null && (d.KeyHash != null || d.CodeExpiresAt > now), ct) >= MaxDevices)
        {
            return Invalid("Name", $"Up to {MaxDevices} helpers at a time: switch one off first.");
        }

        var code = new string(RandomNumberGenerator.GetItems<char>(CodeLetters, CodeLength));
        var device = new HelperDevice
        {
            ShopId = tenant.ShopId, Name = name, SupplierIds = supplierIds, CanReport = request.CanReport ?? true, CodeHash = Hash(code), CodeExpiresAt = now + CodeLife,
            CreatedByUserId = user.UserId() ?? Guid.Empty,
        };
        db.HelperDevices.Add(device);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new HelperDeviceCreated((await DtosAsync(db, [device], clock, ct))[0], code, device.CodeExpiresAt!.Value));
    }

    /// <summary>Trades a live code, once, for the helper's own key. A wrong, used or old code gets the same answer.</summary>
    private static async Task<IResult> PairAsync(HelperPairRequest request, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        var code = CleanCode(request.Code);
        var now = clock.GetUtcNow();
        var codeHash = Hash(code);
        var device = code.Length == CodeLength
            ? await db.HelperDevices.SingleOrDefaultAsync(d => d.CodeHash == codeHash && d.CodeExpiresAt > now && d.RevokedAt == null && d.KeyHash == null, ct)
            : null;
        if (device is null || !await db.Shops.AsNoTracking().AnyAsync(s => s.Id == device.ShopId && s.IsActive, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status400BadRequest, title: "Code not valid", detail: "This code is wrong or has run out. Make a new one in the app.");
        }

        var key = KeyStart + Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
        device.KeyHash = Hash(key);
        device.KeyPrefix = key[..10];
        device.CodeHash = null;
        device.CodeExpiresAt = null;
        device.PairedAt = now;
        device.LastUsedAt = now;
        await db.SaveChangesAsync(ct);
        tenant.SetShop(device.ShopId);
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == device.ShopId).Select(s => s.Name).SingleAsync(ct);
        return TypedResults.Ok(new HelperPaired(key, shop, device.Name, device.CanReport, await CompaniesAsync(db, device, ct)));
    }

    private static async Task<List<HelperCompanyDto>> CompaniesAsync(AppDbContext db, HelperDevice device, CancellationToken ct) =>
        (await db.Suppliers.AsNoTracking().Where(s => device.SupplierIds.Contains(s.Id)).OrderBy(s => s.Name).Select(s => new { s.Id, s.Name, s.PortalSettings }).ToListAsync(ct))
            .Select(s => new HelperCompanyDto(s.Id, s.Name, PortalSettings.Read(s.PortalSettings))).ToList();

    /// <summary>The helper the request's key opens, with the request then working as that shop; null: no such live key.</summary>
    private static async Task<HelperDevice?> OpenAsync(HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        var key = http.Request.Headers[KeyHeader].ToString();
        if (string.IsNullOrEmpty(key) && http.Request.Headers.Authorization.ToString() is { } auth && auth.StartsWith("Bearer " + KeyStart, StringComparison.Ordinal))
        {
            key = auth["Bearer ".Length..];
        }

        if (!key.StartsWith(KeyStart, StringComparison.Ordinal) || key.Length > 100)
        {
            return null;
        }

        var hash = Hash(key);
        var device = await db.HelperDevices.SingleOrDefaultAsync(d => d.KeyHash == hash && d.RevokedAt == null, ct);
        if (device is null || !await db.Shops.AsNoTracking().AnyAsync(s => s.Id == device.ShopId && s.IsActive, ct))
        {
            return null;
        }

        device.LastUsedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        tenant.SetShop(device.ShopId);
        return device;
    }

    private static IResult NoKey() =>
        TypedResults.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Helper key needed", detail: "This helper is not linked, or was switched off. Link it again from the app.");

    private static IResult NotAllowed() =>
        TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Not allowed", detail: "This helper isn't allowed to do that for this company.");

    private static async Task<IResult> MeAsync(HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == device.ShopId).Select(s => s.Name).SingleAsync(ct);
        return TypedResults.Ok(new { shop, device = device.Name, device.CanReport, companies = await CompaniesAsync(db, device, ct) });
    }

    private static async Task<IResult> SalesAsync(Guid id, DateOnly from, DateOnly to, string? status, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.SupplierIds.Contains(id) ? await PortalSales.ListAsync(id, from, to, status, db, clock, ct) : NotAllowed();
    }

    private static async Task<IResult> MarkAsync(Guid id, Guid billId, PortalBillRequest r, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        if (!device.CanReport || !device.SupplierIds.Contains(id))
        {
            return NotAllowed();
        }

        // Marked by the helper, not by a person: the note says which.
        var note = string.IsNullOrWhiteSpace(r.Note) ? $"By helper: {device.Name}" : r.Note;
        return await CompanyBillReports.SaveAsync(db, id, billId, r with { Note = note.Length > 200 ? note[..200] : note }, new ClaimsPrincipal(), clock, ct);
    }

    /// <summary>The helper reports a finished run: results and portal numbers only.</summary>
    private static async Task<IResult> RunAsync(Guid id, PortalRunRequest r, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.SupplierIds.Contains(id) ? await PortalRuns.SaveAsync(id, device.Id, r, db, ct) : NotAllowed();
    }

    /// <summary>The company's draft claims, for the portal's claim header, with the bills not yet reported there.</summary>
    private static async Task<IResult> ClaimsAsync(Guid id, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.SupplierIds.Contains(id) ? await PortalClaims.ListAsync(id, db, ct) : NotAllowed();
    }

    /// <summary>The dealer pressed the portal's "Claim Is Sent": our claim becomes Raised with the portal's DC number.</summary>
    private static async Task<IResult> ClaimSentAsync(Guid id, Guid claimId, PortalClaimSentRequest r, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.CanReport && device.SupplierIds.Contains(id) ? await PortalClaims.SentAsync(id, claimId, r, device.Name, db, clock, ct) : NotAllowed();
    }

    /// <summary>The company's orders the owner asked to send, in the portal's units.</summary>
    private static async Task<IResult> OrdersAsync(Guid id, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.SupplierIds.Contains(id) ? await PortalOrders.ListAsync(id, db, ct) : NotAllowed();
    }

    /// <summary>The dealer submitted the order in the portal (or it was found there): its order number goes on ours.</summary>
    private static async Task<IResult> OrderPlacedAsync(Guid id, Guid orderId, PortalOrderPlacedRequest r, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock,
        CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.CanReport && device.SupplierIds.Contains(id) ? await PortalOrders.PlacedAsync(id, orderId, r, db, clock, ct) : NotAllowed();
    }

    /// <summary>Orders placed in the portal whose status is due a look (at most once a day each).</summary>
    private static async Task<IResult> StatusDueAsync(Guid id, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.SupplierIds.Contains(id) ? await PortalOrders.StatusDueAsync(id, db, clock, ct) : NotAllowed();
    }

    /// <summary>The status the helper read in the portal (read only there), mapped to our order's stage.</summary>
    private static async Task<IResult> OrderStatusAsync(Guid id, Guid orderId, PortalStatusRequest r, HttpContext http, AppDbContext db, TenantContext tenant, TimeProvider clock,
        CancellationToken ct)
    {
        if (await OpenAsync(http, db, tenant, clock, ct) is not { } device)
        {
            return NoKey();
        }

        return device.CanReport && device.SupplierIds.Contains(id) ? await PortalOrders.StatusAsync(id, orderId, r, db, clock, ct) : NotAllowed();
    }
}
