using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;

namespace GroceryKhata.Api.Identity;

/// <summary>
/// Sign-up (opens a shop) and sign-in by phone and password → a shop token straight away when the user
/// has one shop, otherwise a user token + memberships → select-shop. Refresh rotates the refresh token;
/// sign-out revokes it.
/// </summary>
public static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuth(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/auth").WithTags("Sign-in");

        group.MapPost("/sign-up", SignUpAsync).AllowAnonymous().RequireRateLimiting(AuthSetup.AuthRateLimit);
        group.MapPost("/register", RegisterAsync).AllowAnonymous().RequireRateLimiting(AuthSetup.AuthRateLimit);
        group.MapPost("/sign-in", SignInAsync).AllowAnonymous().RequireRateLimiting(AuthSetup.AuthRateLimit);
        group.MapPost("/refresh", RefreshAsync).AllowAnonymous().RequireRateLimiting(AuthSetup.AuthRateLimit);
        group.MapPost("/sign-out", SignOutAsync).AllowAnonymous().RequireRateLimiting(AuthSetup.AuthRateLimit); // the access token may have expired
        group.MapPost("/select-shop", SelectShopAsync).RequireAuthorization();
        // Platform admins only (behind the admin code): a shop of their own on their own number. Shopkeepers ask the platform team.
        app.MapPost("/api/v1/platform/own-shop", AddShopAsync).WithTags("Sign-in").RequireAuthorization(AppPolicies.PlatformAdmin).RequireRateLimiting(AuthSetup.AuthRateLimit);
        group.MapGet("/me", GetMeAsync).RequireAuthorization(AppPolicies.AnySession);

        return app;
    }

    /// <summary>The one membership a PIN sign-in may see; null for a real sign-in.</summary>
    private static Guid? PinMembership(ClaimsPrincipal user) =>
        user.HasClaim(c => c.Type == AppClaims.PinOnly) && Guid.TryParse(user.FindFirst(AppClaims.MembershipId)?.Value, out var id) ? id : null;

    private static async Task<IResult> SignUpAsync(
        SignUpRequest request, AuthService auth, Persistence.AppDbContext db, IServiceProvider services, Microsoft.Extensions.Options.IOptions<EmailOptions> email,
        TimeProvider clock, ILogger<EmailCode> logger, CancellationToken cancellationToken)
    {
        if (request.Validate() is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var result = await auth.SignUpAsync(request, cancellationToken);
        if (result.Value is not null && !string.IsNullOrWhiteSpace(request.Email)
            && await db.Users.SingleOrDefaultAsync(u => u.Phone == Common.PhoneNumber.Normalize(request.Phone)!, cancellationToken) is { } user)
        {
            await EmailCodes.SendConfirmQuietlyAsync(db, services, email.Value, clock, logger, user, cancellationToken);
        }

        return ToResult(result);
    }

    private static async Task<IResult> RegisterAsync(RegisterRequest request, AuthService auth, CancellationToken cancellationToken)
    {
        if (request.Validate() is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        return ToResult(await auth.RegisterAsync(request, cancellationToken));
    }

    private static async Task<IResult> SignInAsync(SignInRequest request, AuthService auth, CancellationToken cancellationToken) =>
        ToResult(await auth.SignInAsync(request, cancellationToken));

    private static async Task<IResult> RefreshAsync(RefreshRequest request, AuthService auth, CancellationToken cancellationToken) =>
        ToResult(await auth.RefreshAsync(request, cancellationToken));

    private static async Task<NoContent> SignOutAsync(RefreshRequest request, AuthService auth, CancellationToken cancellationToken)
    {
        await auth.SignOutAsync(request, cancellationToken);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> SelectShopAsync(
        SelectShopRequest request, ClaimsPrincipal user, AuthService auth, CancellationToken cancellationToken)
    {
        if (user.UserId() is not { } userId)
        {
            return TypedResults.Unauthorized();
        }

        return ToResult(await auth.SelectShopAsync(userId, request, cancellationToken));
    }

    private static async Task<IResult> AddShopAsync(AddShopRequest request, ClaimsPrincipal user, AuthService auth, CancellationToken cancellationToken)
    {
        if (user.UserId() is not { } userId)
        {
            return TypedResults.Unauthorized();
        }

        if (request.Validate() is { Count: > 0 } errors)
        {
            return TypedResults.ValidationProblem(errors);
        }

        return ToResult(await auth.AddShopAsync(userId, request, cancellationToken));
    }

    private static async Task<Results<Ok<MeResponse>, UnauthorizedHttpResult>> GetMeAsync(
        ClaimsPrincipal user, AuthService auth, CancellationToken cancellationToken)
    {
        if (user.UserId() is not { } userId || await auth.GetMeAsync(userId, cancellationToken, PinMembership(user)) is not { } me)
        {
            return TypedResults.Unauthorized();
        }

        return TypedResults.Ok(me);
    }

    private static IResult ToResult<T>(AuthResult<T> result)
        where T : class =>
        result switch
        {
            { Value: { } value } => TypedResults.Ok(value),
            { Error: AuthError.LockedOut } => TypedResults.Problem(
                statusCode: StatusCodes.Status429TooManyRequests,
                title: "Account locked for a while.",
                detail: "Too many wrong passwords or PINs. Sign in with a code by SMS instead, or try again later."),
            { Error: AuthError.AccountExists } => TypedResults.Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "This number already has an account.",
                detail: "Type that account's password to add the shop to it, or sign in. Forgot the password? Reset it with a code by SMS.",
                extensions: new Dictionary<string, object?> { ["code"] = "account-exists" }),
            { Error: AuthError.MembershipNotFound } => TypedResults.Problem(
                statusCode: StatusCodes.Status404NotFound,
                title: "Shop not found for this account."),
            _ => TypedResults.Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                title: "Sign-in failed.",
                detail: "The details are wrong or have expired. Please try again."),
        };
}
