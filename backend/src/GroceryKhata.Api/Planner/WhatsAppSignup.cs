using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Planner;

/// <summary>
/// A shop's own WhatsApp Business number, connected through Meta's Embedded Signup. The access token Meta gives for it
/// is kept encrypted; it never leaves the server.
/// </summary>
public sealed class ShopWhatsApp : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>The shop's WhatsApp Business Account.</summary>
    public required string WabaId { get; set; }

    public required string PhoneNumberId { get; set; }

    /// <summary>The number as people see it ("+91 98xxx xxx10").</summary>
    public string? DisplayNumber { get; set; }

    /// <summary>The business name Meta shows on messages.</summary>
    public string? VerifiedName { get; set; }

    /// <summary>The business token for this shop's account, encrypted with the server's data-protection keys.</summary>
    public required string AccessToken { get; set; }

    public DateTimeOffset ConnectedAt { get; set; }

    public DateTimeOffset? TestSentAt { get; set; }

    /// <summary>Send each bill to its customer on WhatsApp as soon as it is saved (customers who agreed to WhatsApp only).</summary>
    public bool AutoBill { get; set; }

    /// <summary>Send a receipt on WhatsApp when a customer pays on khata.</summary>
    public bool AutoReceipt { get; set; }

    /// <summary>Send the day's payment reminders by themselves each morning, by the same rules as the Reminders page.</summary>
    public bool AutoReminders { get; set; }

    /// <summary>The language messages go in when a customer hasn't chosen one: en, hi or gu. Null: English.</summary>
    public string? MessageLanguage { get; set; }
}

/// <summary>
/// Which shop a WhatsApp number belongs to, for the webhook (which arrives with no shop signed in). Ids only, no
/// secrets, so it needs no row-level security.
/// </summary>
public sealed class WhatsAppNumber
{
    public required string PhoneNumberId { get; set; }

    public Guid ShopId { get; set; }
}

/// <summary>What the browser needs to open Meta's Embedded Signup. Null fields: not set up on this server.</summary>
public sealed record WhatsAppSignupConfig(bool Enabled, string? AppId, string? ConfigId, string GraphVersion);

/// <summary>
/// The keys an owner copies from Meta's own pages: the account, the number and a system user's token. Pin: the number's
/// own two-step PIN, needed only when Meta asks for it.
/// </summary>
public sealed record WhatsAppKeysRequest(string? WabaId, string? PhoneNumberId, string? Token, string? Pin = null);

/// <summary>The number the keys open, for the owner to say yes to before anything is saved.</summary>
public sealed record WhatsAppKeysFound(string? DisplayNumber, string? VerifiedName);

/// <summary>A number in a WhatsApp account. OnCloud: already registered on the Cloud API, so it can send as it is.</summary>
public sealed record WhatsAppAccountNumber(string Id, WhatsAppPhoneInfo Info, bool OnCloud);

/// <summary>Meta's refusal, with its error code. Its words may repeat the token, so the keys screen never shows or logs them.</summary>
public sealed class MetaException(string message, int? code) : HttpRequestException(message)
{
    public int? Code { get; } = code;

    /// <summary>The token is wrong, has ended or was withdrawn.</summary>
    public bool TokenRefused => Code == 190;
}

/// <summary>What the Embedded Signup popup hands back: a one-time code, and the account and number the shop chose.</summary>
public sealed record WhatsAppConnectRequest(string? Code, string? WabaId, string? PhoneNumberId);

public sealed record WhatsAppConnectionDto(bool Connected, string? DisplayNumber, string? VerifiedName, string? Quality, DateTimeOffset? ConnectedAt, DateTimeOffset? TestSentAt, bool TokenStopped = false);

public sealed record WhatsAppTestRequest(string? To);

/// <summary>A number's details from Meta.</summary>
public sealed record WhatsAppPhoneInfo(string? DisplayNumber, string? VerifiedName, string? Quality);

