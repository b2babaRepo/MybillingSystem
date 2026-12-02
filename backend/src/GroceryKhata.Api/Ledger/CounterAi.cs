using System.Security.Claims;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Planner;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>A list typed or photographed at the counter: <see cref="ImageDataUrl"/> a photo of a handwritten list or a chat.</summary>
public sealed record CounterListRequest(string? Text, string? ImageDataUrl);

/// <summary>
/// One line of the customer's list, matched to the shop's own item. <see cref="Price"/> is always the item's selling
/// price from the shop's list, never from the AI. <see cref="ProductId"/> null: no item matched, the cashier picks one
/// from <see cref="Choices"/> or searches.
/// </summary>
public sealed record CounterLine(string Said, Guid? ProductId, string Name, decimal Quantity, Unit Unit, decimal? Price, ReadConfidence Confidence, IReadOnlyList<SimilarItem> Choices);

/// <summary><see cref="Heard"/>: what speech-to-text heard, shown so the cashier can see a mishearing.</summary>
public sealed record CounterDraft(string? Heard, IReadOnlyList<CounterLine> Lines, string Reader);

/// <summary>
/// AI at the counter, part of the AI add-on: the customer reads out their list, or hands over a handwritten list or
/// a WhatsApp screenshot, and it becomes the bill's lines for the cashier to check and charge. The AI only reads the
/// words and quantities; the items and prices are the shop's own, matched here; nothing is billed until the cashier
/// saves the bill as usual. One request (a photo, a voice clip or a typed list) takes one AI read.
/// </summary>
public static class CounterAi
{
    private const int MaxAudioBytes = 1_000_000;

