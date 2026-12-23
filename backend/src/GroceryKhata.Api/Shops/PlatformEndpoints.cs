using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>A person with platform-admin access: sees every shop and, by role, approves, blocks or helps them.</summary>
public sealed class PlatformAdmin : Entity
{
    public Guid UserId { get; set; }

    public AdminRole Role { get; set; } = AdminRole.Super;

    /// <summary>Who gave this access (null: from the server's settings at start-up).</summary>
    public Guid? AddedByUserId { get; set; }

    /// <summary>With <see cref="AdminRole.Custom"/>: the super admin's own role (<see cref="PlatformRole"/>) whose permissions apply.</summary>
    public Guid? CustomRoleId { get; set; }
}

/// <summary>What a platform admin may do. Everyone sees the shops; the rest depends on the role.</summary>
public enum AdminRole
{
    /// <summary>Everything, including adding, changing and removing admins.</summary>
    Super,

    /// <summary>Approve, block and unblock shops.</summary>
    Approver,

    /// <summary>Help shops: support notes and unlocking people locked out by wrong passwords.</summary>
    Support,

    /// <summary>Plans, payments, offers and refunds; no approving or blocking shops.</summary>
    Billing,

    /// <summary>Field agents: checks their Aadhaar card, approves them (giving their agent code), assigns markets, blocks them.</summary>
    AgentManager,

    /// <summary>A role a super admin made (PlatformAdmin.CustomRoleId): its ticked permissions only.</summary>
    Custom,
}

/// <summary>
/// Platform-admin access: the token says platform_admin and the person is still in platform_admins with one of the
/// allowed roles, checked on every request, so removing someone or changing their role works at once rather than
/// when their token expires. (Same pattern as SchoolErp.)
/// </summary>
public sealed class PlatformAdminRequirement(string? permission = null, bool needsCode = true) : IAuthorizationRequirement
{
    /// <summary>The <see cref="Permissions"/> code needed; null: any admin.</summary>
    public string? Permission { get; } = permission;

    /// <summary>The admin typed their authenticator code on this sign-in lately (false only for setting up and typing that code).</summary>
    public bool NeedsCode { get; } = needsCode;
}

public sealed class PlatformAdminHandler(AppDbContext db, Microsoft.Extensions.Options.IOptions<AuthOptions> options, TimeProvider clock) : AuthorizationHandler<PlatformAdminRequirement>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, PlatformAdminRequirement requirement)
    {
        // A shop's PIN says nothing about who this is.
        if (context.User.HasClaim(claim => claim.Type == AppClaims.PinOnly))
        {
            return;
        }


        if (context.User.FindFirst(AppClaims.PlatformAdmin)?.Value != "true" || context.User.UserId() is not { } userId)
        {
            return;
        }

        var permissions = await Permissions.ForUserAsync(db, userId);
        if (permissions is null || (requirement.Permission is not null && !permissions.Contains(requirement.Permission)))
        {
            return;
        }

        if (requirement.NeedsCode && options.Value.AdminTwoStep && !await AdminTwoStep.SessionVerifiedAsync(db, context.User, options.Value, clock))
        {
            return;
        }

        context.Succeed(requirement);
    }
}

public sealed record AdminDto(Guid UserId, string Name, string Phone, AdminRole Role, DateTimeOffset AddedAt, string? AddedBy, Guid? CustomRoleId = null, string? CustomRoleName = null);

/// <summary><see cref="CustomRoleId"/> with <see cref="AdminRole.Custom"/>: one of the super admin's own roles.</summary>
public sealed record AddAdminRequest(string? Phone, AdminRole? Role, Guid? CustomRoleId = null);

public sealed record AdminRoleRequest(AdminRole? Role, Guid? CustomRoleId = null);

/// <summary><see cref="OldClaims"/>: UPI payments waiting over a day. <see cref="JobsBehind"/>: daily jobs that failed or haven't run for over a day.</summary>
public sealed record PlatformOverview(int Shops, int Active, int Blocked, int AwaitingApproval, int NewThisWeek, int Households, int OldClaims = 0, int JobsBehind = 0);

public sealed record PlatformShopRow(
    Guid Id, string Name, string? Area, string Slug, DateTimeOffset CreatedAt, DateTimeOffset? ApprovedAt, bool IsActive,
    string? BlockedReason, string? OwnerName, string? OwnerPhone, string? PlanCode = null, Billing.SubscriptionStatus? PlanStatus = null, DateTimeOffset? PlanEndsAt = null, string? ShopCode = null, bool TradeRequested = false);