/// <summary>The Graph API calls Embedded Signup needs. Faked in tests.</summary>
public interface IMetaSignup
{
    /// <summary>The one-time code from the popup, exchanged for the shop's business token.</summary>
    Task<string> ExchangeCodeAsync(string code, CancellationToken ct);

    /// <summary>Lets Apna Kaarobar's app receive the account's messages (webhook) and act for it.</summary>
    Task SubscribeAppAsync(string wabaId, string token, CancellationToken ct);

    /// <summary>Puts the number on the Cloud API, with a two-step verification PIN of the server's choosing.</summary>
    Task RegisterPhoneAsync(string phoneNumberId, string pin, string token, CancellationToken ct);

    Task<WhatsAppPhoneInfo> PhoneAsync(string phoneNumberId, string token, CancellationToken ct);

    /// <summary>What the token may do ("whatsapp_business_messaging"...). Empty: Meta doesn't say for this kind of token.</summary>
    Task<IReadOnlyList<string>> PermissionsAsync(string token, CancellationToken ct);

    /// <summary>Every number in a WhatsApp account.</summary>
    Task<IReadOnlyList<WhatsAppAccountNumber>> NumbersAsync(string wabaId, string token, CancellationToken ct);

    /// <summary>
    /// Sends one approved template: <paramref name="parameters"/> fill its body's {{1}}, {{2}}...; <paramref name="buttonSuffix"/>
    /// ends its link button's address (null: no button). Returns Meta's message id.
    /// </summary>
    Task<string> SendTemplateAsync(string phoneNumberId, string token, string to, string template, string language, IReadOnlyList<string> parameters, string? buttonSuffix, CancellationToken ct);

    /// <summary>A free-text message: allowed only within 24 hours of the customer's last message. Returns Meta's message id.</summary>
    Task<string> SendTextAsync(string phoneNumberId, string token, string to, string text, CancellationToken ct);

    /// <summary>The account's templates and Meta's verdict on each (APPROVED, PENDING, REJECTED...).</summary>
    Task<IReadOnlyList<WaTemplateStatus>> TemplatesAsync(string wabaId, string token, CancellationToken ct);

    /// <summary>Asks Meta to approve a template; its button links to <paramref name="buttonBase"/> plus a part given when sending.</summary>
    Task CreateTemplateAsync(string wabaId, string token, WaTemplateDef template, string buttonBase, CancellationToken ct);
}

public sealed class GraphMetaSignup(HttpClient http, string? appId, string? appSecret, string version) : IMetaSignup
{
    /// <summary>Embedded Signup needs Apna Kaarobar's own Meta app; a shop's own keys don't.</summary>
    public bool CanExchange => !string.IsNullOrWhiteSpace(appId) && !string.IsNullOrWhiteSpace(appSecret);

    private string Url(string path) => $"https://graph.facebook.com/{version}/{path}";

    private static async Task<JsonDocument> ReadAsync(HttpResponseMessage response, CancellationToken ct)
    {
        var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
        if (!response.IsSuccessStatusCode)
        {
            var hasError = doc.RootElement.TryGetProperty("error", out var e) && e.ValueKind == JsonValueKind.Object;
            // "Invalid parameter" alone says nothing: Meta puts the reason in error_user_msg.
            var message = hasError && e.TryGetProperty("message", out var m) ? m.GetString() : null;
            if (hasError && e.TryGetProperty("error_user_msg", out var why) && why.GetString() is { Length: > 0 } reason)
            {
                message = $"{message}: {reason}";
            }

            int? code = hasError && e.TryGetProperty("code", out var c) && c.TryGetInt32(out var number) ? number : null;
            throw new MetaException($"Meta said: {message ?? response.StatusCode.ToString()}", code);
        }

        return doc;
    }