    public static IEndpointRouteBuilder MapCounterAi(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/sales/ai-list").WithTags("Sales").RequireAuthorization(Identity.AppPolicies.ShopMember);
        group.MapPost("", ReadListAsync).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(2_200_000)).RequireAi();
        group.MapPost("/voice", ReadVoiceAsync).DisableAntiforgery().WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(1_200_000)).RequireAi();
        return app;
    }

    private static async Task<IResult> ReadListAsync(
        CounterListRequest request, ClaimsPrincipal user, AppDbContext db, IOrderReader reader, ILogger<CounterDraft> logger, CancellationToken ct)
    {
        if (!await AiPrivacy.HasConsentedAsync(db, user, ct))
        {
            return AiPrivacy.NeedsConsent();
        }

        string? mediaType = null, base64 = null;
        if (!string.IsNullOrWhiteSpace(request.ImageDataUrl))
        {
            (mediaType, base64) = OrderDrafts.ParseImageOrPdf(request.ImageDataUrl);
            if (mediaType is null or "application/pdf" || base64 is null || !reader.CanReadImages)
            {
                return Invalid("ImageDataUrl", reader.CanReadImages ? "Send a JPEG, PNG or WebP photo under 1.5 MB." : "Reading photos isn't switched on. Type or say the list.");
            }
        }

        var text = request.Text?.Trim();
        if (base64 is null && text is not { Length: >= 2 and <= 2000 })
        {
            return Invalid("Text", "Type the list (up to 2,000 letters), or send a photo of it.");
        }

        return await DraftAsync(reader, new OrderInput(text, mediaType, base64), null, db, logger, ct);
    }

    private static async Task<IResult> ReadVoiceAsync(
        HttpRequest http, ClaimsPrincipal user, AppDbContext db, IOrderReader reader, IServiceProvider services, ILogger<CounterDraft> logger, CancellationToken ct)
    {
        if (!await AiPrivacy.HasConsentedAsync(db, user, ct))
        {
            return AiPrivacy.NeedsConsent();
        }

        if (services.GetService<ISpeechReader>() is not { } speech)
        {
            return Invalid("Audio", "Voice billing needs speech-to-text switched on. Type the list instead.");
        }

        var form = http.HasFormContentType ? await http.ReadFormAsync(ct) : null;
        var audio = form?.Files.GetFile("audio");
        var type = audio?.ContentType.Split(';')[0].Trim().ToLowerInvariant();
        if (audio is null || audio.Length is 0 or > MaxAudioBytes || type is not ("audio/webm" or "audio/ogg" or "audio/mp4" or "audio/wav"))
        {
            return Invalid("Audio", "Send a voice recording under 25 seconds.");
        }

        string heard;
        try
        {
            await using var stream = audio.OpenReadStream();
            heard = (await speech.TranscribeAsync(stream, type, ct)).Trim();
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "Counter voice could not be heard");
            return TypedResults.Problem(statusCode: StatusCodes.Status502BadGateway, title: "Couldn't hear that right now. Try again, or type it.");
        }

        if (heard.Length < 2)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status422UnprocessableEntity, title: "Nothing was heard.", detail: "Hold the button and speak close to the phone.");
        }

        return await DraftAsync(reader, new OrderInput(heard[..Math.Min(heard.Length, 2000)], null, null), heard, db, logger, ct);
    }

    private static async Task<IResult> DraftAsync(IOrderReader reader, OrderInput input, string? heard, AppDbContext db, ILogger logger, CancellationToken ct)
    {
        IReadOnlyList<ReadLine> lines;
        try
        {
            lines = await reader.ReadAsync(input, ct);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            logger.LogWarning(exception, "Counter list could not be read");
            return TypedResults.Problem(statusCode: StatusCodes.Status502BadGateway, title: "The list couldn't be read just now.", detail: "Try again, or add the items by hand.");
        }

        var products = await db.Products.AsNoTracking().Where(p => p.IsActive && !p.IsService)
            .Select(p => new ShopItem(p.Id, p.Name, p.CatalogueItemId, p.Unit, p.SellingPrice, p.IsDefaultOption, p.Stock)).ToListAsync(ct);
        return TypedResults.Ok(new CounterDraft(heard, Match(lines, products), reader.Name));
    }

    /// <summary>The shop's item, as the counter needs it.</summary>
    public sealed record ShopItem(Guid Id, string Name, int? CatalogueItemId, Unit Unit, decimal Price, bool IsDefault, decimal Stock);

    /// <summary>
    /// Each read line to the shop's item: the same common-list item first (the default size, else one in stock), else
    /// the item sharing the most words. Quantities move between g and kg, ml and litre to the item's unit.
    /// </summary>
    public static IReadOnlyList<CounterLine> Match(IReadOnlyList<ReadLine> lines, IReadOnlyList<ShopItem> products)
    {
        var named = products.Select(p => (p.Id, p.Name)).ToList();
        var result = new List<CounterLine>();
        foreach (var line in lines.Take(100))
        {
            var sameItem = line.CatalogueItemId is { } id
                ? products.Where(p => p.CatalogueItemId == id).OrderByDescending(p => p.IsDefault).ThenByDescending(p => p.Stock > 0).ThenBy(p => p.Name.Length).ToList()
                : [];
            var similar = InvoicePhotos.Similar(string.IsNullOrWhiteSpace(line.Name) ? line.Said : $"{line.Name} {line.Said}", named);
            var pick = sameItem.FirstOrDefault() ?? (similar.Count > 0 ? products.First(p => p.Id == similar[0].Id) : null);
            var choices = sameItem.Skip(1).Select(p => new SimilarItem(p.Id, p.Name)).Concat(similar).Where(c => c.Id != pick?.Id).DistinctBy(c => c.Id).Take(3).ToList();
            var quantity = line.Quantity is > 0 ? line.Quantity.Value : 1;
            var unit = pick?.Unit ?? line.Unit ?? Unit.Piece;
            if (pick is not null && line.Unit is { } said)
            {
                quantity = Convert(quantity, said, pick.Unit);
            }

            // A line matched by shared words alone is never sure: the cashier checks it.
            var confidence = pick is null ? ReadConfidence.Low : sameItem.Count > 0 ? line.Confidence : (ReadConfidence)Math.Max((int)line.Confidence, (int)ReadConfidence.Medium);
            result.Add(new CounterLine(line.Said, pick?.Id, pick?.Name ?? line.Name, decimal.Round(quantity, 3), unit, pick?.Price, confidence, choices));
        }

        return result;
    }

    private static decimal Convert(decimal quantity, Unit from, Unit to) => (from, to) switch
    {
        (Unit.G, Unit.Kg) or (Unit.Ml, Unit.Litre) => quantity / 1000,
        (Unit.Kg, Unit.G) or (Unit.Litre, Unit.Ml) => quantity * 1000,
        _ => quantity,
    };

    private static IResult Invalid(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });
}