public sealed record PlatformPerson(Guid UserId, Guid MembershipId, string Name, string Phone, ShopRole Role, bool IsActive, bool LockedOut);

public sealed record PlatformShopDetail(
    PlatformShopRow Shop, string? Address, string? AdminNote, IReadOnlyList<PlatformPerson> People,
    int Customers, int BillsLast30Days, DateTimeOffset? LastBillAt, BalanceCheckDto? LastBalanceCheck,
    string? ShopNo = null, string? Gstin = null, string? Market = null, string? Place = null, double? Latitude = null, double? Longitude = null, bool HasPhoto = false,
    ShopType Type = ShopType.Kirana, IReadOnlyList<ShopType>? ExtraTypes = null, IReadOnlyList<ShopType>? RequestedTypes = null, DateTimeOffset? SupportUntil = null, bool TagPhotos = false);

public sealed record BlockRequest(string? Reason);

/// <summary>The shop's trades, set by a platform admin: the main one and any others it also sells.</summary>
public sealed record ShopTradesRequest(ShopType Type, IReadOnlyList<ShopType>? ExtraTypes);

public sealed record NoteRequest(string? Note);

/// <summary>Whether the shop may use "Photo of the tag".</summary>
public sealed record TagPhotosRequest(bool Allowed);

public sealed record CreateShopRequest(
    string? ShopName, string? OwnerName, string? Phone, string? Area, ShopType? Type, string? Language, IReadOnlyList<AddPersonRequest>? People = null,
    Guid? MarketId = null, double? Latitude = null, double? Longitude = null, string? PhotoDataUrl = null, string? Gstin = null, string? ShopNo = null,
    string? State = null, string? District = null, string? City = null, string? Village = null, bool AddTradeItems = false, string? Email = null);

/// <summary>The new shop. A new owner account gets a one-time password to pass on; an existing one keeps theirs.</summary>
public sealed record CreatedShop(Guid ShopId, string Slug, bool NewAccount, string? TempPassword, string? ShopCode = null);

