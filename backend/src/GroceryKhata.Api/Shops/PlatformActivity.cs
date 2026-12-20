using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>
/// One thing a platform admin did: approved or blocked a shop, gave free access, confirmed or refunded a payment,
/// opened a shop, changed an admin... Written for every successful change under /api/v1/platform, so nothing an admin
/// does is missing from the record. Never edited or deleted.
/// </summary>
public sealed class PlatformActivity : Entity
{
    public Guid AdminUserId { get; set; }

    /// <summary>The method and route: "POST /shops/{id}/block".</summary>
    public required string Action { get; set; }

    /// <summary>The shop it was about, when the route names one.</summary>
    public Guid? ShopId { get; set; }

    /// <summary>The route's other ids and what was sent (reason, months, amount…), as JSON.</summary>
    public required string Detail { get; set; }

    /// <summary>Why the admin did it, from <see cref="PlatformActivityLog.Reasons"/> (shop asked for help, payment issue…).</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(30)]
    public string? Reason { get; set; }

    /// <summary>The admin's own words: a ticket number, who asked, what was wrong.</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(300)]
    public string? ReasonNote { get; set; }

    /// <summary>Null: the action was started (and, with no "failed" row after it, done). "failed": the one before it didn't work.</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string? Outcome { get; set; }

    /// <summary>1, 2, 3… in the order rows were written. Set by the database (trigger), never by the app.</summary>
    public long Seq { get; set; }

    /// <summary>The <see cref="Hash"/> of the row before: a removed or changed row breaks the chain.</summary>
    public string? PrevHash { get; set; }

    /// <summary>SHA-256 of this row with <see cref="PrevHash"/>, made by the database when the row is added.</summary>
    public string? Hash { get; set; }
}

/// <summary>A request whose full body must not go into the admin log (a list of people): <see cref="ForLog"/> is written instead.</summary>
public interface ILoggedShort
{
    object ForLog { get; }
}

public sealed record PlatformActivityDto(Guid Id, DateTimeOffset At, string Admin, string Action, Guid? ShopId, string? ShopName, JsonElement Detail, string? Reason = null, string? ReasonNote = null, long Seq = 0, string? Outcome = null);

/// <summary><see cref="FirstBroken"/>: the first row whose fingerprint or number doesn't fit the chain (a row changed or removed); null: all fine.</summary>
/// <summary>One time an admin opened or changed the shop, as its owner sees it. <see cref="Outcome"/>: null done, "viewed", "failed".</summary>
public sealed record ShopAdminAccessDto(long Seq, DateTimeOffset At, string Admin, string Action, string? Reason, string? ReasonNote, string? Outcome);

public sealed record PlatformLogCheck(long Rows, long? FirstBroken, DateTimeOffset CheckedAt);

public static class PlatformActivityLog
{
    /// <summary>Why an admin changes something (report step 2, like Google's access reason codes). "other" needs a note.</summary>
    public static readonly IReadOnlySet<string> Reasons = new HashSet<string> { "shop_asked", "payment", "new_shop", "fraud_check", "legal", "fix_mistake", "other" };

    public const string ReasonHeader = "X-Admin-Reason";
    public const string NoteHeader = "X-Admin-Note";

