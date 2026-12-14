using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Channels;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GroceryKhata.Api.Planner;

public sealed record OfferConsentRequest(bool Given);

/// <summary>A customer as the offers page lists them: agreed to offers or not, and the number an offer would go to.</summary>
public sealed record OfferCustomerDto(Guid Id, string Name, string Phone, bool Agreed);

/// <summary>
/// Who an offer would reach. <see cref="Connected"/>: the shop's own WhatsApp number can send by itself; otherwise the
/// page gives one free tap-to-send link per customer. Cost is Meta's marketing rate, before GST.
/// </summary>
public sealed record OfferAudienceDto(bool Connected, int Agreed, decimal CostLow, decimal CostHigh, DateTimeOffset? LastSentAt, IReadOnlyList<OfferCustomerDto> Customers, int WithEmail = 0);

/// <summary>An offer to send: on WhatsApp (needs the shop's number connected), by email, or both. AppUrl: where the app is, for the unsubscribe link.</summary>
public sealed record OfferSendRequest(string? Text, bool WhatsApp = true, bool Email = false, string? AppUrl = null);

/// <summary>What the unsubscribe page shows: whose offers, and whether this customer still gets them.</summary>
public sealed record OfferStopDto(string Shop, string Name, bool Agreed);

/// <summary>One offer the shop sent out: the words and how many it went to on each channel. Also keeps it to one a day.</summary>
public sealed class OfferSend : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public required string Text { get; set; }

    public int WhatsAppCount { get; set; }

    public int EmailCount { get; set; }

    public DateTimeOffset At { get; set; }
}

/// <summary>
/// Offers and new-arrival news to customers. Separate from reminders: a customer has to agree to offers on their own,
/// the shop records it (with the words it asked with), and a STOP reply on WhatsApp ends it at once. Sending from the
/// shop's number uses the marketing template, charged by Meta per message, so a shop can send at most one offer a day.
/// </summary>
public static class Offers
{
    public const string Wording = "May we send you offers and news of new arrivals on WhatsApp? Reply STOP any time to stop.";

    public const int MaxText = 300;

    /// <summary>Meta's marketing price per message in India, low and high of what providers quote, before 18% GST.</summary>
    public const decimal CostLow = 0.86m, CostHigh = 1.09m;

    public static readonly TimeSpan Gap = TimeSpan.FromHours(20);

    public static IEndpointRouteBuilder MapOffers(this IEndpointRouteBuilder app)
    {
        app.MapPut("/api/v1/customers/{id:guid}/offer-consent", SetConsentAsync).WithTags("Offers").RequireAuthorization(AppPolicies.ShopMember);
        var group = app.MapGroup("/api/v1/offer-messages").WithTags("Offers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/audience", AudienceAsync);
        group.MapPost("/send", SendAsync);
        // The unsubscribe page from an offer email: no sign-in, the signed link is the key.
        var open = app.MapGroup("/api/v1/public/offers/{shopId:guid}/{customerId:guid}").WithTags("Offers").AllowAnonymous();
        open.MapGet("", StopPageAsync);
        open.MapPost("/stop", StopByLinkAsync);
        return app;
    }

    private static async Task<IResult> SetConsentAsync(Guid id, OfferConsentRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        if (request.Given && customer.Phone is null && customer.WhatsApp is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Phone"] = ["Add the customer's number first."] });
        }

        var now = clock.GetUtcNow();
        customer.OfferConsentAt = request.Given ? now : null;
        db.CustomerConsents.Add(new CustomerConsent
        {
            CustomerId = id, Given = request.Given, Phone = customer.WhatsApp ?? customer.Phone, Wording = Wording, Purpose = "offers",
            UserId = user.UserId()!.Value, RecordedAt = now,
        });
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> AudienceAsync(AppDbContext db, CancellationToken ct)
    {
        var customers = await db.Customers.AsNoTracking().Where(c => c.Phone != null || c.WhatsApp != null)
            .OrderByDescending(c => c.OfferConsentAt != null).ThenBy(c => c.Name)
            .Select(c => new OfferCustomerDto(c.Id, c.Name, c.WhatsApp ?? c.Phone!, c.OfferConsentAt != null)).Take(1000).ToListAsync(ct);
        var agreed = customers.Count(c => c.Agreed);
        var last = await db.OfferSends.AsNoTracking().MaxAsync(m => (DateTimeOffset?)m.At, ct);
        var withEmail = await db.Customers.AsNoTracking().CountAsync(c => c.OfferConsentAt != null && c.Email != null, ct);
        return TypedResults.Ok(new OfferAudienceDto(await db.ShopWhatsApps.AnyAsync(ct), agreed, agreed * CostLow, agreed * CostHigh, last, customers, withEmail));
    }

    /// <summary>Puts one offer per agreed customer on the sending queue; the worker sends them in the background.</summary>
    private static async Task<IResult> SendAsync(
        OfferSendRequest request, AppDbContext db, ITenantContext tenant, Channel<AutoWhatsAppJob> queue, IOptions<Billing.BillingOptions> billing, TimeProvider clock, CancellationToken ct)
    {
        var text = Clean(request.Text);
        if (text.Length is < 5 or > MaxText)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Text"] = [$"Write the offer in 5 to {MaxText} letters."] });
        }

        if (!request.WhatsApp && !request.Email)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Channel"] = ["Choose WhatsApp, email or both."] });
        }

