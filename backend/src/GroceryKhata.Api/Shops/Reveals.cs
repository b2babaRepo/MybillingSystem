using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>
/// Seeing a person's whole number: the "Show" button, or searching by 4+ digits of a number (which finds the person just
/// the same). Both need the <see cref="Permissions.PeopleReveal"/> permission and share one limit per admin per hour.
/// </summary>
public static class Reveals
{
    public const int PerHour = 20;
    public const string RevealAction = "POST /users/{id:guid}/reveal";
    public const string SearchAction = "SEARCH by phone";

    /// <summary>A refusal, or null when this admin may look. <paramref name="alreadyLogged"/>: this look's own log row is written.</summary>
    public static async Task<IResult?> RefusedAsync(HttpContext http, Guid adminId, bool alreadyLogged = false)
    {
        var db = http.RequestServices.GetRequiredService<AppDbContext>();
        if (await Permissions.ForUserAsync(db, adminId, http.RequestAborted) is not { } permissions || !permissions.Contains(Permissions.PeopleReveal))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Your role can't see people's numbers.",
                detail: "Ask a super admin for the \"see numbers\" permission.", extensions: new Dictionary<string, object?> { ["code"] = "admin.reveal_not_allowed" });
        }

        var hourAgo = http.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow().AddHours(-1);
        var recent = await db.PlatformActivities.CountAsync(a => a.AdminUserId == adminId && (a.Action == RevealAction || a.Action == SearchAction)
            && a.Outcome == null && a.CreatedAt > hourAgo, http.RequestAborted);
        return recent > (alreadyLogged ? PerHour : PerHour - 1)
            ? TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "Too many numbers shown this hour.",
                detail: $"Each admin can see {PerHour} numbers an hour (searches by number count too). Try again later.", extensions: new Dictionary<string, object?> { ["code"] = "admin.reveal_limit" })
            : null;
    }
}