    /// <summary>
    /// Every POST, PUT or DELETE in the group needs a reason (headers <see cref="ReasonHeader"/> and
    /// <see cref="NoteHeader"/>, URL-encoded) and is recorded with it after it has run successfully.
    /// </summary>
    public static RouteGroupBuilder RecordsActivity(this RouteGroupBuilder group)
    {
        group.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            if (http.User.UserId() is not { } adminId)
            {
                return await next(context);
            }

            if (HttpMethods.IsGet(http.Request.Method))
            {
                // Every admin read is logged (who looked at what, with what was searched). One shop's pages also carry its
                // ShopId, so its owner sees the look on their access page. Searching by part of a phone number finds people
                // like a reveal does: it needs the reveal permission and counts toward the hourly limit.
                var raw = (http.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText ?? "";
                var q = http.Request.Query["q"].ToString();
                // Part of a number (4 to 9 digits) can dig numbers out; the whole number (10+) tells nothing new and is just logged.
                var digits = q.Count(char.IsAsciiDigit);
                var phoneSearch = digits is >= 4 and < 10 && q.All(c => char.IsAsciiDigit(c) || c is ' ' or '+' or '-');
                if (phoneSearch && await Reveals.RefusedAsync(http, adminId) is { } refused)
                {
                    return refused;
                }

                var looked = await next(context);
                if (StatusOf(looked, http) < 300)
                {
                    var seenDetail = new Dictionary<string, object?>();
                    foreach (var (key, value) in http.Request.RouteValues) seenDetail[key] = value;
                    foreach (var (key, value) in http.Request.Query) seenDetail[key] = value.ToString();
                    Guid? viewed = raw.Contains("/shops/{id", StringComparison.Ordinal) && !raw.EndsWith("/photo", StringComparison.Ordinal)
                        && Guid.TryParse(http.Request.RouteValues["id"]?.ToString(), out var lookedAt) ? lookedAt : null;
                    await WriteAsync(http.RequestServices.GetRequiredService<IServiceScopeFactory>(), new PlatformActivity
                    {
                        AdminUserId = adminId,
                        Action = phoneSearch ? Reveals.SearchAction : $"GET {raw.Replace("/api/v1/platform", "", StringComparison.Ordinal).TrimEnd('/')}",
                        ShopId = viewed,
                        Detail = JsonSerializer.Serialize(seenDetail, JsonOptions),
                        // A phone search counts like a reveal (no outcome); other reads are "viewed".
                        Outcome = phoneSearch ? null : "viewed",
                    }, http.RequestAborted);
                }
                return looked;
            }

            var reason = http.Request.Headers[ReasonHeader].ToString().Trim();
            var note = Uri.UnescapeDataString(http.Request.Headers[NoteHeader].ToString()).Trim();
            var required = http.RequestServices.GetRequiredService<Microsoft.Extensions.Options.IOptions<AuthOptions>>().Value.AdminReasonRequired;
            if (required && (!Reasons.Contains(reason) || (reason == "other" && note.Length < 3) || note.Length > 300))
            {
                return TypedResults.Problem(statusCode: StatusCodes.Status400BadRequest, title: "Say why you are making this change.",
                    detail: "Pick a reason (and write a note for \"other\").", extensions: new Dictionary<string, object?> { ["code"] = "admin.reason_required" });
            }

            var pattern = (http.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText ?? http.Request.Path.Value ?? "";
            var route = http.Request.RouteValues;
            Guid? shopId = pattern.Contains("/shops/{id", StringComparison.Ordinal) && Guid.TryParse(route["id"]?.ToString(), out var viewedId) ? viewedId : null;
            // A payment claim or payment names itself, not the shop: look the shop up, so its owner sees it too.
            if (shopId is null && Guid.TryParse(route["id"]?.ToString(), out var thing))
            {
                var lookup = http.RequestServices.GetRequiredService<AppDbContext>();
                if (pattern.Contains("/claims/{id", StringComparison.Ordinal))
                {
                    shopId = await lookup.PaymentClaims.AsNoTracking().Where(c => c.Id == thing).Select(c => (Guid?)c.ShopId).SingleOrDefaultAsync(http.RequestAborted);
                }
                else if (pattern.Contains("/payments/{id", StringComparison.Ordinal))
                {
                    shopId = await lookup.SubscriptionPayments.AsNoTracking().Where(p => p.Id == thing).Select(p => (Guid?)p.ShopId).SingleOrDefaultAsync(http.RequestAborted);
                }
                else if (pattern.Contains("/suggestions/{id:guid", StringComparison.Ordinal))
                {
                    shopId = await lookup.AgentProposals.AsNoTracking().Where(p => p.Id == thing).Select(p => (Guid?)p.ShopId).SingleOrDefaultAsync(http.RequestAborted);
                }
                else if (pattern.Contains("/registrations/{id", StringComparison.Ordinal))
                {
                    shopId = await lookup.ShopRegistrations.AsNoTracking().Where(r => r.Id == thing).Select(r => r.ShopId).SingleOrDefaultAsync(http.RequestAborted);
                }
                else if (pattern.Contains("/users/{id", StringComparison.Ordinal))
                {
                    // A person: the shop they own (the first one), so its owner sees changes to its people.
                    shopId = await lookup.Memberships.AsNoTracking().Where(m => m.UserId == thing && m.Role == ShopRole.Owner).OrderBy(m => m.CreatedAt).Select(m => (Guid?)m.ShopId).FirstOrDefaultAsync(http.RequestAborted);
                }
            }
            var detail = new Dictionary<string, object?>();
            foreach (var (key, value) in route)
            {
                // A shop's own id is in ShopId; any other id (a claim, a payment, a person) stays in the detail.
                if (key != "id" || !pattern.Contains("/shops/{id", StringComparison.Ordinal))
                {
                    detail[key] = value;
                }
            }

            // What was sent: every request record and plain value (a reason, a price, an on/off flag), merged into one
            // "body", never the services the handler also takes.
            if (Sent(http, context.Arguments) is { Count: > 0 } body)
            {
                detail["body"] = body;
            }

            // The support case this change was made for (CASE-000123): kept in the hashed detail, so it can't be changed later.
            if (System.Text.RegularExpressions.Regex.Match(http.Request.Headers[Cases.Header].ToString(), "^CASE-[0-9]{1,9}$") is { Success: true } caseRef)
            {
                detail["case"] = caseRef.Value;
            }

            // Written before the action runs (in a scope of its own), so nothing is done without a record: if this
            // write fails, the action doesn't happen. A failure afterwards adds a "failed" row pointing back at it.
            var action = $"{http.Request.Method} {pattern.Replace("/api/v1/platform", "", StringComparison.Ordinal)}";

            // A risky change waits for a second admin, or 24 hours, before it runs (B8).
            if (PendingActions.Risky.Contains(action.TrimEnd('/'))
                && await PendingActions.GateAsync(http, adminId, action.TrimEnd('/'), RawBody(context.Arguments), shopId,
                    Reasons.Contains(reason) ? reason : null, note.Length == 0 ? null : note[..Math.Min(note.Length, 300)]) is { } gate)
            {
                return gate;
            }
            var started = new PlatformActivity
            {
                AdminUserId = adminId,
                Action = action,
                ShopId = shopId,
                Detail = Redact(JsonSerializer.SerializeToNode(detail, JsonOptions))?.ToJsonString() ?? "{}",
                Reason = Reasons.Contains(reason) ? reason : null,
                ReasonNote = note.Length == 0 ? null : note[..Math.Min(note.Length, 300)],
            };
            var scopes = http.RequestServices.GetRequiredService<IServiceScopeFactory>();
            await WriteAsync(scopes, started, http.RequestAborted);

            object? result;
            try
            {
                result = await next(context);
            }
            catch (Exception ex)
            {
                await TryWriteFailedAsync(scopes, Failed(started, ex.GetType().Name), http);
                throw;
            }

            var status = StatusOf(result, http);
            if (status >= 300)
            {
                await TryWriteFailedAsync(scopes, Failed(started, status.ToString(System.Globalization.CultureInfo.InvariantCulture)), http);
            }
            else if (shopId is { } changed && BigChange(started.Action) is { } kind)
            {
                // The in-app notice comes from this log row; a big change also goes to the owner's verified email.
                await ShopNotices.EmailOwnerAsync(scopes, changed, kind, started.Reason, started.ReasonNote, started.Seq, started.Hash);
            }
            return result;
        });
        return group;
    }

