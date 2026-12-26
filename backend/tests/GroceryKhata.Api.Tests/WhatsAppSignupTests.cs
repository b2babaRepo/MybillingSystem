using System.Net;
using System.Net.Http.Headers;
using GroceryKhata.Api.Planner;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>A shop connects its own WhatsApp Business number through Embedded Signup; the token stays on the server.</summary>
[Collection(ApiCollection.Name)]
public sealed class WhatsAppSignupTests(ApiFactory api)
{
    private sealed class FakeMeta : IMetaSignup
    {
        public List<string> Calls { get; } = [];

        public Task<string> ExchangeCodeAsync(string code, CancellationToken ct)
        {
            Calls.Add($"exchange:{code}");
            return code == "bad" ? throw new HttpRequestException("Meta said: code expired") : Task.FromResult("SECRET-TOKEN-" + code);
        }

        public Task SubscribeAppAsync(string wabaId, string token, CancellationToken ct) { Calls.Add($"subscribe:{wabaId}:{token}"); return Task.CompletedTask; }

        public Task RegisterPhoneAsync(string phoneNumberId, string pin, string token, CancellationToken ct) { Calls.Add($"register:{phoneNumberId}"); PinsUsed.Add(pin); return RegisterCode is { } code && pin != "123456" ? throw new MetaException("Meta said: PIN", code) : Task.CompletedTask; }

        public List<string> PinsUsed { get; } = [];

        public Task<WhatsAppPhoneInfo> PhoneAsync(string phoneNumberId, string token, CancellationToken ct) =>
            token == StoppedToken ? throw new MetaException("Meta said: expired", 190) : Task.FromResult(new WhatsAppPhoneInfo("+91 98765 43210", "Sharma Kirana", "GREEN"));

        public string? StoppedToken { get; set; }

        public int? RegisterCode { get; set; }

        public bool HelloRefused { get; set; }

        public List<WaTemplateStatus> Approved { get; } = [];

