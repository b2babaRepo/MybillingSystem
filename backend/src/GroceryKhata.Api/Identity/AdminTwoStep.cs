using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GroceryKhata.Api.Identity;

/// <summary><see cref="Enrolled"/>: the authenticator is set up. <see cref="VerifiedUntil"/>: admin powers work on this sign-in until then (null: type the code).</summary>
public sealed record AdminTwoStepStatus(bool Required, bool Enrolled, DateTimeOffset? VerifiedUntil);

/// <summary>The key to add to the authenticator app (as a QR code, or typed in), shown once while setting up.</summary>
public sealed record AdminTwoStepSetup(string Secret, string OtpAuthUri);

public sealed record AdminCodeRequest(string? Code);

/// <summary>Shown once, when the authenticator is first set up: keep them safe; each opens admin once if the phone is lost.</summary>
public sealed record AdminRecoveryCodes(IReadOnlyList<string> RecoveryCodes);

/// <summary>
/// Two-step sign-in for platform admins (report: Accountable platform admin controls, step 1). Besides their password
/// or SMS code, an admin types a 6-digit code from an authenticator app (Google or Microsoft Authenticator) on each
/// sign-in. It counts for that sign-in only (that device), for <see cref="AuthOptions.AdminVerifiedHours"/> at most and
/// until <see cref="AuthOptions.AdminIdleMinutes"/> pass with no admin request. So a stolen password, or another
/// device's sign-in, gives no admin power. A super admin can reset an admin's authenticator (a lost phone).
/// </summary>
public static class AdminTwoStep
{
    private const string Purpose = "Admin.Totp";
    private const int StepSeconds = 30;

    public static IEndpointRouteBuilder MapAdminTwoStep(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/two-step").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdminBeforeCode);
        group.MapGet("", StatusAsync);
        group.MapPost("/setup", SetupAsync);
        group.MapPost("/verify", VerifyAsync);
        app.MapGroup("/api/v1/platform/admins").WithTags("Platform").RecordsActivity()
            .MapPost("/{userId:guid}/reset-two-step", ResetAsync).RequireAuthorization(AppPolicies.PlatformSuper);
        return app;
    }

    /// <summary>The sign-in behind this request typed a code recently enough; also notes this request as activity.</summary>
    public static async Task<bool> SessionVerifiedAsync(AppDbContext db, ClaimsPrincipal user, AuthOptions options, TimeProvider clock)
    {
        if (!Guid.TryParse(user.FindFirst(AppClaims.Session)?.Value, out var sid) || user.UserId() is not { } userId)
        {
            return false;
        }

        var now = clock.GetUtcNow();
        // A signed-out or expired sign-in has no admin powers, even while its short access token lasts. A refresh hands the
        // sign-in on to a new token (the old one points at it): follow that to the newest and judge that one.
        var session = await db.RefreshTokens.SingleOrDefaultAsync(t => t.Id == sid && t.UserId == userId);
        for (var hops = 0; session is { RevokedAt: not null, ReplacedById: { } next } && hops < 20; hops++)
        {
            session = await db.RefreshTokens.SingleOrDefaultAsync(t => t.Id == next && t.UserId == userId);
        }

        if (session is null || session.RevokedAt is not null || session.ExpiresAt <= now || !Fresh(session, now, options))
        {
            return false;
        }

        // Keep the idle clock running without a write on every click.
        if (session.AdminSeenAt is not { } seen || seen < now.AddMinutes(-1))
        {
            var current = session.Id;
            await db.RefreshTokens.Where(t => t.Id == current).ExecuteUpdateAsync(x => x.SetProperty(t => t.AdminSeenAt, now));
        }
        return true;
    }

    private static bool Fresh(RefreshToken session, DateTimeOffset now, AuthOptions options) =>
        session.AdminVerifiedAt is { } verified && verified > now.AddHours(-options.AdminVerifiedHours)
        && (session.AdminSeenAt ?? verified) > now.AddMinutes(-options.AdminIdleMinutes);