    /// <summary>Changes big enough to email the owner about (report step 5); null: the in-app notice is enough.</summary>
    internal static string? BigChange(string action) => action switch
    {
        _ when action.EndsWith("/unblock", StringComparison.Ordinal) => "unblock",
        _ when action.EndsWith("/block", StringComparison.Ordinal) => "block",
        _ when action.EndsWith("/trades", StringComparison.Ordinal) => "trades",
        _ when action.EndsWith("/refund", StringComparison.Ordinal) => "refund",
        _ when action.Contains("/claims/", StringComparison.Ordinal) => action.EndsWith("/reject", StringComparison.Ordinal) ? "claimRejected" : "claimConfirmed",
        _ when System.Text.RegularExpressions.Regex.IsMatch(action, @"/shops/\{id[^}]*\}/(plan|payments|complimentary|hold|release)$") => "plan",
        _ => null,
    };

    /// <summary>
    /// What the request really ended with. A request whose body or query couldn't be read never reaches its handler: the
    /// result is then not a status result, but the response already says 400 — that is a failure, not a success.
    /// </summary>
    internal static int StatusOf(object? result, HttpContext http) =>
        result is IStatusCodeHttpResult { StatusCode: { } code } ? code
        : http.Response.StatusCode >= 400 ? http.Response.StatusCode
        : result is null ? StatusCodes.Status500InternalServerError
        : StatusCodes.Status200OK;

