using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// Email to a customer or supplier at the address on their card: a bill, a receipt, a payment reminder or a purchase
/// confirmation. The app writes the words (with the bill link and UPI pay page) as it does for WhatsApp; the shop's
/// name is the subject's start, so the customer knows who it is from.
/// </summary>
public sealed record PartyEmailRequest(string? Party, Guid PartyId, string? Subject, string? Body);

public static class PartyEmail
{
    public static IEndpointRouteBuilder MapPartyEmail(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/messages/email", SendAsync).WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        return app;
    }

    private static async Task<IResult> SendAsync(PartyEmailRequest request, AppDbContext db, IEmailSender email, ILogger<PartyEmailRequest> logger, CancellationToken ct)
    {
        var subject = request.Subject?.Trim() ?? "";
        var body = request.Body?.Trim() ?? "";
        if (subject.Length is 0 or > 150 || body.Length is 0 or > 4000)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Body"] = ["Write a subject (up to 150 letters) and a message (up to 4,000)."] });
        }

        var to = request.Party switch
        {
            "customer" => await db.Customers.AsNoTracking().Where(c => c.Id == request.PartyId).Select(c => c.Email).SingleOrDefaultAsync(ct),
            "supplier" => await db.Suppliers.AsNoTracking().Where(s => s.Id == request.PartyId).Select(s => s.Email).SingleOrDefaultAsync(ct),
            _ => null,
        };
        if (string.IsNullOrWhiteSpace(to))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Email"] = ["Add an email address to this party's details first."] });
        }

        try
        {
            await email.SendAsync(to, subject, body, ct);
        }
        catch (Exception e) when (e is not OperationCanceledException)
        {
            logger.LogWarning(e, "Party email to {Party} {Id} failed", request.Party, request.PartyId);
            return TypedResults.Problem(statusCode: StatusCodes.Status502BadGateway, title: "The email could not be sent. Try again in a while.");
        }

        return TypedResults.NoContent();
    }
}