    private async Task<JsonDocument> PostAsync(string path, object body, string token, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Url(path)) { Content = JsonContent.Create(body) };
        request.Headers.Authorization = new("Bearer", token);
        return await ReadAsync(await http.SendAsync(request, ct), ct);
    }

    public async Task<string> ExchangeCodeAsync(string code, CancellationToken ct)
    {
        var url = Url($"oauth/access_token?client_id={Uri.EscapeDataString(appId!)}&client_secret={Uri.EscapeDataString(appSecret!)}&code={Uri.EscapeDataString(code)}");
        using var doc = await ReadAsync(await http.GetAsync(url, ct), ct);
        return doc.RootElement.GetProperty("access_token").GetString()!;
    }

    public async Task SubscribeAppAsync(string wabaId, string token, CancellationToken ct) =>
        (await PostAsync($"{Uri.EscapeDataString(wabaId)}/subscribed_apps", new { }, token, ct)).Dispose();

    public async Task RegisterPhoneAsync(string phoneNumberId, string pin, string token, CancellationToken ct) =>
        (await PostAsync($"{Uri.EscapeDataString(phoneNumberId)}/register", new { messaging_product = "whatsapp", pin }, token, ct)).Dispose();

    public async Task<WhatsAppPhoneInfo> PhoneAsync(string phoneNumberId, string token, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, Url($"{Uri.EscapeDataString(phoneNumberId)}?fields=display_phone_number,verified_name,quality_rating"));
        request.Headers.Authorization = new("Bearer", token);
        using var doc = await ReadAsync(await http.SendAsync(request, ct), ct);
        string? Text(string field) => doc.RootElement.TryGetProperty(field, out var v) ? v.GetString() : null;
        return new WhatsAppPhoneInfo(Text("display_phone_number"), Text("verified_name"), Text("quality_rating"));
    }

    public async Task<IReadOnlyList<string>> PermissionsAsync(string token, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, Url("me/permissions"));
        request.Headers.Authorization = new("Bearer", token);
        using var doc = await ReadAsync(await http.SendAsync(request, ct), ct);
        return doc.RootElement.GetProperty("data").EnumerateArray()
            .Where(p => p.GetProperty("status").GetString() == "granted").Select(p => p.GetProperty("permission").GetString()!).ToList();
    }

    public async Task<IReadOnlyList<WhatsAppAccountNumber>> NumbersAsync(string wabaId, string token, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, Url($"{Uri.EscapeDataString(wabaId)}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,platform_type&limit=100"));
        request.Headers.Authorization = new("Bearer", token);
        using var doc = await ReadAsync(await http.SendAsync(request, ct), ct);
        static string? Text(JsonElement n, string field) => n.TryGetProperty(field, out var v) ? v.GetString() : null;
        return doc.RootElement.GetProperty("data").EnumerateArray()
            .Select(n => new WhatsAppAccountNumber(Text(n, "id") ?? "", new(Text(n, "display_phone_number"), Text(n, "verified_name"), Text(n, "quality_rating")), Text(n, "platform_type") == "CLOUD_API"))
            .ToList();
    }

    private static string MessageId(JsonDocument doc) => doc.RootElement.GetProperty("messages")[0].GetProperty("id").GetString()!;

    public async Task<string> SendTemplateAsync(string phoneNumberId, string token, string to, string template, string language, IReadOnlyList<string> parameters, string? buttonSuffix, CancellationToken ct)
    {
        var components = new List<object>();
        if (parameters.Count > 0) components.Add(new { type = "body", parameters = parameters.Select(p => new { type = "text", text = p }).ToArray() });
        if (buttonSuffix is not null) components.Add(new { type = "button", sub_type = "url", index = "0", parameters = new[] { new { type = "text", text = buttonSuffix } } });
        using var doc = await PostAsync($"{Uri.EscapeDataString(phoneNumberId)}/messages",
            new { messaging_product = "whatsapp", to, type = "template", template = new { name = template, language = new { code = language }, components } }, token, ct);
        return MessageId(doc);
    }

    public async Task<string> SendTextAsync(string phoneNumberId, string token, string to, string text, CancellationToken ct)
    {
        using var doc = await PostAsync($"{Uri.EscapeDataString(phoneNumberId)}/messages", new { messaging_product = "whatsapp", to, type = "text", text = new { body = text } }, token, ct);
        return MessageId(doc);
    }

    public async Task<IReadOnlyList<WaTemplateStatus>> TemplatesAsync(string wabaId, string token, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, Url($"{Uri.EscapeDataString(wabaId)}/message_templates?fields=name,status,rejected_reason&limit=100"));
        request.Headers.Authorization = new("Bearer", token);
        using var doc = await ReadAsync(await http.SendAsync(request, ct), ct);
        return doc.RootElement.GetProperty("data").EnumerateArray()
            .Select(t => new WaTemplateStatus("", t.GetProperty("name").GetString()!, t.GetProperty("status").GetString() ?? "", t.TryGetProperty("rejected_reason", out var r) ? r.GetString() : null))
            .ToList();
    }

    public async Task CreateTemplateAsync(string wabaId, string token, WaTemplateDef template, string buttonBase, CancellationToken ct)
    {
        var components = new List<object> { new { type = "BODY", text = template.Body, example = new { body_text = new[] { template.Examples } } } };
        if (template.ButtonText is not null)
        {
            components.Add(new { type = "BUTTONS", buttons = new[] { new { type = "URL", text = template.ButtonText, url = buttonBase + "{{1}}", example = new[] { buttonBase + "b/sharma-kirana/0193f1a2?t=abc" } } } });
        }

        (await PostAsync($"{Uri.EscapeDataString(wabaId)}/message_templates", new { name = template.Name, language = template.Language, category = template.Category, components }, token, ct)).Dispose();
    }
}