    private static async Task<IResult> StatusAsync(ClaimsPrincipal principal, AppDbContext db, IOptions<AuthOptions> options, TimeProvider clock, CancellationToken ct)
    {
        var userId = principal.UserId()!.Value;
        var enrolled = await db.Users.AsNoTracking().Where(u => u.Id == userId).Select(u => u.TotpEnabledAt != null).SingleAsync(ct);
        DateTimeOffset? until = null;
        if (Guid.TryParse(principal.FindFirst(AppClaims.Session)?.Value, out var sid)
            && await db.RefreshTokens.AsNoTracking().SingleOrDefaultAsync(t => t.Id == sid && t.UserId == userId, ct) is { } session
            && Fresh(session, clock.GetUtcNow(), options.Value))
        {
            var byAge = session.AdminVerifiedAt!.Value.AddHours(options.Value.AdminVerifiedHours);
            var byIdle = (session.AdminSeenAt ?? session.AdminVerifiedAt.Value).AddMinutes(options.Value.AdminIdleMinutes);
            until = byAge < byIdle ? byAge : byIdle;
        }

        return TypedResults.Ok(new AdminTwoStepStatus(options.Value.AdminTwoStep, enrolled, options.Value.AdminTwoStep ? until : DateTimeOffset.MaxValue));
    }

    /// <summary>A new key for the authenticator. Only before it is set up: once set up, only a super admin can reset it.</summary>
    private static async Task<IResult> SetupAsync(ClaimsPrincipal principal, AppDbContext db, IDataProtectionProvider protection, CancellationToken ct)
    {
        var user = await db.Users.SingleAsync(u => u.Id == principal.UserId()!.Value, ct);
        if (user.TotpEnabledAt is not null)
        {
            return TypedResults.Conflict(new { title = "The authenticator is already set up. Ask a super admin to reset it if the phone is lost." });
        }

        var secret = RandomNumberGenerator.GetBytes(20);
        user.TotpSecret = protection.CreateProtector(Purpose).Protect(Convert.ToBase64String(secret));
        user.TotpLastStep = null;
        await db.SaveChangesAsync(ct);

        var key = Base32(secret);
        var label = Uri.EscapeDataString($"Apna Kaarobar Admin:{user.Phone}");
        return TypedResults.Ok(new AdminTwoStepSetup(key, $"otpauth://totp/{label}?secret={key}&issuer=Apna%20Kaarobar%20Admin&digits=6&period={StepSeconds}"));
    }

    /// <summary>Checks a code: the first right one finishes the set-up; every right one turns admin powers on for this sign-in.</summary>
    public const int MaxWrongCodes = 5;
    public const int LockMinutes = 15;

    private static async Task<IResult> VerifyAsync(AdminCodeRequest request, ClaimsPrincipal principal, AppDbContext db, IDataProtectionProvider protection,
        TimeProvider clock, ILogger<AdminCodeRequest> logger, IServiceScopeFactory scopes, IServiceProvider services, CancellationToken ct)
    {
        var userId = principal.UserId()!.Value;
        var user = await db.Users.SingleAsync(u => u.Id == userId, ct);
        if (!Guid.TryParse(principal.FindFirst(AppClaims.Session)?.Value, out var sid)
            || await db.RefreshTokens.SingleOrDefaultAsync(t => t.Id == sid && t.UserId == userId && t.RevokedAt == null, ct) is not { } session)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Sign in again, then type the code.");
        }

        if (user.TotpSecret is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Code"] = ["Set up the authenticator first."] });
        }