    /// <summary>The "failed" row; if even that can't be written, say so loudly in the server log (the "started" row stays).</summary>
    private static async Task TryWriteFailedAsync(IServiceScopeFactory scopes, PlatformActivity row, HttpContext http)
    {
        try { await WriteAsync(scopes, row, CancellationToken.None); }
        catch (Exception ex) { http.RequestServices.GetRequiredService<ILogger<PlatformActivity>>().LogError(ex, "Could not write the failed row for admin log entry {Seq}", row.Detail); }
    }

    /// <summary>A security event outside the admin routes (admin code set up, locked, reset): into the same chained log.</summary>
    public static Task RecordSecurityAsync(IServiceScopeFactory scopes, Guid adminId, string action, object detail, CancellationToken ct, Guid? shopId = null, string outcome = "security") =>
        WriteAsync(scopes, new PlatformActivity { AdminUserId = adminId, Action = action, ShopId = shopId, Detail = JsonSerializer.Serialize(detail, JsonOptions), Outcome = outcome }, ct);

    /// <summary>The request record as sent (not hidden), to send again when a waiting request runs; null when there is none.</summary>
    private static string? RawBody(IList<object?> arguments) =>
        arguments.FirstOrDefault(a => a is not null && a.GetType().GetProperty("EqualityContract", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance) is not null) is { } record
            ? JsonSerializer.Serialize(record, record.GetType(), JsonOptions) : null;

    private static async Task WriteAsync(IServiceScopeFactory scopes, PlatformActivity row, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.PlatformActivities.Add(row);
        await db.SaveChangesAsync(ct);
        // Someone hears about it at once when it needs a look (night changes, number bursts, admin changes).
        await AdminAlerts.CheckAsync(scope.ServiceProvider, row);
    }

    private static PlatformActivity Failed(PlatformActivity started, string why) => new()
    {
        AdminUserId = started.AdminUserId,
        Action = started.Action,
        ShopId = started.ShopId,
        Detail = JsonSerializer.Serialize(new { failedSeq = started.Seq, why }),
        Outcome = "failed",
    };

    private static readonly HashSet<string> Secret = new(StringComparer.OrdinalIgnoreCase) { "aadhaar", "password", "pin", "tempPassword", "code" };

    /// <summary>Kept hidden in the log like on the screens: a log nobody can clean mustn't hold readable numbers or addresses.</summary>
    private static readonly HashSet<string> Personal = new(StringComparer.OrdinalIgnoreCase) { "phone", "altPhone", "ownerPhone", "upiId", "upi", "payToUpi", "email", "address" };