/// <summary>
/// Embedded Signup: the shop connects its own WhatsApp Business number from Settings, so messages to its customers go
/// from its own number through Meta's official Cloud API, never through a linked WhatsApp Web device. Needs a Meta app
/// set up as a Tech Provider: Whatsapp:AppId, Whatsapp:AppSecret and Whatsapp:EmbeddedSignupConfigId. An owner with
/// their own Meta account can instead enter its keys (/keys), which needs none of those.
/// </summary>
public static class WhatsAppSignup
{
    private const string Purpose = "WhatsApp.ShopToken";

    public static IServiceCollection AddWhatsAppSignup(this IServiceCollection services, IConfiguration configuration)
    {
        // The keys that encrypt shops' tokens must outlive a restart or a new container, or every shop would have to
        // connect again: DataProtection:KeysPath puts them on a kept disk (a mounted volume in production).
        var keys = services.AddDataProtection().SetApplicationName("GroceryKhata");
        if (configuration["DataProtection:KeysPath"] is { Length: > 0 } path)
        {
            keys.PersistKeysToFileSystem(new DirectoryInfo(path));
        }
        var appId = configuration["Whatsapp:AppId"];
        var secret = configuration["Whatsapp:AppSecret"];
        var version = configuration["Whatsapp:GraphVersion"] ?? "v23.0";
        services.AddHttpClient("meta-signup", http => http.Timeout = TimeSpan.FromSeconds(30));
        services.AddSingleton<IMetaSignup>(sp => new GraphMetaSignup(sp.GetRequiredService<IHttpClientFactory>().CreateClient("meta-signup"), appId, secret, version));

        return services;
    }

