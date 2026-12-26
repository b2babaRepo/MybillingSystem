using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Planner;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace GroceryKhata.Api.Tests;

/// <summary>Bills, receipts and morning reminders sent by themselves from the shop's own WhatsApp number.</summary>
[Collection(ApiCollection.Name)]
public sealed class AutoWhatsAppTests(ApiFactory api)
{
    private sealed class FakeMeta : IMetaSignup
    {
        public List<(string To, string Template)> Sent { get; } = [];
        public List<(string To, string Text)> Texts { get; } = [];

        /// <summary>Templates Meta "hasn't approved": sending one fails like Meta does.</summary>
        public Func<string, bool> Refuse { get; set; } = _ => false;
        private int n;

        public Task<string> ExchangeCodeAsync(string code, CancellationToken ct) => Task.FromResult("TOKEN");
        public Task SubscribeAppAsync(string wabaId, string token, CancellationToken ct) => Task.CompletedTask;
        public Task RegisterPhoneAsync(string phoneNumberId, string pin, string token, CancellationToken ct) => Task.CompletedTask;
        public Task<WhatsAppPhoneInfo> PhoneAsync(string phoneNumberId, string token, CancellationToken ct) => Task.FromResult(new WhatsAppPhoneInfo("+91 90000 22222", "Auto Kirana", "GREEN"));
        public Task<IReadOnlyList<string>> PermissionsAsync(string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<string>>([]);

        public Task<IReadOnlyList<WhatsAppAccountNumber>> NumbersAsync(string wabaId, string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<WhatsAppAccountNumber>>([]);

        public Task<string> SendTemplateAsync(string phoneNumberId, string token, string to, string template, string language, IReadOnlyList<string> parameters, string? buttonSuffix, CancellationToken ct)
        {
            if (Refuse(template))
            {
                throw new HttpRequestException("Template not approved");
            }

            lock (Sent)
            {
                Sent.Add((to, template));
            }

            return Task.FromResult($"wamid.auto{Interlocked.Increment(ref n)}");
        }

        public Task<string> SendTextAsync(string phoneNumberId, string token, string to, string text, CancellationToken ct) => Task.FromResult("wamid.text");
        public Task<IReadOnlyList<WaTemplateStatus>> TemplatesAsync(string wabaId, string token, CancellationToken ct) => Task.FromResult<IReadOnlyList<WaTemplateStatus>>([]);
        public Task CreateTemplateAsync(string wabaId, string token, WaTemplateDef template, string buttonBase, CancellationToken ct) => Task.CompletedTask;

        public int Count(string template)
        {
            lock (Sent)
            {
                return Sent.Count(s => s.Template == template);
            }
        }
    }

    /// <summary>The worker sends a moment after the save: wait for it, or give up after a few seconds.</summary>
    private static async Task<int> WaitForAsync(FakeMeta meta, string template, int expected)
    {
        for (var i = 0; i < 50 && meta.Count(template) < expected; i++)
        {
            await Task.Delay(100);
        }

        return meta.Count(template);
    }

    [Fact]
    public async Task Bills_and_receipts_go_by_themselves_only_when_switched_on_and_only_to_customers_who_agreed()
    {
        var meta = new FakeMeta();
        using var app = api.WithWebHostBuilder(b => b
            .UseSetting("Whatsapp:EmbeddedSignupConfigId", "cfg").UseSetting("Whatsapp:AppId", "app").UseSetting("Whatsapp:PublicAppUrl", "https://app.example.in/")
            .ConfigureTestServices(s => s.AddSingleton<IMetaSignup>(meta)));
        var (_, auth) = await api.SignUpAsync("Auto WA Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);

        // Not connected: everything is off and can't be switched on.
        Assert.Equal(new AutoWhatsAppSettings(false, false, false), await shop.GetJsonAsync<AutoWhatsAppSettings>("/api/v1/whatsapp/business/auto"));
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PutJsonAsync("/api/v1/whatsapp/business/auto", new { autoBill = true, autoReceipt = true, autoReminders = true })).StatusCode);
        var numberId = Random.Shared.NextInt64(10_000_000, 99_999_999).ToString();
        (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c", wabaId = "888", phoneNumberId = numberId })).EnsureSuccessStatusCode();

        var agreed = Guid.CreateVersion7();
        var notAgreed = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = agreed, name = "Meena", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = notAgreed, name = "Sunil", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/customers/{agreed}/reminder-consent", new { given = true })).EnsureSuccessStatusCode();
        object Bill(Guid id, Guid customer) => new { id, customerId = customer, lines = new[] { new { name = "Atta", quantity = 2m, unitPrice = 250m } }, paidAmount = 100m, paymentMode = "cash" };

        // Switched off: a saved bill sends nothing.
        (await shop.PostJsonAsync("/api/v1/bills", Bill(Guid.CreateVersion7(), agreed))).EnsureSuccessStatusCode();
        await Task.Delay(500);
        Assert.Equal(0, meta.Count("gk_bill_v1"));

        // Switched on: the agreed customer's bill goes once (a retried save doesn't send it again); the other's never.
        (await shop.PutJsonAsync("/api/v1/whatsapp/business/auto", new { autoBill = true, autoReceipt = true, autoReminders = false })).EnsureSuccessStatusCode();
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", Bill(bill, agreed))).EnsureSuccessStatusCode();
        await shop.PostJsonAsync("/api/v1/bills", Bill(bill, agreed));
        (await shop.PostJsonAsync("/api/v1/bills", Bill(Guid.CreateVersion7(), notAgreed))).EnsureSuccessStatusCode();
        Assert.Equal(1, await WaitForAsync(meta, "gk_bill_v1", 1));
        await Task.Delay(500);
        Assert.Equal(1, meta.Count("gk_bill_v1"));

        // A khata payment sends a receipt; udhaar sends nothing.
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = agreed, type = "credit", amount = 60m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = agreed, type = "payment", amount = 200m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        Assert.Equal(1, await WaitForAsync(meta, "gk_payment_receipt_v1", 1));
        Assert.Equal(new AutoWhatsAppSettings(true, true, false), await shop.GetJsonAsync<AutoWhatsAppSettings>("/api/v1/whatsapp/business/auto"));
    }

    [Fact]
    public async Task Morning_reminders_go_to_who_owes_and_agreed_and_are_marked_reminded()
    {
        var meta = new FakeMeta();
        using var app = api.WithWebHostBuilder(b => b
            .UseSetting("Whatsapp:EmbeddedSignupConfigId", "cfg").UseSetting("Whatsapp:AppId", "app").UseSetting("Whatsapp:PublicAppUrl", "https://app.example.in/")
            .ConfigureTestServices(s => s.AddSingleton<IMetaSignup>(meta)));
        var (_, auth) = await api.SignUpAsync("Morning WA Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var numberId = Random.Shared.NextInt64(10_000_000, 99_999_999).ToString();
        (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c", wabaId = "999", phoneNumberId = numberId })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync("/api/v1/whatsapp/business/auto", new { autoBill = false, autoReceipt = false, autoReminders = true })).EnsureSuccessStatusCode();

        var owes = Guid.CreateVersion7();
        var silent = Guid.CreateVersion7();
        foreach (var (id, name) in new[] { (owes, "Kavita"), (silent, "Mohan") })
        {
            (await shop.PostJsonAsync("/api/v1/customers", new { id, name, phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
            (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = id, type = "credit", amount = 500m, occurredAt = DateTimeOffset.UtcNow.AddDays(-20) })).EnsureSuccessStatusCode();
        }

        (await shop.PutAsJsonAsync($"/api/v1/customers/{owes}/reminder-consent", new { given = true })).EnsureSuccessStatusCode();

        var morning = app.Services.GetServices<IHostedService>().OfType<MorningWhatsAppReminders>().Single();
        Assert.Equal(1, await morning.RunShopAsync(auth.ShopId!.Value, CancellationToken.None));
        Assert.Equal(1, meta.Count("gk_payment_reminder_v1"));

        // Reminded today: the next run doesn't send it again.
        Assert.Equal(0, await morning.RunShopAsync(auth.ShopId!.Value, CancellationToken.None));
        Assert.Equal(1, meta.Count("gk_payment_reminder_v1"));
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
    public async Task Messages_go_in_the_chosen_language_fall_back_to_English_and_the_inbox_knows_WhatsApp_numbers()
    {
        var meta = new FakeMeta();
        using var app = api.WithWebHostBuilder(b => b
            .UseSetting("Whatsapp:EmbeddedSignupConfigId", "cfg").UseSetting("Whatsapp:AppId", "app").UseSetting("Whatsapp:PublicAppUrl", "https://app.example.in/")
            .ConfigureTestServices(s => s.AddSingleton<IMetaSignup>(meta)));
        var (_, auth) = await api.SignUpAsync("Language WA Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var numberId = Random.Shared.NextInt64(10_000_000, 99_999_999).ToString();
        (await shop.PostJsonAsync("/api/v1/whatsapp/business/connect", new { code = "c", wabaId = "444", phoneNumberId = numberId })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync("/api/v1/whatsapp/business/auto", new { autoBill = false, autoReceipt = false, autoReminders = false, messageLanguage = "fr" })).StatusCode);
        (await shop.PutJsonAsync("/api/v1/whatsapp/business/auto", new { autoBill = false, autoReceipt = false, autoReminders = false, messageLanguage = "hi" })).EnsureSuccessStatusCode();
        Assert.Equal("hi", (await shop.GetJsonAsync<AutoWhatsAppSettings>("/api/v1/whatsapp/business/auto")).MessageLanguage);

        // A customer with a separate WhatsApp number and no language of their own: the shop's Hindi, to that number.
        var hindi = Guid.CreateVersion7();
        var waNumber = "9" + Random.Shared.NextInt64(100_000_000, 999_999_999).ToString("D9");
        (await shop.PostJsonAsync("/api/v1/customers", new { id = hindi, name = "Sita", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync($"/api/v1/customers/{hindi}/details", new { whatsApp = waNumber })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/whatsapp/business/send", new { kind = "statement", customerId = hindi })).EnsureSuccessStatusCode();
        Assert.Equal(("91" + waNumber, "gk_khata_statement_v1_hi"), meta.Sent[^1]);

        // Their own Gujarati, not approved at Meta yet: it goes in English, and the log shows the English text.
        (await shop.PutAsJsonAsync($"/api/v1/customers/{hindi}/details", new { whatsApp = waNumber, messageLanguage = "gu" })).EnsureSuccessStatusCode();
        meta.Refuse = name => name.EndsWith("_gu", StringComparison.Ordinal);
        var sent = await (await shop.PostJsonAsync("/api/v1/whatsapp/business/send", new { kind = "statement", customerId = hindi })).ReadAsync<WaMessageDto>();
        Assert.Equal("gk_khata_statement_v1", meta.Sent[^1].Template);
        Assert.StartsWith("Namaste Sita", sent.Body);

        // A message from that WhatsApp number shows under her name in the inbox.
        var webhook = new
        {
            entry = new[] { new { changes = new[] { new { value = new {
                messaging_product = "whatsapp", metadata = new { phone_number_id = numberId },
                messages = new[] { new { from = "91" + waNumber, id = "wamid.in" + Guid.NewGuid().ToString("N"), timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(), type = "text", text = new { body = "Thank you" } } },
            } } } } },
        };
        (await app.CreateClient().PostAsync("/api/v1/whatsapp/webhook", Signed(webhook))).EnsureSuccessStatusCode();
        var inbox = await shop.GetJsonAsync<List<WaConversationDto>>("/api/v1/whatsapp/inbox");
        var talk = Assert.Single(inbox, x => x.Phone == "91" + waNumber);
        Assert.Equal("Sita", talk.Name);
        Assert.Equal(hindi, talk.CustomerId);
    }

    [Fact]
    public void Every_translation_fills_the_same_blanks_as_English()
    {
        foreach (var t in WhatsAppShopMessages.Templates.Where(t => t.Language != "en"))
        {
            var english = WhatsAppShopMessages.Template(t.Key, "en");
            var blanks = (string body) => System.Text.RegularExpressions.Regex.Matches(body, @"\{\{(\d)\}\}").Select(m => m.Value).ToList();
            Assert.Equal(blanks(english.Body), blanks(t.Body));
            Assert.Equal(english.Category, t.Category);
            Assert.Equal(english.ButtonText is null, t.ButtonText is null);
        }
    }

    [Fact]
    public void Reminders_wait_for_ten_in_the_morning_india_time()
    {
        // 03:30 UTC is 09:00 in India: an hour to go. 05:30 UTC is 11:00: tomorrow at 10, 23 hours away.
        Assert.Equal(TimeSpan.FromHours(1), MorningWhatsAppReminders.Until(new DateTimeOffset(2026, 12, 14, 3, 30, 0, TimeSpan.Zero)));
        Assert.Equal(TimeSpan.FromHours(23), MorningWhatsAppReminders.Until(new DateTimeOffset(2026, 12, 14, 5, 30, 0, TimeSpan.Zero)));
    }
}