    /// <summary>The handler's request records and plain values, by parameter name; services, ids already in the route and the cancel token left out.</summary>
    private static System.Text.Json.Nodes.JsonObject Sent(HttpContext http, IList<object?> arguments)
    {
        var merged = new System.Text.Json.Nodes.JsonObject();
        var parameters = http.GetEndpoint()?.Metadata.GetMetadata<System.Reflection.MethodInfo>()?.GetParameters();
        for (var i = 0; i < arguments.Count; i++)
        {
            var value = arguments[i];
            if (value is null || value is CancellationToken || value is Guid)
            {
                continue;
            }

            var type = value.GetType();
            var plain = type.IsPrimitive || type.IsEnum || value is string or decimal or DateOnly or DateTimeOffset;
            // Records (the request bodies) have a compiler-made EqualityContract; services don't.
            var record = type.GetProperty("EqualityContract", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance) is not null;
            if (plain && parameters is { } p && i < p.Length)
            {
                merged[p[i].Name!] = JsonSerializer.SerializeToNode(value, JsonOptions);
            }
            else if (record && JsonSerializer.SerializeToNode(value is ILoggedShort shorter ? shorter.ForLog : value, JsonOptions) is System.Text.Json.Nodes.JsonObject fields)
            {
                foreach (var (key, field) in fields.ToList())
                {
                    fields.Remove(key);
                    merged[key] = field;
                }
            }
        }
        return merged;
    }

    private static System.Text.Json.Nodes.JsonNode? Redact(System.Text.Json.Nodes.JsonNode? node)
    {
        if (node is System.Text.Json.Nodes.JsonObject obj)
        {
            foreach (var key in obj.Select(p => p.Key).ToList())
            {
                if (Secret.Contains(key))
                {
                    obj.Remove(key);
                }
                else if (obj[key] is System.Text.Json.Nodes.JsonValue v && v.TryGetValue<string>(out var text))
                {
                    obj[key] = Shrink(key, text);
                }
                else
                {
                    Redact(obj[key]);
                }
            }
        }

        return node;
    }