/// <summary>
/// The super-admin's view of every shop: an overview, a searchable list, one shop's people and activity, approve,
/// block or unblock (blocking signs everyone in that shop out on their next tap), a private support note, and
/// unlocking a person locked out by wrong passwords. Runs without a shop: shop-owned tables are only read inside a
/// scope working as that one shop, so row-level security still applies.
/// </summary>
public static class PlatformEndpoints
{
    public static IEndpointRouteBuilder MapPlatform(this IEndpointRouteBuilder app)
    {
        // Every admin sees the shops; approving and blocking is for approvers; notes and unlocking for support; managing
        // admins for super admins only. A super admin can do it all.
        var group = app.MapGroup("/api/v1/platform").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdmin).RecordsActivity();
        group.MapGet("/activity", (Guid? shopId, Guid? adminId, long? before, DateOnly? from, DateOnly? to, AppDbContext db, CancellationToken ct) =>
                PlatformActivityLog.ListAsync(shopId, adminId, before, from, to, db, ct))
            .RequireAuthorization(AppPolicies.PlatformSuper);
        group.MapGet("/activity/check", (AppDbContext db, TimeProvider clock, CancellationToken ct) => PlatformActivityLog.CheckAsync(db, clock, ct))
            .RequireAuthorization(AppPolicies.PlatformSuper);
        group.MapGet("/overview", OverviewAsync);
        group.MapGet("/shops", ListAsync);
        group.MapGet("/shops/{id:guid}", GetAsync);
        group.MapGet("/shops/{id:guid}/photo", async (Guid id, AppDbContext db, CancellationToken ct) =>
            await db.ShopPhotos.AsNoTracking().Where(p => p.ShopId == id).Select(p => new { p.Data, p.ContentType }).SingleOrDefaultAsync(ct) is { } photo
                ? Results.File(photo.Data, photo.ContentType)
                : Results.NotFound());
        group.MapPost("/shops", CreateShopAsync).RequireAuthorization(AppPolicies.PlatformOpenShop);
        group.MapPost("/shops/{id:guid}/people", AddPersonAsync).RequireAuthorization(AppPolicies.PlatformOpenShop);
        group.MapPost("/shops/{id:guid}/people/{membershipId:guid}/active", (Guid id, Guid membershipId, bool active, ClaimsPrincipal admin, AppDbContext db, Billing.Entitlements entitlements, CancellationToken ct) =>
            ShopPeople.SetActiveAsync(membershipId, active, id, admin.UserId(), db, entitlements, ct)).RequireAuthorization(AppPolicies.PlatformOpenShop);
        group.MapPost("/shops/{id:guid}/approve", ApproveAsync).RequireAuthorization(AppPolicies.PlatformApprover);
        group.MapPost("/shops/{id:guid}/block", BlockAsync).RequireAuthorization(AppPolicies.PlatformApprover);
        group.MapPost("/shops/{id:guid}/unblock", UnblockAsync).RequireAuthorization(AppPolicies.PlatformApprover);
        group.MapPut("/shops/{id:guid}/note", NoteAsync).RequireAuthorization(AppPolicies.PlatformSupport);
        group.MapPut("/shops/{id:guid}/trades", TradesAsync).RequireAuthorization(AppPolicies.PlatformApprover);
        group.MapPut("/shops/{id:guid}/tag-photos", (Guid id, TagPhotosRequest request, AppDbContext db, ClaimsPrincipal user, IServiceScopeFactory scopes, CancellationToken ct) =>
            ChangeAsync(id, db, ct, shop => shop.TagPhotos = request.Allowed, scopes, user, request.Allowed ? "tag-photos-on" : "tag-photos-off"))
            .RequireAuthorization(AppPolicies.PlatformApprover);
        group.MapPost("/users/{userId:guid}/unlock", UnlockAsync).RequireAuthorization(AppPolicies.PlatformSupport);
        group.MapGet("/admins", ListAdminsAsync).RequireAuthorization(AppPolicies.PlatformSuper);
        group.MapPost("/admins", AddAdminAsync).RequireAuthorization(AppPolicies.PlatformSuper);
        group.MapPut("/admins/{userId:guid}", ChangeAdminAsync).RequireAuthorization(AppPolicies.PlatformSuper);
        group.MapDelete("/admins/{userId:guid}", RemoveAdminAsync).RequireAuthorization(AppPolicies.PlatformSuper);
        return app;
    }

    /// <summary>
    /// Opens a shop for a shopkeeper who can't sign up alone (on a visit or a call). It starts approved, on the usual
    /// trial. A number with no account gets one with a one-time password, shown once, which the owner changes later.
    /// </summary>
    private static async Task<IResult> CreateShopAsync(
        CreateShopRequest request, AppDbContext db, IPasswordHasher<User> hasher, TimeProvider clock, ClaimsPrincipal admin,
        Billing.Entitlements entitlements, ILogger<PlatformAdmin> logger, IServiceScopeFactory scopes, IServiceProvider services,
        Microsoft.Extensions.Options.IOptions<EmailOptions> emailOptions, ILogger<EmailCode> emailLogger, CancellationToken ct)
    {
        if (!EmailCodes.LooksValid(request.Email))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Email"] = ["Enter a valid email, or leave it empty."] });
        }

        var phone = PhoneNumber.Normalize(request.Phone);
        var shopName = request.ShopName?.Trim();
        var ownerName = request.OwnerName?.Trim();
        var errors = new Dictionary<string, string[]>();
        if (shopName is not { Length: >= 2 and <= 120 }) errors["ShopName"] = ["Enter the shop's name."];
        if (phone is null) errors["Phone"] = ["Enter the owner's mobile number."];
        if (request.Language is not (null or "en" or "hi")) errors["Language"] = ["Language must be en or hi."];
        var user = phone is null ? null : await db.Users.SingleOrDefaultAsync(u => u.Phone == phone, ct);
        if (user is null && ownerName is not { Length: >= 2 and <= 120 }) errors["OwnerName"] = ["Enter the owner's name."];
        if (request.MarketId is { } marketId && !await db.Markets.AnyAsync(m => m.Id == marketId, ct)) errors["MarketId"] = ["Choose a market from the list."];
        if (request.Latitude is not null != request.Longitude is not null || request.Latitude is < -90 or > 90 || request.Longitude is < -180 or > 180) errors["Latitude"] = ["The location isn't valid."];
        var gstin = string.IsNullOrWhiteSpace(request.Gstin) ? null : request.Gstin.Trim().ToUpperInvariant();
        if (gstin is not null && !Ledger.GstExport.IsValidGstin(gstin)) errors["Gstin"] = ["This GSTIN isn't valid: check each letter and digit (the last one is a check digit)."];
        var shopNo = request.ShopNo?.Trim();
        if (shopNo?.Length > 30) errors["ShopNo"] = ["Keep the shop number short."];
        var shopId = Guid.CreateVersion7();
        var photo = Markets.ParsePhoto(shopId, request.PhotoDataUrl);
        if (request.PhotoDataUrl is not null && photo is null) errors["PhotoDataUrl"] = ["Send a JPEG or WebP photo under 150 KB."];
        // Nothing proves who opened an unproved account, and the shop would become theirs. The same rule as making an admin.
        if (user is { PhoneVerifiedAt: null }) errors["Phone"] = ["This number hasn't been proved yet. Ask the owner to sign in once with an SMS code, then open the shop."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        string? tempPassword = null;
        if (user is null)
        {
            tempPassword = Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(5)).ToLowerInvariant();
            user = new User { Phone = phone!, FullName = ownerName!, PreferredLanguage = request.Language ?? "hi" };
            user.Email = string.IsNullOrWhiteSpace(request.Email) ? null : EmailCodes.Normalize(request.Email);
            user.PasswordHash = hasher.HashPassword(user, tempPassword);
            db.Users.Add(user);
        }

        var area = request.Area?.Trim();
        var shop = new Shop
        {
            Id = shopId,
            BillPrefix = Ledger.BillNumbers.ForNewShop(shopName),
            MarketId = request.MarketId,
            State = Markets.Clean(request.State),
            District = Markets.Clean(request.District),
            City = Markets.Clean(request.City),
            Village = Markets.Clean(request.Village),
            Gstin = gstin,
            ShopNo = string.IsNullOrEmpty(shopNo) ? null : shopNo,
            Latitude = request.Latitude,
            Longitude = request.Longitude,
            Name = shopName!,
            Slug = AuthService.NewSlug(shopName!),
            Area = string.IsNullOrEmpty(area) ? null : area[..Math.Min(area.Length, 120)],
            Type = request.Type ?? ShopType.Kirana,
            ApprovedAt = clock.GetUtcNow(),
        };
        // All or nothing: a refused extra person undoes the whole shop, so the admin log's "failed" is the truth.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        db.Shops.Add(shop);
        if (photo is not null) db.ShopPhotos.Add(photo);
        db.Memberships.Add(new Membership { UserId = user.Id, ShopId = shop.Id, Role = ShopRole.Owner });
        await db.SaveChangesAsync(ct);
        logger.LogWarning("Admin {AdminId} opened shop {ShopId} for user {UserId}", admin.UserId(), shop.Id, user.Id);

        // More owners and helpers, as far as the shop's plan (the trial: Gold) allows; the first refusal stops here.
        foreach (var person in request.People ?? [])
        {
            if (await ShopPeople.CheckAsync(person, shop.Id, db, entitlements, ct) is { } problem)
            {
                return problem;
            }

            await ShopPeople.AddAsync(person, shop.Id, db, hasher, ct);
        }

        await transaction.CommitAsync(ct);
        if (request.AddTradeItems)
        {
            await Catalogue.MasterItems.AddTradeListAsync(scopes, shop.Id, user.Id, ct);
        }
        var number = await db.Shops.AsNoTracking().Where(s => s.Id == shop.Id).Select(s => s.Number).SingleAsync(ct);
        if (tempPassword is not null)
        {
            // A new owner with an email: the confirm code goes to them now, so a reset by email works from day one.
            await EmailCodes.SendConfirmQuietlyAsync(db, services, emailOptions.Value, clock, emailLogger, user, ct);
        }

        return TypedResults.Ok(new CreatedShop(shop.Id, shop.Slug, tempPassword is not null, tempPassword, Shop.FormatCode(number)));
    }

    private static async Task<IResult> AddPersonAsync(
        Guid id, AddPersonRequest request, AppDbContext db, IPasswordHasher<User> hasher, Billing.Entitlements entitlements, CancellationToken ct)
    {
        if (!await db.Shops.AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        return await ShopPeople.CheckAsync(request, id, db, entitlements, ct) ?? await ShopPeople.AddAsync(request, id, db, hasher, ct);
    }

    private static async Task<IReadOnlyList<AdminDto>> ListAdminsAsync(AppDbContext db, CancellationToken ct) =>
        await (from a in db.PlatformAdmins.AsNoTracking()
               join u in db.Users.AsNoTracking() on a.UserId equals u.Id
               join adder in db.Users.AsNoTracking() on a.AddedByUserId equals (Guid?)adder.Id into adders
               from b in adders.DefaultIfEmpty()
               orderby a.Role, u.FullName
               select new AdminDto(u.Id, u.FullName, Masking.Phone(u.Phone)!, a.Role, a.CreatedAt, b == null ? null : b.FullName, a.CustomRoleId,
                   db.PlatformRoles.Where(r => r.Id == a.CustomRoleId).Select(r => r.Name).FirstOrDefault()))
            .ToListAsync(ct);

    /// <summary>
    /// Gives a person admin access by their phone number. They need an account, and (outside Development) a number an
    /// SMS code has proved: otherwise someone who signed up first with that number would get the access.
    /// </summary>
    private static async Task<IResult> AddAdminAsync(
        AddAdminRequest request, AppDbContext db, ClaimsPrincipal admin, IHostEnvironment env, ILogger<PlatformAdmin> logger, CancellationToken ct)
    {
        var phone = PhoneNumber.Normalize(request.Phone);
        if (phone is null || request.Role is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Phone"] = ["Enter their mobile number and choose a role."] });
        }

        var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Phone == phone && u.IsActive, ct);
        if (user is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Phone"] = ["No account with this number. Ask them to sign up first."] });
        }

        if (user.PhoneVerifiedAt is null && !env.IsDevelopment())
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Phone"] = ["Ask them to sign in once with an SMS code first, so we know the number is theirs."] });
        }

        if (await db.PlatformAdmins.AnyAsync(a => a.UserId == user.Id, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "They are already an admin. Change their role instead.");
        }

        if (await CustomRoleProblemAsync(request.Role.Value, request.CustomRoleId, db, ct) is { } badRole)
        {
            return badRole;
        }

        db.PlatformAdmins.Add(new PlatformAdmin { UserId = user.Id, Role = request.Role.Value, CustomRoleId = request.Role == AdminRole.Custom ? request.CustomRoleId : null, AddedByUserId = admin.UserId() });
        await db.SaveChangesAsync(ct);
        logger.LogWarning("Admin {AdminId} made user {UserId} a platform admin ({Role})", admin.UserId(), user.Id, request.Role);
        return TypedResults.Ok(await ListAdminsAsync(db, ct));
    }

    private static async Task<IResult> ChangeAdminAsync(
        Guid userId, AdminRoleRequest request, AppDbContext db, ClaimsPrincipal admin, ILogger<PlatformAdmin> logger, CancellationToken ct)
    {
        if (request.Role is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Role"] = ["Choose a role."] });
        }

        var row = await db.PlatformAdmins.SingleOrDefaultAsync(a => a.UserId == userId, ct);
        if (row is null)
        {
            return TypedResults.NotFound();
        }

        // Nobody changes their own access: another super admin has to.
        if (userId == admin.UserId())
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "You can't change your own role. Ask another super admin.");
        }

        if (row.Role == AdminRole.Super && request.Role != AdminRole.Super && await LastSuperAsync(db, userId, ct))
        {
            return LastSuper();
        }

        if (await CustomRoleProblemAsync(request.Role.Value, request.CustomRoleId, db, ct) is { } badRole)
        {
            return badRole;
        }

        (row.Role, row.CustomRoleId) = (request.Role.Value, request.Role == AdminRole.Custom ? request.CustomRoleId : null);
        await db.SaveChangesAsync(ct);
        // A new role starts with a fresh code on every device.
        await AdminTwoStep.ForgetCodeAsync(db, userId, ct);
        logger.LogWarning("Admin {AdminId} changed user {UserId} to {Role}", admin.UserId(), userId, request.Role);
        return TypedResults.Ok(await ListAdminsAsync(db, ct));
    }

    /// <summary>Takes the access away at once (the next request is refused). The last super admin can't be removed.</summary>
    private static async Task<IResult> RemoveAdminAsync(Guid userId, AppDbContext db, ClaimsPrincipal admin, ILogger<PlatformAdmin> logger, CancellationToken ct)
    {
        var row = await db.PlatformAdmins.SingleOrDefaultAsync(a => a.UserId == userId, ct);
        if (row is null)
        {
            return TypedResults.NotFound();
        }

        if (row.Role == AdminRole.Super && await LastSuperAsync(db, userId, ct))
        {
            return LastSuper();
        }

        db.PlatformAdmins.Remove(row);
        await db.SaveChangesAsync(ct);
        await AdminTwoStep.ForgetCodeAsync(db, userId, ct);
        logger.LogWarning("Admin {AdminId} removed platform admin {UserId}", admin.UserId(), userId);
        return TypedResults.Ok(await ListAdminsAsync(db, ct));
    }

    private static async Task<IResult?> CustomRoleProblemAsync(AdminRole role, Guid? customRoleId, AppDbContext db, CancellationToken ct) =>
        role != AdminRole.Custom ? null
            : customRoleId is { } id && await db.PlatformRoles.AnyAsync(r => r.Id == id, ct) ? null
            : TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["CustomRoleId"] = ["Choose one of your roles."] });

    private static async Task<bool> LastSuperAsync(AppDbContext db, Guid userId, CancellationToken ct) =>
        !await db.PlatformAdmins.AnyAsync(a => a.Role == AdminRole.Super && a.UserId != userId, ct);

    private static IResult LastSuper() =>
        TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "There must always be one super admin. Make someone else super admin first.");

    private static async Task<PlatformOverview> OverviewAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var weekAgo = now.AddDays(-7);
        var dayAgo = now.AddHours(-26);
        var shops = db.Shops.AsNoTracking();
        return new PlatformOverview(
            await shops.CountAsync(ct),
            await shops.CountAsync(s => s.IsActive, ct),
            await shops.CountAsync(s => !s.IsActive, ct),
            await shops.CountAsync(s => s.IsActive && s.ApprovedAt == null, ct),
            await shops.CountAsync(s => s.CreatedAt >= weekAgo, ct),
            await db.Users.CountAsync(u => !db.Memberships.Any(m => m.UserId == u.Id), ct),
            await db.PaymentClaims.CountAsync(c => c.Status == Billing.ClaimStatus.Pending && c.CreatedAt < now.AddDays(-1), ct),
            await db.JobRuns.CountAsync(r => !r.Succeeded || r.LastRanAt < dayAgo, ct));
    }

    /// <summary>Shops by newest; <paramref name="status"/> = new | active | blocked; <paramref name="q"/> matches name, area or owner phone.</summary>
    private static async Task<IReadOnlyList<PlatformShopRow>> ListAsync(AppDbContext db, TimeProvider clock, string? q, string? status, string? plan, CancellationToken ct)
    {
        var shops = db.Shops.AsNoTracking();
        shops = status switch
        {
            "new" => shops.Where(s => s.IsActive && s.ApprovedAt == null),
            "active" => shops.Where(s => s.IsActive),
            "blocked" => shops.Where(s => !s.IsActive),
            _ => shops,
        };
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = $"%{q.Trim()}%";
            var digits = new string(q.Where(char.IsAsciiDigit).ToArray());
            var number = Shop.ParseCode(q);
            shops = shops.Where(s => (number != null && s.Number == number) || EF.Functions.ILike(s.Name, term) || (s.Area != null && EF.Functions.ILike(s.Area, term))
                || (digits.Length >= 4 && db.Memberships.Any(m => m.ShopId == s.Id && db.Users.Any(u => u.Id == m.UserId && u.Phone.Contains(digits)))));
        }

        // Plans are worked out from dates, not stored: "trial" picks shops on trial, "paid" shops that have paid and
        // aren't past their grace days, any other value a plan's code.
        var plans = await Billing.BillingEndpoints.ShopPlansAsync(db, clock, ct);
        if (!string.IsNullOrWhiteSpace(plan))
        {
            var ids = plans.Where(p => plan switch
            {
                "trial" => p.Value.Status == Billing.SubscriptionStatus.Trial,
                "paid" => p.Value.Status is Billing.SubscriptionStatus.Active or Billing.SubscriptionStatus.Grace,
                _ => p.Value.PlanCode == plan && p.Value.Status != Billing.SubscriptionStatus.Trial,
            }).Select(p => p.Key).ToList();
            shops = shops.Where(s => ids.Contains(s.Id));
        }

        var rows = await Rows(db, shops.OrderByDescending(s => s.CreatedAt).Take(200)).ToListAsync(ct);
        return rows.Select(r => plans.TryGetValue(r.Id, out var e) ? r with { PlanCode = e.PlanCode, PlanStatus = e.Status, PlanEndsAt = e.EndsAt } : r).ToList();
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, IServiceScopeFactory scopes, TimeProvider clock, ClaimsPrincipal admin, CancellationToken ct)
    {
        var row = await Rows(db, db.Shops.Where(s => s.Id == id)).SingleOrDefaultAsync(ct);
        if (row is null)
        {
            return TypedResults.NotFound();
        }

        var shop = await db.Shops.AsNoTracking().SingleAsync(s => s.Id == id, ct);
        var now = clock.GetUtcNow();
        var people = await (from m in db.Memberships.AsNoTracking()
                            join u in db.Users.AsNoTracking() on m.UserId equals u.Id
                            where m.ShopId == id
                            orderby m.Role, u.FullName
                            select new PlatformPerson(u.Id, m.Id, u.FullName, Masking.Phone(u.Phone)!, m.Role, m.IsActive && u.IsActive, u.LockoutEndsAt > now))
            .ToListAsync(ct);

        // Shop-owned numbers: read as that shop, in its own scope.
        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(id);
        var shopDb = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var monthAgo = now.AddDays(-30);
        var check = await shopDb.BalanceChecks.AsNoTracking().OrderByDescending(c => c.CheckedAt).FirstOrDefaultAsync(ct);
        // Logged admin access (project plan): every look at a shop leaves a row in that shop's own audit log.
        shopDb.AuditEntries.Add(Audit(id, admin, "view", "{}"));
        await shopDb.SaveChangesAsync(ct);
        return TypedResults.Ok(new PlatformShopDetail(
            row, shop.Address, shop.AdminNote, people,
            await shopDb.Customers.CountAsync(ct),
            await shopDb.Bills.CountAsync(b => b.CreatedAt >= monthAgo, ct),
            await shopDb.Bills.MaxAsync(b => (DateTimeOffset?)b.CreatedAt, ct),
            check is null ? null : BalanceChecks.ToDto(check),
            shop.ShopNo, shop.Gstin,
            shop.MarketId is { } marketId ? await db.Markets.AsNoTracking().Where(m => m.Id == marketId).Select(m => m.Name).SingleOrDefaultAsync(ct) : null,
            string.Join(", ", new[] { shop.Village, shop.City, shop.District, shop.State }.Where(x => !string.IsNullOrEmpty(x))) is { Length: > 0 } place ? place : null,
            shop.Latitude, shop.Longitude, await db.ShopPhotos.AnyAsync(p => p.ShopId == id, ct),
            shop.Type, ShopTypes.Parse(shop.ExtraTypes), shop.RequestedTypes is null ? null : ShopTypes.Parse(shop.RequestedTypes), SupportAccess.Active(shop.SupportAccessUntil, clock), shop.TagPhotos));
    }

    private static Task<IResult> ApproveAsync(Guid id, AppDbContext db, TimeProvider clock, ClaimsPrincipal user, IServiceScopeFactory scopes, ILogger<PlatformAdmin> logger, CancellationToken ct) =>
        ChangeAsync(id, db, ct, shop =>
        {
            shop.ApprovedAt ??= clock.GetUtcNow();
            logger.LogInformation("Admin {UserId} approved shop {ShopId}", user.UserId(), id);
        }, scopes, user, "approve");

    private static async Task<IResult> BlockAsync(Guid id, BlockRequest request, AppDbContext db, ClaimsPrincipal user, IServiceScopeFactory scopes, ILogger<PlatformAdmin> logger, CancellationToken ct)
    {
        var reason = request.Reason?.Trim();
        if (reason is not { Length: >= 3 and <= 300 })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Reason"] = ["Say why the shop is blocked (shown to its owner)."] });
        }

        return await ChangeAsync(id, db, ct, shop =>
        {
            shop.IsActive = false;
            shop.BlockedReason = reason;
            logger.LogWarning("Admin {UserId} blocked shop {ShopId}", user.UserId(), id);
        }, scopes, user, "block");
    }

    private static Task<IResult> UnblockAsync(Guid id, AppDbContext db, ClaimsPrincipal user, IServiceScopeFactory scopes, ILogger<PlatformAdmin> logger, CancellationToken ct) =>
        ChangeAsync(id, db, ct, shop =>
        {
            shop.IsActive = true;
            shop.BlockedReason = null;
            logger.LogInformation("Admin {UserId} unblocked shop {ShopId}", user.UserId(), id);
        }, scopes, user, "unblock");

    /// <summary>Assigns the shop's trades (what its screens, items and plans follow) and closes the owner's request.</summary>
    private static async Task<IResult> TradesAsync(Guid id, ShopTradesRequest request, AppDbContext db, ClaimsPrincipal user, IServiceScopeFactory scopes, CancellationToken ct)
    {
        if (!Enum.IsDefined(request.Type) || (request.ExtraTypes ?? []).Any(t => !Enum.IsDefined(t)))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Type"] = ["Unknown trade."] });
        }

        return await ChangeAsync(id, db, ct, shop =>
        {
            shop.Type = request.Type;
            shop.ExtraTypes = (request.ExtraTypes ?? []).Select(ShopTypes.Current).Where(x => x != ShopTypes.Current(request.Type)).Distinct().Select(ShopTypes.Name).ToArray();
            shop.RequestedTypes = null;
        }, scopes, user, "trades");
    }

    private static Task<IResult> NoteAsync(Guid id, NoteRequest request, AppDbContext db, CancellationToken ct) =>
        ChangeAsync(id, db, ct, shop => shop.AdminNote = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim()[..Math.Min(request.Note.Trim().Length, 2000)]);

    /// <summary>Support: lifts a lockout from too many wrong passwords or PINs.</summary>
    private static async Task<IResult> UnlockAsync(Guid userId, AppDbContext db, ClaimsPrincipal admin, ILogger<PlatformAdmin> logger, CancellationToken ct)
    {
        var person = await db.Users.SingleOrDefaultAsync(u => u.Id == userId, ct);
        if (person is null)
        {
            return TypedResults.NotFound();
        }

        (person.LockoutEndsAt, person.FailedSignInCount, person.LockoutCount) = (null, 0, 0);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Admin {AdminId} unlocked user {UserId}", admin.UserId(), userId);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> ChangeAsync(
        Guid id, AppDbContext db, CancellationToken ct, Action<Shop> change, IServiceScopeFactory? scopes = null, ClaimsPrincipal? admin = null, string? action = null)
    {
        var shop = await db.Shops.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (shop is null)
        {
            return TypedResults.NotFound();
        }

        change(shop);
        await db.SaveChangesAsync(ct);
        if (scopes is not null && admin is not null && action is not null)
        {
            // The change is done: a failure writing the shop's own audit copy mustn't make it look "failed" (the admin log has it).
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(id);
                var shopDb = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                shopDb.AuditEntries.Add(Audit(id, admin, action, System.Text.Json.JsonSerializer.Serialize(new { reason = shop.BlockedReason })));
                await shopDb.SaveChangesAsync(CancellationToken.None);
            }
            catch (Exception ex)
            {
                scopes.CreateScope().ServiceProvider.GetRequiredService<ILogger<PlatformAdmin>>().LogError(ex, "Shop {ShopId}: {Action} done, but its audit copy failed", id, action);
            }
        }
        return TypedResults.Ok(await Rows(db, db.Shops.Where(s => s.Id == id)).SingleAsync(ct));
    }

    private static AuditEntry Audit(Guid shopId, ClaimsPrincipal admin, string action, string changes) =>
        new() { UserId = admin.UserId()!.Value, Table = "platform_admin", RecordId = shopId, Action = action, Changes = changes };

    private static IQueryable<PlatformShopRow> Rows(AppDbContext db, IQueryable<Shop> shops) =>
        from s in shops.AsNoTracking()
        let owner = (from m in db.Memberships
                     join u in db.Users on m.UserId equals u.Id
                     where m.ShopId == s.Id && m.Role == ShopRole.Owner
                     orderby m.CreatedAt
                     select u).FirstOrDefault()
        select new PlatformShopRow(s.Id, s.Name, s.Area, s.Slug, s.CreatedAt, s.ApprovedAt, s.IsActive, s.BlockedReason,
            owner == null ? null : owner.FullName, owner == null ? null : Masking.Phone(owner.Phone), null, null, null, "GKS-" + s.Number.ToString().PadLeft(6, '0'), s.RequestedTypes != null);
}