        if (request.WhatsApp && !await db.ShopWhatsApps.AnyAsync(ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "Connect the shop's WhatsApp number to send by itself, or use the tap-to-send links.");
        }

        Uri? app = null;
        if (request.Email && !(Uri.TryCreate(request.AppUrl, UriKind.Absolute, out app) && app.Scheme is "https" or "http"))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["AppUrl"] = ["The app's address is needed for the unsubscribe link."] });
        }

        var now = clock.GetUtcNow();
        if (await db.OfferSends.AnyAsync(m => m.At > now - Gap, ct) || await db.ShopWhatsAppMessages.AnyAsync(m => m.Kind == "offer" && m.At > now - Gap, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "An offer already went out today. Send the next one tomorrow.");
        }

        var agreed = await db.Customers.AsNoTracking().Where(c => c.OfferConsentAt != null).Select(c => new { c.Id, HasPhone = c.Phone != null || c.WhatsApp != null, HasEmail = c.Email != null }).ToListAsync(ct);
        var send = new OfferSend { Text = text, At = now };
        foreach (var c in agreed)
        {
            if (request.WhatsApp && c.HasPhone)
            {
                await queue.Writer.WriteAsync(new AutoWhatsAppJob(tenant.ShopId, "offer", null, null, c.Id, text), ct);
                send.WhatsAppCount++;
            }

            if (request.Email && c.HasEmail)
            {
                var link = $"{app!.GetLeftPart(UriPartial.Path)}#/stop/{tenant.ShopId}/{c.Id}?t={StopToken(billing.Value.BillLinkKey, tenant.ShopId, c.Id)}";
                await queue.Writer.WriteAsync(new AutoWhatsAppJob(tenant.ShopId, "offer-email", null, null, c.Id, text, link), ct);
                send.EmailCount++;
            }
        }

        db.OfferSends.Add(send);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { queued = send.WhatsAppCount + send.EmailCount, whatsApp = send.WhatsAppCount, email = send.EmailCount });
    }

    /// <summary>Signs one customer's unsubscribe link, so nobody can stop offers for someone else by guessing ids.</summary>
    public static string StopToken(string key, Guid shopId, Guid customerId) =>
        Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(key), Encoding.UTF8.GetBytes($"offer-stop:{shopId}:{customerId}")))[..32].ToLowerInvariant();

    private static bool Signed(IOptions<Billing.BillingOptions> billing, Guid shopId, Guid customerId, string? t) =>
        t is { Length: 32 } && CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(t), Encoding.ASCII.GetBytes(StopToken(billing.Value.BillLinkKey, shopId, customerId)));

    private static async Task<IResult> StopPageAsync(Guid shopId, Guid customerId, string? t, IServiceScopeFactory scopes, IOptions<Billing.BillingOptions> billing, CancellationToken ct)
    {
        if (!Signed(billing, shopId, customerId, t))
        {
            return TypedResults.NotFound();
        }

        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(shopId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == shopId).Select(s => s.Name).SingleOrDefaultAsync(ct);
        var customer = await db.Customers.AsNoTracking().Where(c => c.Id == customerId).Select(c => new { c.Name, Agreed = c.OfferConsentAt != null }).SingleOrDefaultAsync(ct);
        return shop is null || customer is null
            ? TypedResults.NotFound()
            : TypedResults.Ok(new OfferStopDto(shop, customer.Name.Split(' ')[0], customer.Agreed));
    }

    private static async Task<IResult> StopByLinkAsync(Guid shopId, Guid customerId, string? t, IServiceScopeFactory scopes, IOptions<Billing.BillingOptions> billing, TimeProvider clock, CancellationToken ct)
    {
        if (!Signed(billing, shopId, customerId, t))
        {
            return TypedResults.NotFound();
        }

        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(shopId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (await db.Customers.SingleOrDefaultAsync(c => c.Id == customerId, ct) is not { } customer)
        {
            return TypedResults.NotFound();
        }

        if (customer.OfferConsentAt is not null)
        {
            customer.OfferConsentAt = null;
            db.CustomerConsents.Add(new CustomerConsent
            {
                CustomerId = customerId, Given = false, Phone = customer.Email, Wording = "Customer stopped offers from the link in an offer email.", Purpose = "offers", Source = "email",
                UserId = Guid.Empty, RecordedAt = clock.GetUtcNow(),
            });
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.NoContent();
    }

    /// <summary>One line, no doubled spaces: WhatsApp template values can't hold new lines or long runs of spaces.</summary>
    public static string Clean(string? text) => string.Join(' ', (text ?? "").Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    /// <summary>A customer replied STOP: offers end for every customer on that number. Reminders for real dues carry on.</summary>
    internal static async Task StopAsync(AppDbContext db, string from, DateTimeOffset now, CancellationToken ct)
    {
        var plus = "+" + from;
        var local = from.Length == 12 && from.StartsWith("91", StringComparison.Ordinal) ? from[2..] : from;
        var customers = await db.Customers.Where(c => c.OfferConsentAt != null && (c.Phone == plus || c.WhatsApp == local || c.WhatsApp == from)).ToListAsync(ct);
        foreach (var c in customers)
        {
            c.OfferConsentAt = null;
            db.CustomerConsents.Add(new CustomerConsent
            {
                CustomerId = c.Id, Given = false, Phone = from, Wording = "Customer replied STOP on WhatsApp.", Purpose = "offers", Source = "whatsapp",
                UserId = Guid.Empty, RecordedAt = now,
            });
        }
    }
}