        public Task<IReadOnlyList<string>> PermissionsAsync(string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<string>>(
            token == "READONLY" ? ["whatsapp_business_management"] : ["whatsapp_business_management", "whatsapp_business_messaging"]);

        public Task<IReadOnlyList<WhatsAppAccountNumber>> NumbersAsync(string wabaId, string token, CancellationToken ct) => token switch
        {
            "WRONG" => throw new MetaException("Meta said: Malformed access token WRONG", 190),
            "NORIGHTS" => throw new MetaException("Meta said: no permission", 200),
            _ => Task.FromResult<IReadOnlyList<WhatsAppAccountNumber>>(
                [new("701", new("+1 555 000 0001", "Test Number", null), true), new("702", new("+91 90000 70200", "Keys Kirana", "GREEN"), false)]),
        };

        public Task<string> SendTemplateAsync(string phoneNumberId, string token, string to, string template, string language, IReadOnlyList<string> parameters, string? buttonSuffix, CancellationToken ct)
        {
            if (to == "919800000030") throw new MetaException("Meta said: not in allowed list", 131030);
            if (HelloRefused && template == "hello_world") throw new MetaException("Meta said: test numbers only", 131058);
            Calls.Add($"send:{phoneNumberId}:{to}:{template}:{token}");
            return Task.FromResult("wamid.1");
        }

        public Task<string> SendTextAsync(string phoneNumberId, string token, string to, string text, CancellationToken ct) => Task.FromResult("wamid.t");

        public Task<IReadOnlyList<WaTemplateStatus>> TemplatesAsync(string wabaId, string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<WaTemplateStatus>>(Approved);

        public Task CreateTemplateAsync(string wabaId, string token, WaTemplateDef template, string buttonBase, CancellationToken ct) => Task.CompletedTask;
    }

    [Fact]
    public async Task A_shop_connects_its_own_number_tests_it_and_disconnects_and_the_token_never_comes_back()
    {
        var meta = new FakeMeta();
        using var app = api.WithWebHostBuilder(b => b
            .UseSetting("Whatsapp:EmbeddedSignupConfigId", "cfg-1").UseSetting("Whatsapp:AppId", "app-1")
            .ConfigureTestServices(s => s.AddSingleton<IMetaSignup>(meta)));
        HttpClient Client(string token) { var c = app.CreateClient(); c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token); return c; }
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("WhatsApp Business Store", phone);
        var shop = Client(auth.AccessToken);

        var config = await shop.GetJsonAsync<WhatsAppSignupConfig>("/api/v1/whatsapp/business/config");
        Assert.Equal((true, "app-1", "cfg-1"), (config.Enabled, config.AppId, config.ConfigId));
        Assert.False((await shop.GetJsonAsync<WhatsAppConnectionDto>("/api/v1/whatsapp/business")).Connected);

        // A failed exchange changes nothing; a good one connects.
        Assert.Equal(HttpStatusCode.BadGateway, (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "bad", wabaId = "111", phoneNumberId = "222" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c1", wabaId = "abc", phoneNumberId = "222" })).StatusCode);
        var connected = await (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c1", wabaId = "111", phoneNumberId = "222" })).Content.ReadAsStringAsync();
        Assert.Contains("+91 98765 43210", connected);
        Assert.DoesNotContain("SECRET-TOKEN", connected);
        Assert.Contains("subscribe:111:SECRET-TOKEN-c1", meta.Calls);
        Assert.Contains("register:222", meta.Calls);

        var status = await shop.GetStringAsync("/api/v1/whatsapp/business");
        Assert.Contains("Sharma Kirana", status);
        Assert.Contains("GREEN", status);
        Assert.DoesNotContain("SECRET-TOKEN", status);

        // The test goes from the shop's number to the owner's phone, with the token decrypted on the server only.
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/whatsapp/business/test", new { })).StatusCode);
        Assert.Contains(meta.Calls, c => c.StartsWith("send:222:") && c.EndsWith(":hello_world:SECRET-TOKEN-c1") && c.Contains(phone));

        // Another shop can't take the same number.
        var (_, other) = await api.SignUpAsync("Other WhatsApp Store");
        Assert.Equal(HttpStatusCode.Conflict, (await Client(other.AccessToken).PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c2", wabaId = "333", phoneNumberId = "222" })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await shop.DeleteAsync("/api/v1/whatsapp/business")).StatusCode);
        Assert.False((await shop.GetJsonAsync<WhatsAppConnectionDto>("/api/v1/whatsapp/business")).Connected);
        // Once let go, the other shop may connect it.
        Assert.Equal(HttpStatusCode.OK, (await Client(other.AccessToken).PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c2", wabaId = "333", phoneNumberId = "222" })).StatusCode);
    }

    [Fact]
    public async Task Without_the_Meta_app_set_up_the_connect_button_stays_off()
    {
        var (shop, _) = await api.SignUpAsync("No Meta Store");
        Assert.False((await shop.GetJsonAsync<WhatsAppSignupConfig>("/api/v1/whatsapp/business/config")).Enabled);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c", wabaId = "1", phoneNumberId = "2" })).StatusCode);
    }

    private WebApplicationFactory<Program> WithMeta(FakeMeta meta) => api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IMetaSignup>(meta)));

    private static HttpClient As(WebApplicationFactory<Program> app, string token)
    {
        var c = app.CreateClient();
        c.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return c;
    }

    private const string Keys = "/api/v1/whatsapp/business/keys";

    private static async Task<string> RefusedAsync(HttpClient shop, string path, object keys, HttpStatusCode status = HttpStatusCode.BadRequest)
    {
        var response = await shop.PostJsonAsync(path, keys);
        Assert.Equal(status, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("WRONG", body);
        return System.Text.Json.JsonDocument.Parse(body).RootElement.GetProperty("code").GetString()!;
    }

    [Fact]
    public async Task An_owner_enters_Meta_keys_checks_the_number_and_connects_it()
    {
        var meta = new FakeMeta();
        using var app = WithMeta(meta);
        var (_, auth) = await api.SignUpAsync("Keys Kirana");
        var shop = As(app, auth.AccessToken);

        Assert.Equal("wa-token", await RefusedAsync(shop, $"{Keys}/check", new { wabaId = "500", phoneNumberId = "702", token = "WRONG" }));
        Assert.Equal("wa-token", await RefusedAsync(shop, $"{Keys}/check", new { wabaId = "500", phoneNumberId = "702", token = "two words" }));
        Assert.Equal("wa-permission", await RefusedAsync(shop, $"{Keys}/check", new { wabaId = "500", phoneNumberId = "702", token = "NORIGHTS" }));
        Assert.Equal("wa-ids", await RefusedAsync(shop, $"{Keys}/check", new { wabaId = "500/x", phoneNumberId = "702", token = "GOOD" }));
        Assert.Equal("wa-ids", await RefusedAsync(shop, $"{Keys}/check", new { wabaId = "500", phoneNumberId = "999", token = "GOOD" }));

        Assert.Equal("wa-permission", await RefusedAsync(shop, $"{Keys}/check", new { wabaId = "500", phoneNumberId = "702", token = "READONLY" }));

        // Checking shows the number and changes nothing, here or at Meta.
        var found = await (await shop.PostJsonAsync($"{Keys}/check", new { wabaId = "500", phoneNumberId = "702", token = " GOOD " })).Content.ReadAsStringAsync();
        Assert.Contains("+91 90000 70200", found);
        Assert.Empty(meta.Calls);
        Assert.False((await shop.GetJsonAsync<WhatsAppConnectionDto>("/api/v1/whatsapp/business")).Connected);

        // The number has its own two-step PIN: Meta asks for it, and the owner's PIN is what goes.
        meta.RegisterCode = 133005;
        Assert.Equal("wa-pin", await RefusedAsync(shop, Keys, new { wabaId = "500", phoneNumberId = "702", token = "GOOD" }));
        Assert.Equal("wa-pin", await RefusedAsync(shop, Keys, new { wabaId = "500", phoneNumberId = "702", token = "GOOD", pin = "12" }));
        Assert.False((await shop.GetJsonAsync<WhatsAppConnectionDto>("/api/v1/whatsapp/business")).Connected);
        var connected = await shop.PostJsonAsync(Keys, new { wabaId = "500", phoneNumberId = "702", token = "GOOD", pin = "123456" });
        Assert.Equal(HttpStatusCode.OK, connected.StatusCode);
        Assert.DoesNotContain("GOOD", await connected.Content.ReadAsStringAsync());
        Assert.Contains("subscribe:500:GOOD", meta.Calls);
        Assert.Equal("123456", meta.PinsUsed[^1]);

        // Another shop can't take the number.
        var (_, other) = await api.SignUpAsync("Other Keys Store");
        Assert.Equal("wa-taken", await RefusedAsync(As(app, other.AccessToken), $"{Keys}/check", new { wabaId = "500", phoneNumberId = "702", token = "GOOD" }, HttpStatusCode.Conflict));

        // The token ends: the screen is told, and a new token for the same number keeps what goes by itself.
        (await shop.PutJsonAsync("/api/v1/whatsapp/business/auto", new { autoBill = true, autoReceipt = false, autoReminders = false })).EnsureSuccessStatusCode();
        // The counter then stops offering to send each bill by hand.
        Assert.Contains("\"autoBill\":true", await shop.GetStringAsync("/api/v1/whatsapp/business/on"));
        meta.StoppedToken = "GOOD";
        Assert.True((await shop.GetJsonAsync<WhatsAppConnectionDto>("/api/v1/whatsapp/business")).TokenStopped);
        Assert.Equal(HttpStatusCode.OK, (await shop.PostJsonAsync(Keys, new { wabaId = "500", phoneNumberId = "702", token = "NEWER", pin = "123456" })).StatusCode);
        Assert.False((await shop.GetJsonAsync<WhatsAppConnectionDto>("/api/v1/whatsapp/business")).TokenStopped);
        Assert.Contains("\"autoBill\":true", await shop.GetStringAsync("/api/v1/whatsapp/business/auto"));
        meta.Calls.Clear();
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/whatsapp/business/test", new { })).StatusCode);
        Assert.EndsWith(":NEWER", Assert.Single(meta.Calls));
    }

    [Fact]
    public async Task Metas_test_number_is_not_registered_again_and_a_real_number_tests_with_an_approved_message()
    {
        var meta = new FakeMeta();
        using var app = WithMeta(meta);
        var (_, auth) = await api.SignUpAsync("Test Number Store");
        var shop = As(app, auth.AccessToken);
        Assert.Equal(HttpStatusCode.OK, (await shop.PostJsonAsync(Keys, new { wabaId = "500", phoneNumberId = "701", token = "GOOD" })).StatusCode);
        Assert.DoesNotContain("register:701", meta.Calls);

        Assert.Equal("wa-recipient", await RefusedAsync(shop, "/api/v1/whatsapp/business/test", new { to = "9800000030" }));
        meta.HelloRefused = true;
        Assert.Equal("wa-no-template", await RefusedAsync(shop, "/api/v1/whatsapp/business/test", new { }, HttpStatusCode.Conflict));
        meta.Approved.Add(new WaTemplateStatus("", "jaspers_market_order_confirmation_v1", "APPROVED", null));
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/whatsapp/business/test", new { to = "9811122233" })).StatusCode);
        Assert.Contains(meta.Calls, c => c.Contains(":919811122233:jaspers_market_order_confirmation_v1:"));
        meta.Approved.Add(new WaTemplateStatus("", "gk_bill_v1", "APPROVED", null));
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/whatsapp/business/test", new { })).StatusCode);
        Assert.Contains(meta.Calls, c => c.Contains(":gk_bill_v1:"));
        Assert.Equal(HttpStatusCode.NoContent, (await shop.DeleteAsync("/api/v1/whatsapp/business")).StatusCode);
    }

    [Fact]
    public async Task Keys_need_a_signed_in_owner()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.CreateClient().PostJsonAsync($"{Keys}/check", new { wabaId = "1", phoneNumberId = "2", token = "T" })).StatusCode);
    }
}