    /// <summary>A picture becomes its size and fingerprint, a long text is cut, and personal fields are hidden.</summary>
    private static string Shrink(string key, string text)
    {
        if (text.StartsWith("data:", StringComparison.Ordinal) || text.Length > 2000)
        {
            var hash = Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(text)))[..16];
            return text.StartsWith("data:", StringComparison.Ordinal) ? $"[picture {text.Length / 1024} KB sha256:{hash}]" : $"{text[..500]}… [{text.Length} chars sha256:{hash}]";
        }

        if (!Personal.Contains(key) || text.Length == 0)
        {
            return text;
        }

        return key.Contains("phone", StringComparison.OrdinalIgnoreCase) ? Masking.Phone(text)!
            : key.Equals("email", StringComparison.OrdinalIgnoreCase) ? Masking.Email(text)!
            : key.Contains("upi", StringComparison.OrdinalIgnoreCase) ? (text.IndexOf('@') is > 0 and var at ? text[0] + Masking.Dot + text[at..] : Masking.Dot)
            : "[address]";
    }

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower) },
    };

    /// <summary>
    /// Super admins: actions newest first, 100 at a time (<paramref name="before"/>: the last row number already shown),
    /// optionally one shop's, one admin's, or between two dates (India time).
    /// </summary>
    public static async Task<IReadOnlyList<PlatformActivityDto>> ListAsync(Guid? shopId, Guid? adminId, long? before, DateOnly? from, DateOnly? to, AppDbContext db, CancellationToken ct)
    {
        var query = db.PlatformActivities.AsNoTracking();
        if (shopId is { } s) query = query.Where(a => a.ShopId == s);
        if (adminId is { } u) query = query.Where(a => a.AdminUserId == u);
        if (before is { } n) query = query.Where(a => a.Seq < n);
        var india = TimeSpan.FromHours(5.5);
        if (from is { } f) { var start = new DateTimeOffset(f.ToDateTime(TimeOnly.MinValue), india).ToUniversalTime(); query = query.Where(a => a.CreatedAt >= start); }
        if (to is { } t) { var end = new DateTimeOffset(t.AddDays(1).ToDateTime(TimeOnly.MinValue), india).ToUniversalTime(); query = query.Where(a => a.CreatedAt < end); }
        var rows = await (from a in query.OrderByDescending(a => a.Seq).Take(100)
                          // Deploys and the nightly fingerprint have no person: shown as "System".
                          join user in db.Users.AsNoTracking() on a.AdminUserId equals user.Id into users
                          from user in users.DefaultIfEmpty()
                          join shop in db.Shops.AsNoTracking() on a.ShopId equals (Guid?)shop.Id into shops
                          from shop in shops.DefaultIfEmpty()
                          select new { a.Id, a.CreatedAt, FullName = user != null ? user.FullName : a.AdminUserId == AdminAi.Actor ? "Claude (AI)" : "System", a.Action, a.ShopId, ShopName = shop == null ? null : shop.Name, a.Detail, a.Reason, a.ReasonNote, a.Seq, a.Outcome })
            .ToListAsync(ct);
        return rows.Select(r => new PlatformActivityDto(r.Id, r.CreatedAt, r.FullName, r.Action, r.ShopId, r.ShopName, JsonDocument.Parse(r.Detail).RootElement.Clone(), r.Reason, r.ReasonNote, r.Seq, r.Outcome)).ToList();
    }

    /// <summary>
    /// The shop owner's own view (report step 4): every time a platform admin opened or changed this shop, newest
    /// first, 100 at a time: when, which admin, what, and why. Admins' own words in notes are shown too.
    /// </summary>
    public static IEndpointRouteBuilder MapShopAdminAccess(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/shop/admin-access", async (long? before, ITenantContext tenant, AppDbContext db, CancellationToken ct) =>
        {
            var shopId = tenant.ShopId;
            var query = db.PlatformActivities.AsNoTracking().Where(a => a.ShopId == shopId);
            if (before is { } n) query = query.Where(a => a.Seq < n);
            var rows = await (from a in query.OrderByDescending(a => a.Seq).Take(100)
                              join user in db.Users.AsNoTracking() on a.AdminUserId equals user.Id
                              select new ShopAdminAccessDto(a.Seq, a.CreatedAt, user.FullName, a.Action, a.Reason, a.ReasonNote, a.Outcome))
                .ToListAsync(ct);
            return TypedResults.Ok(rows.Select(r => r with { ReasonNote = ShopNotices.PrivateNote(r.Reason, r.ReasonNote) }).ToList());
        }).WithTags("Shop").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    /// <summary>Works out every row's fingerprint again, in the database, and finds the first that doesn't fit.</summary>
    public static async Task<PlatformLogCheck> CheckAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var rows = await db.PlatformActivities.LongCountAsync(ct);
        var broken = await db.Database.SqlQueryRaw<long>("""
            SELECT seq AS "Value" FROM (
              SELECT seq, hash, prev_hash, lag(hash) OVER w AS before, lag(seq) OVER w AS before_seq,
                platform_activity_hash(seq, prev_hash, admin_user_id, action, shop_id, detail, reason, reason_note, outcome, created_at) AS again
              FROM platform_activities WINDOW w AS (ORDER BY seq)) x
            WHERE hash IS DISTINCT FROM again OR prev_hash IS DISTINCT FROM before OR seq <> coalesce(before_seq, 0) + 1
            ORDER BY seq LIMIT 1
            """).ToListAsync(ct);
        return new PlatformLogCheck(rows, broken.Count == 0 ? null : broken[0], clock.GetUtcNow());
    }
}