/// <summary>The "Platform" config section. <see cref="AdminPhones"/>: numbers made platform admins at start-up (they must have an account).</summary>
public sealed class PlatformOptions
{
    public const string SectionName = "Platform";

    public string[] AdminPhones { get; set; } = [];

    /// <summary>
    /// True: households don't find a new shop, or send it lists, until a platform admin approves it. The shop itself
    /// works from the first minute (billing, khata), so holding it never stops a shopkeeper's day.
    /// </summary>
    public bool HoldNewShops { get; set; }
}

/// <summary>
/// At start-up, adds the configured phones to platform_admins. Only accounts whose number an SMS code has proved (in
/// Development, any), so nobody can claim admin by signing up with the admin's number first. Removing a phone from
/// config doesn't remove anyone.
/// </summary>
public sealed class PlatformAdminSeeder(IServiceScopeFactory scopes, Microsoft.Extensions.Options.IOptions<PlatformOptions> options, IHostEnvironment env, ILogger<PlatformAdminSeeder> logger) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        var phones = options.Value.AdminPhones.Select(PhoneNumber.Normalize).OfType<string>().ToList();
        if (phones.Count == 0)
        {
            return;
        }

        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var anyAccount = env.IsDevelopment();
        var users = await db.Users
            .Where(u => phones.Contains(u.Phone) && (anyAccount || u.PhoneVerifiedAt != null) && !db.PlatformAdmins.Any(a => a.UserId == u.Id))
            .Select(u => u.Id).ToListAsync(cancellationToken);
        foreach (var userId in users)
        {
            db.PlatformAdmins.Add(new PlatformAdmin { UserId = userId });
            logger.LogInformation("User {UserId} made a platform admin from config", userId);
        }

        await db.SaveChangesAsync(cancellationToken);
        // An admin made from the settings file, not by a person in the admin screen: in the chained log all the same.
        foreach (var userId in users)
        {
            await PlatformActivityLog.RecordSecurityAsync(scopes, userId, "CONFIG admin added", new { source = "Platform:AdminPhones" }, cancellationToken);
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