    public static IEndpointRouteBuilder MapWhatsAppSignup(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/whatsapp/business").WithTags("WhatsApp").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/config", (IConfiguration c, IServiceProvider s) => TypedResults.Ok(Config(c, s)));
        group.MapGet("", GetAsync);
        group.MapPost("/connect", ConnectAsync);
        group.MapPost("/keys/check", CheckKeysAsync);
        group.MapPost("/keys", ConnectKeysAsync);
        group.MapPost("/test", TestAsync);
        group.MapDelete("", DisconnectAsync);
        return app;
    }

    private static WhatsAppSignupConfig Config(IConfiguration configuration, IServiceProvider services)
    {
        var configId = configuration["Whatsapp:EmbeddedSignupConfigId"];
        var on = EmbeddedSignup(services) is not null && !string.IsNullOrWhiteSpace(configId);
        return new WhatsAppSignupConfig(on, on ? configuration["Whatsapp:AppId"] : null, on ? configId : null, configuration["Whatsapp:GraphVersion"] ?? "v23.0");
    }

    /// <summary>Meta's calls when Embedded Signup can be used on this server, else null.</summary>
    private static IMetaSignup? EmbeddedSignup(IServiceProvider services) =>
        services.GetService<IMetaSignup>() is { } meta and not GraphMetaSignup { CanExchange: false } ? meta : null;

    /// <summary>True when the webhook's number is a shop's own: its messages are the shop's, not household orders.</summary>
    public static Task<bool> IsShopNumberAsync(AppDbContext db, string phoneNumberId, CancellationToken ct) =>
        db.WhatsAppNumbers.AsNoTracking().AnyAsync(n => n.PhoneNumberId == phoneNumberId, ct);

    private static async Task<IResult> GetAsync(AppDbContext db, IServiceProvider services, IDataProtectionProvider protection, CancellationToken ct)
    {
        var row = await db.ShopWhatsApps.AsNoTracking().SingleOrDefaultAsync(ct);
        if (row is null)
        {
            return TypedResults.Ok(new WhatsAppConnectionDto(false, null, null, null, null, null));
        }

        // The quality rating changes with how customers react: fetched live, and left out if Meta can't be reached.
        string? quality = null;
        var stopped = false;
        if (services.GetService<IMetaSignup>() is { } meta)
        {
            try { quality = (await meta.PhoneAsync(row.PhoneNumberId, protection.CreateProtector(Purpose).Unprotect(row.AccessToken), ct)).Quality; }
            catch (MetaException e) when (e.TokenRefused) { stopped = true; }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException or System.Security.Cryptography.CryptographicException) { }
        }

        return TypedResults.Ok(new WhatsAppConnectionDto(true, row.DisplayNumber, row.VerifiedName, quality, row.ConnectedAt, row.TestSentAt, stopped));
    }

    private static async Task<IResult> ConnectAsync(
        WhatsAppConnectRequest request, AppDbContext db, ITenantContext tenant, IServiceProvider services, IDataProtectionProvider protection,
        TimeProvider clock, ILogger<ShopWhatsApp> logger, CancellationToken ct)
    {
        if (EmbeddedSignup(services) is not { } meta)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: "WhatsApp Business connection isn't set up on this server.");
        }

        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.WabaId) || string.IsNullOrWhiteSpace(request.PhoneNumberId)
            || !request.WabaId.All(char.IsAsciiDigit) || !request.PhoneNumberId.All(char.IsAsciiDigit))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Code"] = ["Finish the steps in the WhatsApp window, then try again."] });
        }

        // Another shop already uses this number: a number belongs to one shop.
        if (await db.WhatsAppNumbers.AnyAsync(n => n.PhoneNumberId == request.PhoneNumberId && n.ShopId != tenant.ShopId, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This WhatsApp number is connected to another shop.");
        }

        string token;
        WhatsAppPhoneInfo info;
        try
        {
            token = await meta.ExchangeCodeAsync(request.Code, ct);
            await meta.SubscribeAppAsync(request.WabaId, token, ct);
            // A random two-step PIN the shop never needs: it only guards the number's registration.
            await meta.RegisterPhoneAsync(request.PhoneNumberId, Random.Shared.Next(100000, 999999).ToString(System.Globalization.CultureInfo.InvariantCulture), token, ct);
            info = await meta.PhoneAsync(request.PhoneNumberId, token, ct);
        }
        catch (HttpRequestException e)
        {
            logger.LogWarning(e, "WhatsApp Embedded Signup failed for shop {ShopId}", tenant.ShopId);
            return TypedResults.Problem(statusCode: StatusCodes.Status502BadGateway, title: "WhatsApp could not finish connecting the number.", detail: e.Message);
        }

        return await SaveAsync(request.WabaId, request.PhoneNumberId, token, info, db, tenant, protection, clock, logger, ct);
    }

    private static async Task<IResult> SaveAsync(
        string wabaId, string phoneNumberId, string token, WhatsAppPhoneInfo info, AppDbContext db, ITenantContext tenant, IDataProtectionProvider protection,
        TimeProvider clock, ILogger<ShopWhatsApp> logger, CancellationToken ct)
    {
        var secret = protection.CreateProtector(Purpose).Protect(token);
        var row = await db.ShopWhatsApps.SingleOrDefaultAsync(ct);
        if (row is not null && row.PhoneNumberId == phoneNumberId)
        {
            // The same number with a new token: what the shop chose to send by itself stays.
            (row.WabaId, row.DisplayNumber, row.VerifiedName, row.AccessToken, row.ConnectedAt) = (wabaId, info.DisplayNumber, info.VerifiedName, secret, clock.GetUtcNow());
        }
        else
        {
            if (row is not null)
            {
                db.WhatsAppNumbers.RemoveRange(db.WhatsAppNumbers.Where(n => n.ShopId == tenant.ShopId));
                db.ShopWhatsApps.Remove(row);
            }

            row = new ShopWhatsApp
            {
                WabaId = wabaId, PhoneNumberId = phoneNumberId, DisplayNumber = info.DisplayNumber, VerifiedName = info.VerifiedName,
                AccessToken = secret, ConnectedAt = clock.GetUtcNow(),
            };
            db.ShopWhatsApps.Add(row);
            db.WhatsAppNumbers.Add(new WhatsAppNumber { PhoneNumberId = phoneNumberId, ShopId = tenant.ShopId });
        }

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Shop {ShopId} connected WhatsApp number {Number}", tenant.ShopId, info.DisplayNumber);
        return TypedResults.Ok(new WhatsAppConnectionDto(true, info.DisplayNumber, info.VerifiedName, info.Quality, row.ConnectedAt, row.TestSentAt));
    }

    private static IResult KeysProblem(int status, string code, string title) =>
        TypedResults.Problem(statusCode: status, title: title, extensions: new Dictionary<string, object?> { ["code"] = code });

    /// <summary>Meta's refusal in our own words: its message can repeat the token, so it is neither shown nor logged.</summary>
    private static IResult KeysRefused(Exception e, Guid shopId, ILogger<ShopWhatsApp> logger)
    {
        var code = (e as MetaException)?.Code;
        logger.LogWarning("WhatsApp keys of shop {ShopId} were refused: {Kind}, Meta code {Code}", shopId, e.GetType().Name, code);
        return code switch
        {
            190 => KeysProblem(StatusCodes.Status400BadRequest, "wa-token", "Meta did not accept this token."),
            3 or 10 or (>= 200 and <= 299) or 131005 => KeysProblem(StatusCodes.Status400BadRequest, "wa-permission", "This token may not use the WhatsApp account."),
            100 => KeysProblem(StatusCodes.Status400BadRequest, "wa-ids", "Meta did not find this account and number."),
            133005 => KeysProblem(StatusCodes.Status400BadRequest, "wa-pin", "This number has a two-step PIN. Enter it."),
            131030 => KeysProblem(StatusCodes.Status400BadRequest, "wa-recipient", "Meta's test number can't send to this phone yet."),
            133006 or 133010 => KeysProblem(StatusCodes.Status400BadRequest, "wa-verify", "Verify the number on Meta's site first."),
            _ => KeysProblem(StatusCodes.Status502BadGateway, "wa-meta", "Meta did not answer as expected. Try again in a few minutes."),
        };
    }

    /// <summary>The number the keys open, or the reason they don't. Reads only: nothing is saved here or changed at Meta.</summary>
    private static async Task<(WhatsAppAccountNumber? Number, string Token, IResult? Problem)> OpenAsync(
        WhatsAppKeysRequest request, IMetaSignup meta, AppDbContext db, ITenantContext tenant, ILogger<ShopWhatsApp> logger, CancellationToken ct)
    {
        var token = request.Token?.Trim() ?? "";
        static bool Id(string? s) => s is { Length: > 0 and <= 30 } && s.All(char.IsAsciiDigit);
        if (!Id(request.WabaId) || !Id(request.PhoneNumberId))
        {
            return (null, token, KeysProblem(StatusCodes.Status400BadRequest, "wa-ids", "The account ID and the phone number ID are numbers only."));
        }

        if (token.Length is 0 or > 2000 || !token.All(char.IsAsciiLetterOrDigit))
        {
            return (null, token, KeysProblem(StatusCodes.Status400BadRequest, "wa-token", "Paste the whole token, without spaces."));
        }

        if (await db.WhatsAppNumbers.AnyAsync(n => n.PhoneNumberId == request.PhoneNumberId && n.ShopId != tenant.ShopId, ct))
        {
            return (null, token, KeysProblem(StatusCodes.Status409Conflict, "wa-taken", "This WhatsApp number is connected to another shop."));
        }

        try
        {
            var number = (await meta.NumbersAsync(request.WabaId!, token, ct)).FirstOrDefault(n => n.Id == request.PhoneNumberId);
            if (number is null)
            {
                return (null, token, KeysProblem(StatusCodes.Status400BadRequest, "wa-ids", "This number is not in this WhatsApp account."));
            }

            // A token can open the account and still not be allowed to send: better said now than at the first bill.
            return await MaySendAsync(meta, token, ct) ? (number, token, null) : (null, token, KeysRefused(new MetaException("no messaging permission", 10), tenant.ShopId, logger));
        }
        catch (Exception e) when (e is HttpRequestException or JsonException || (e is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return (null, token, KeysRefused(e, tenant.ShopId, logger));
        }
    }

    private static async Task<bool> MaySendAsync(IMetaSignup meta, string token, CancellationToken ct)
    {
        try
        {
            var may = await meta.PermissionsAsync(token, ct);
            return may.Count == 0 || may.Contains("whatsapp_business_messaging");
        }
        catch (Exception e) when (e is HttpRequestException or JsonException or KeyNotFoundException)
        {
            return true; // Not every kind of token can be asked; the test message will tell.
        }
    }

    private static async Task<IResult> CheckKeysAsync(
        WhatsAppKeysRequest request, IMetaSignup meta, AppDbContext db, ITenantContext tenant, ILogger<ShopWhatsApp> logger, CancellationToken ct)
    {
        var (number, _, problem) = await OpenAsync(request, meta, db, tenant, logger, ct);
        return problem ?? TypedResults.Ok(new WhatsAppKeysFound(number!.Info.DisplayNumber, number.Info.VerifiedName));
    }

    private static async Task<IResult> ConnectKeysAsync(
        WhatsAppKeysRequest request, IMetaSignup meta, AppDbContext db, ITenantContext tenant, IDataProtectionProvider protection,
        TimeProvider clock, ILogger<ShopWhatsApp> logger, CancellationToken ct)
    {
        var pin = string.IsNullOrWhiteSpace(request.Pin) ? null : request.Pin.Trim();
        if (pin is not null && (pin.Length != 6 || !pin.All(char.IsAsciiDigit)))
        {
            return KeysProblem(StatusCodes.Status400BadRequest, "wa-pin", "The PIN has 6 digits.");
        }

        var (number, token, problem) = await OpenAsync(request, meta, db, tenant, logger, ct);
        if (problem is not null)
        {
            return problem;
        }

        try
        {
            // A number already on the Cloud API (Meta's test number, or a new token for the same number) stays as it is.
            if (!number!.OnCloud)
            {
                await meta.RegisterPhoneAsync(number.Id, pin ?? System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString(System.Globalization.CultureInfo.InvariantCulture), token, ct);
            }

            await meta.SubscribeAppAsync(request.WabaId!, token, ct);
        }
        catch (Exception e) when (e is HttpRequestException or JsonException || (e is TaskCanceledException && !ct.IsCancellationRequested))
        {
            return KeysRefused(e, tenant.ShopId, logger);
        }

        return await SaveAsync(request.WabaId!, number.Id, token, number.Info, db, tenant, protection, clock, logger, ct);
    }

    /// <summary>The order message Meta puts in every new test account, where "hello_world" may be missing.</summary>
    private static readonly WaTemplateDef MetaSample = new("sample", "jaspers_market_order_confirmation_v1", "", ["Customer", "123456", "today"], null, Language: "en_US");

    /// <summary>
    /// Proof that the number sends, to the owner's phone: Meta's own "hello_world", or, as Meta allows that one only from
    /// its test numbers, a message Meta has approved for the shop, with sample words.
    /// </summary>
    private static async Task<IResult> TestAsync(
        WhatsAppTestRequest request, System.Security.Claims.ClaimsPrincipal user, AppDbContext db, IServiceProvider services, IDataProtectionProvider protection,
        TimeProvider clock, ILogger<ShopWhatsApp> logger, CancellationToken ct)
    {
        var row = await db.ShopWhatsApps.SingleOrDefaultAsync(ct);
        if (row is null || services.GetService<IMetaSignup>() is not { } meta)
        {
            return TypedResults.NotFound();
        }

        var to = PhoneNumber.Normalize(request.To) ?? (user.UserId() is { } id ? await db.Users.Where(u => u.Id == id).Select(u => u.Phone).SingleOrDefaultAsync(ct) : null);
        if (to is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["To"] = ["Enter a 10-digit mobile number."] });
        }

        try
        {
            var token = protection.CreateProtector(Purpose).Unprotect(row.AccessToken);
            try
            {
                await meta.SendTemplateAsync(row.PhoneNumberId, token, to.TrimStart('+'), "hello_world", "en_US", [], null, ct);
            }
            catch (MetaException e) when (e.Code is 131005 or 131058 or 132001)
            {
                var approved = (await meta.TemplatesAsync(row.WabaId, token, ct)).Where(t => t.Status == "APPROVED").Select(t => t.Name).ToHashSet();
                logger.LogInformation("Meta refused hello_world with code {Code}; approved: {Approved}", e.Code, string.Join(", ", approved));
                if (WhatsAppShopMessages.Templates.Append(MetaSample).FirstOrDefault(t => t.Category == "UTILITY" && approved.Contains(t.Name)) is not { } sample)
                {
                    return KeysProblem(StatusCodes.Status409Conflict, "wa-no-template", "Ask Meta to approve your messages first. The test can go after that.");
                }

                await meta.SendTemplateAsync(row.PhoneNumberId, token, to.TrimStart('+'), sample.Name, sample.Language, sample.Examples, sample.ButtonText is null ? null : "help", ct);
            }
        }
        catch (MetaException e) when (e.Code is 3 or 10 or 190 or 131005 or 131030 or (>= 200 and <= 299))
        {
            return KeysRefused(e, row.ShopId, logger);
        }
        catch (HttpRequestException e)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status502BadGateway, title: "WhatsApp did not send the test message.", detail: e.Message);
        }

        row.TestSentAt = clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>Forgets the number here. The shop can also remove Apna Kaarobar in its Meta Business settings.</summary>
    private static async Task<IResult> DisconnectAsync(AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var row = await db.ShopWhatsApps.SingleOrDefaultAsync(ct);
        if (row is not null)
        {
            db.ShopWhatsApps.Remove(row);
        }

        db.WhatsAppNumbers.RemoveRange(db.WhatsAppNumbers.Where(n => n.ShopId == tenant.ShopId));
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
