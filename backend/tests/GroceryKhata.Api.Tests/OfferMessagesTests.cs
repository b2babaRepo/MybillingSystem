using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Planner;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>Offers on WhatsApp: separate consent, one send a day, and a STOP reply that ends them.</summary>
[Collection(ApiCollection.Name)]
public sealed class OfferMessagesTests(ApiFactory api)
{
    private sealed class FakeMeta : IMetaSignup
    {
        public List<(string To, string Template, IReadOnlyList<string> Parameters)> Sent { get; } = [];

        public Task<string> ExchangeCodeAsync(string code, CancellationToken ct) => Task.FromResult("TOKEN");
        public Task SubscribeAppAsync(string wabaId, string token, CancellationToken ct) => Task.CompletedTask;
        public Task RegisterPhoneAsync(string phoneNumberId, string pin, string token, CancellationToken ct) => Task.CompletedTask;
        public Task<WhatsAppPhoneInfo> PhoneAsync(string phoneNumberId, string token, CancellationToken ct) => Task.FromResult(new WhatsAppPhoneInfo("+91 90000 33333", "Offer Kirana", "GREEN"));
        public Task<IReadOnlyList<string>> PermissionsAsync(string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<string>>([]);

        public Task<IReadOnlyList<WhatsAppAccountNumber>> NumbersAsync(string wabaId, string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<WhatsAppAccountNumber>>([]);

        public Task<string> SendTemplateAsync(string phoneNumberId, string token, string to, string template, string language, IReadOnlyList<string> parameters, string? buttonSuffix, CancellationToken ct)
        {
            lock (Sent)
            {
                Sent.Add((to, template, parameters));
            }

            return Task.FromResult("wamid." + Guid.NewGuid().ToString("N"));
        }

        public Task<string> SendTextAsync(string phoneNumberId, string token, string to, string text, CancellationToken ct) => Task.FromResult("wamid.text");
        public Task<IReadOnlyList<WaTemplateStatus>> TemplatesAsync(string wabaId, string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<WaTemplateStatus>>([]);
        public Task CreateTemplateAsync(string wabaId, string token, WaTemplateDef template, string buttonBase, CancellationToken ct) => Task.CompletedTask;

        public int Offers()
        {
            lock (Sent)
            {
                return Sent.Count(s => s.Template == "gk_offer_v1");
            }
        }
    }

    private static StringContent Signed(object payload)
    {
        var json = System.Text.Json.JsonSerializer.Serialize(payload);
        var content = new StringContent(json, System.Text.Encoding.UTF8, "application/json");
        var hash = System.Security.Cryptography.HMACSHA256.HashData("test-app-secret"u8.ToArray(), System.Text.Encoding.UTF8.GetBytes(json));
        content.Headers.Add("X-Hub-Signature-256", "sha256=" + Convert.ToHexStringLower(hash));
        return content;
    }

    [Fact]
    public async Task Offers_go_only_to_who_agreed_once_a_day_and_stop_when_they_reply_STOP()
    {
        var meta = new FakeMeta();
        using var app = api.WithWebHostBuilder(b => b
            .UseSetting("Whatsapp:EmbeddedSignupConfigId", "cfg").UseSetting("Whatsapp:AppId", "app").UseSetting("Whatsapp:PublicAppUrl", "https://app.example.in/")
            .ConfigureTestServices(s => s.AddSingleton<IMetaSignup>(meta)));
        var (_, auth) = await api.SignUpAsync("Offer WA Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);

        var yes = Guid.CreateVersion7();
        var remindersOnly = Guid.CreateVersion7();
        var yesPhone = ApiFactory.NewPhone();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = yes, name = "Lata", phone = yesPhone })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = remindersOnly, name = "Ravi", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/customers/{yes}/offer-consent", new { given = true })).EnsureSuccessStatusCode();
        // Agreeing to reminders is not agreeing to offers.
        (await shop.PutAsJsonAsync($"/api/v1/customers/{remindersOnly}/reminder-consent", new { given = true })).EnsureSuccessStatusCode();

        var audience = await shop.GetJsonAsync<OfferAudienceDto>("/api/v1/offer-messages/audience");
        Assert.False(audience.Connected);
        Assert.Equal(1, audience.Agreed);
        Assert.Equal(Offers.CostLow, audience.CostLow);
        Assert.Contains(audience.Customers, c => c.Id == yes && c.Agreed);
        Assert.Contains(audience.Customers, c => c.Id == remindersOnly && !c.Agreed);

        // Not connected: tap-to-send links only.
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync("/api/v1/offer-messages/send", new { text = "Mangoes are in, ₹450 a dozen." })).StatusCode);
        var numberId = Random.Shared.NextInt64(10_000_000, 99_999_999).ToString();
        (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c", wabaId = "555", phoneNumberId = numberId })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/offer-messages/send", new { text = "Hi" })).StatusCode);
        var sent = await shop.PostJsonAsync("/api/v1/offer-messages/send", new { text = "Mangoes are in,\n\n₹450   a dozen." });
        sent.EnsureSuccessStatusCode();
        for (var i = 0; i < 50 && meta.Offers() < 1; i++)
        {
            await Task.Delay(100);
        }

        Assert.Equal(1, meta.Offers());
        var offer = meta.Sent.Single(s => s.Template == "gk_offer_v1");
        Assert.Equal(["Lata", "Offer WA Store", "Mangoes are in, ₹450 a dozen."], offer.Parameters);

        // One a day.
        Assert.Equal(HttpStatusCode.TooManyRequests, (await shop.PostJsonAsync("/api/v1/offer-messages/send", new { text = "Second offer today." })).StatusCode);

        // Lata replies STOP: offers end, with a record of where that came from.
        var webhook = new
        {
            entry = new[] { new { changes = new[] { new { value = new {
                metadata = new { phone_number_id = numberId },
                messages = new[] { new { from = "91" + yesPhone, id = "wamid.in" + Guid.NewGuid().ToString("N"), timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(), type = "text", text = new { body = "stop" } } },
            } } } } },
        };
        (await app.CreateClient().PostAsync("/api/v1/whatsapp/webhook", Signed(webhook))).EnsureSuccessStatusCode();
        audience = await shop.GetJsonAsync<OfferAudienceDto>("/api/v1/offer-messages/audience");
        Assert.Equal(0, audience.Agreed);
        Assert.False(audience.Customers.Single(c => c.Id == yes).Agreed);
    }

    private sealed class FakeEmail : GroceryKhata.Api.Identity.IEmailSender
    {
        public List<(string To, string Subject, string Body)> Sent { get; } = [];

        public Task SendAsync(string to, string subject, string body, CancellationToken ct)
        {
            lock (Sent)
            {
                Sent.Add((to, subject, body));
            }

            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task Offers_by_email_carry_a_signed_link_that_stops_them()
    {
        var mail = new FakeEmail();
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<GroceryKhata.Api.Identity.IEmailSender>(mail)));
        var (_, auth) = await api.SignUpAsync("Email Offer Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Asha Patel", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/customers/{customer}/details", new { email = "asha@example.in" })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/customers/{customer}/offer-consent", new { given = true })).EnsureSuccessStatusCode();
        Assert.Equal(1, (await shop.GetJsonAsync<OfferAudienceDto>("/api/v1/offer-messages/audience")).WithEmail);

        // Email only: no WhatsApp connection needed, and the app's address is needed for the link.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/offer-messages/send", new { text = "Diwali sweets 10% off.", whatsApp = false, email = true })).StatusCode);
        (await shop.PostJsonAsync("/api/v1/offer-messages/send", new { text = "Diwali sweets 10% off.", whatsApp = false, email = true, appUrl = "https://app.example.in/" })).EnsureSuccessStatusCode();
        for (var i = 0; i < 50 && mail.Sent.Count == 0; i++)
        {
            await Task.Delay(100);
        }

        var sent = Assert.Single(mail.Sent);
        Assert.Equal("asha@example.in", sent.To);
        Assert.Contains("Diwali sweets 10% off.", sent.Body);
        var link = System.Text.RegularExpressions.Regex.Match(sent.Body, @"#/stop/([0-9a-f-]{36})/([0-9a-f-]{36})\?t=([0-9a-f]{32})");
        Assert.True(link.Success, sent.Body);
        Assert.StartsWith("https://app.example.in/#/stop/", sent.Body[sent.Body.IndexOf("https://", StringComparison.Ordinal)..]);

        // The same day: no second offer, by any channel.
        Assert.Equal(HttpStatusCode.TooManyRequests, (await shop.PostJsonAsync("/api/v1/offer-messages/send", new { text = "Another one.", whatsApp = false, email = true, appUrl = "https://app.example.in/" })).StatusCode);

        // The link: a wrong token is refused; the right one shows the shop and stops offers.
        var anyone = app.CreateClient();
        var basePath = $"/api/v1/public/offers/{link.Groups[1].Value}/{link.Groups[2].Value}";
        Assert.Equal(HttpStatusCode.NotFound, (await anyone.GetAsync($"{basePath}?t={new string('0', 32)}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await anyone.PostAsync($"/api/v1/public/offers/{link.Groups[1].Value}/{Guid.NewGuid()}/stop?t={link.Groups[3].Value}", null)).StatusCode);
        var page = await anyone.GetJsonAsync<OfferStopDto>($"{basePath}?t={link.Groups[3].Value}");
        Assert.Equal(new OfferStopDto("Email Offer Store", "Asha", true), page);
        Assert.Equal(HttpStatusCode.NoContent, (await anyone.PostAsync($"{basePath}/stop?t={link.Groups[3].Value}", null)).StatusCode);
        Assert.False((await anyone.GetJsonAsync<OfferStopDto>($"{basePath}?t={link.Groups[3].Value}")).Agreed);
        Assert.Equal(0, (await shop.GetJsonAsync<OfferAudienceDto>("/api/v1/offer-messages/audience")).Agreed);
    }

    [Fact]
    public void Offer_text_becomes_one_clean_line()
    {
        Assert.Equal("Diwali sweets 10% off", Offers.Clean("  Diwali\nsweets\t 10% off  "));
        Assert.Equal("", Offers.Clean(null));
    }
}