        var now = clock.GetUtcNow();
        if (user.TotpLockedUntil is { } locked && locked > now)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Too many wrong codes. Try again after 15 minutes.",
                extensions: new Dictionary<string, object?> { ["code"] = "admin.code_locked", ["until"] = locked });
        }

        // A recovery code (letters, for a lost phone): works once, only after set-up, and is logged and emailed.
        var typed = (request.Code ?? "").Trim().ToUpperInvariant();
        if (user.TotpEnabledAt is not null && typed.Length > 6 && typed.Any(char.IsLetter))
        {
            var hash = RecoveryHash(typed);
            if (user.TotpRecoveryHashes.Contains(hash))
            {
                user.TotpRecoveryHashes = user.TotpRecoveryHashes.Where(h => h != hash).ToArray();
                user.TotpFailedCount = 0;
                session.AdminVerifiedAt = now;
                session.AdminSeenAt = now;
                await db.SaveChangesAsync(ct);
                await PlatformActivityLog.RecordSecurityAsync(scopes, userId, "TWO-STEP recovery code used", new { left = user.TotpRecoveryHashes.Length }, ct);
                await TellAdminAsync(services.GetService<IEmailSender>(), user, "A recovery code was just used to open your admin account. If this wasn't you, ask a super admin to reset your admin code at once.", logger, ct);
                return TypedResults.NoContent();
            }
        }

        var secret = Convert.FromBase64String(protection.CreateProtector(Purpose).Unprotect(user.TotpSecret));
        var step = Matches(secret, request.Code, now);
        if (step is null || step <= user.TotpLastStep)
        {
            logger.LogWarning("Wrong admin code for user {UserId}", userId);
            // Guessing a 6-digit code needs many tries: 5 wrong in a row lock it for 15 minutes, in the chained log.
            if (++user.TotpFailedCount >= MaxWrongCodes)
            {
                (user.TotpFailedCount, user.TotpLockedUntil) = (0, now.AddMinutes(LockMinutes));
                await db.SaveChangesAsync(ct);
                await PlatformActivityLog.RecordSecurityAsync(scopes, userId, "TWO-STEP locked", new { wrongCodes = MaxWrongCodes }, ct);
                return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Too many wrong codes. Try again after 15 minutes.",
                    extensions: new Dictionary<string, object?> { ["code"] = "admin.code_locked" });
            }
            await db.SaveChangesAsync(ct);
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Code"] = ["That code is wrong or already used. Type the newest code from the app."] },
                extensions: new Dictionary<string, object?> { ["code"] = "admin.code_wrong" });
        }

        user.TotpLastStep = step;
        user.TotpFailedCount = 0;
        var enrolling = user.TotpEnabledAt is null;
        user.TotpEnabledAt ??= now;
        // First set-up: 8 one-time recovery codes, shown once (only their hashes are kept).
        var recovery = enrolling ? Enumerable.Range(0, 8).Select(_ => NewRecoveryCode()).ToList() : null;
        if (recovery is not null)
        {
            user.TotpRecoveryHashes = recovery.Select(RecoveryHash).ToArray();
        }
        session.AdminVerifiedAt = now;
        session.AdminSeenAt = now;
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Admin {UserId} typed their code on sign-in {SessionId}", userId, sid);
        if (enrolling)
        {
            // Set-up is first-come (whoever holds the sign-in): record it, and tell the admin by email so a stranger's phone is noticed.
            await PlatformActivityLog.RecordSecurityAsync(scopes, userId, "TWO-STEP set up", new { session = sid }, ct);
            if (user.Email is { } to && user.EmailVerifiedAt is not null)
            {
                try { if (services.GetService<IEmailSender>() is { } email) await email.SendAsync(to, "Apna Kaarobar: admin code set up", $"Namaste {user.FullName},\n\nAn authenticator app was just set up for your admin account. If this wasn't you, ask a super admin to reset your admin code at once.\n\nApna Kaarobar", ct); }
                catch (Exception ex) { logger.LogWarning(ex, "Could not email admin {UserId} about the new authenticator", userId); }
            }
        }
        return recovery is null ? TypedResults.NoContent() : TypedResults.Ok(new AdminRecoveryCodes(recovery));
    }

    private static string NewRecoveryCode()
    {
        const string letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        var chars = Enumerable.Range(0, 8).Select(_ => letters[RandomNumberGenerator.GetInt32(letters.Length)]).ToArray();
        return $"{new string(chars, 0, 4)}-{new string(chars, 4, 4)}";
    }

    private static string RecoveryHash(string code) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(code.Trim().ToUpperInvariant())));

    private static async Task TellAdminAsync(IEmailSender? email, User user, string line, ILogger logger, CancellationToken ct)
    {
        if (email is null || user.Email is not { } to || user.EmailVerifiedAt is null)
        {
            return;
        }

        try { await email.SendAsync(to, "Apna Kaarobar: admin account", $"Namaste {user.FullName},\n\n{line}\n\nApna Kaarobar", ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Could not email admin {UserId}", user.Id); }
    }

    /// <summary>A lost phone: the admin sets up a new authenticator on their next sign-in. Their current sign-ins lose admin powers.</summary>
    private static async Task<IResult> ResetAsync(Guid userId, ClaimsPrincipal principal, AppDbContext db, ILogger<AdminCodeRequest> logger, CancellationToken ct)
    {
        var user = await db.Users.SingleOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null || !await db.PlatformAdmins.AnyAsync(a => a.UserId == userId, ct))
        {
            return TypedResults.NotFound();
        }

        (user.TotpSecret, user.TotpEnabledAt, user.TotpLastStep, user.TotpFailedCount, user.TotpLockedUntil, user.TotpRecoveryHashes) = (null, null, null, 0, null, []);
        await db.SaveChangesAsync(ct);
        await ForgetCodeAsync(db, userId, ct);
        logger.LogWarning("Admin {AdminId} reset the authenticator of admin {UserId}", principal.UserId(), userId);
        return TypedResults.NoContent();
    }

    /// <summary>Every sign-in of this person must type the code again (role changed or removed, authenticator reset).</summary>
    public static Task ForgetCodeAsync(AppDbContext db, Guid userId, CancellationToken ct) =>
        db.RefreshTokens.Where(t => t.UserId == userId && t.AdminVerifiedAt != null)
            .ExecuteUpdateAsync(x => x.SetProperty(t => t.AdminVerifiedAt, (DateTimeOffset?)null).SetProperty(t => t.AdminSeenAt, (DateTimeOffset?)null), ct);

    /// <summary>The time step the code is right for (this one, or one either side for a phone clock that is a little off); null: wrong.</summary>
    internal static long? Matches(byte[] secret, string? code, DateTimeOffset now)
    {
        var typed = new string((code ?? "").Where(char.IsDigit).ToArray());
        if (typed.Length != 6)
        {
            return null;
        }

        var current = now.ToUnixTimeSeconds() / StepSeconds;
        for (var step = current - 1; step <= current + 1; step++)
        {
            if (CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(Code(secret, step)), Encoding.ASCII.GetBytes(typed)))
            {
                return step;
            }
        }
        return null;
    }

    /// <summary>RFC 6238 (HMAC-SHA1, 6 digits), as every authenticator app does it.</summary>
    internal static string Code(byte[] secret, long step)
    {
        var counter = BitConverter.GetBytes(step);
        if (BitConverter.IsLittleEndian)
        {
            Array.Reverse(counter);
        }

        var hash = HMACSHA1.HashData(secret, counter);
        var offset = hash[^1] & 0x0f;
        var number = ((hash[offset] & 0x7f) << 24) | (hash[offset + 1] << 16) | (hash[offset + 2] << 8) | hash[offset + 3];
        return (number % 1_000_000).ToString("D6");
    }

    internal static string Base32(byte[] data)
    {
        const string alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        var output = new StringBuilder();
        int buffer = 0, bits = 0;
        foreach (var b in data)
        {
            buffer = (buffer << 8) | b;
            bits += 8;
            while (bits >= 5)
            {
                output.Append(alphabet[(buffer >> (bits - 5)) & 31]);
                bits -= 5;
            }
        }
        if (bits > 0)
        {
            output.Append(alphabet[(buffer << (5 - bits)) & 31]);
        }
        return output.ToString();
    }
}
