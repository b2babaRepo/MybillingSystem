using System.Threading.Channels;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GroceryKhata.Api.Planner;

/// <summary>What the shop has switched on for sending by itself from its own WhatsApp number.</summary>
public sealed record AutoWhatsAppSettings(bool AutoBill, bool AutoReceipt, bool AutoReminders, string? MessageLanguage = null);

/// <summary>One message to send by itself: a "bill" (BillId), a "receipt" (EntryId) or an "offer" (CustomerId, Text), for one shop.</summary>
public sealed record AutoWhatsAppJob(Guid ShopId, string Kind, Guid? BillId, Guid? EntryId, Guid? CustomerId = null, string? Text = null, string? Link = null);

/// <summary>
/// Sending without anyone pressing a button, from the shop's own WhatsApp number (Meta's Cloud API, the shop's approved
/// templates): a bill when it is saved, a receipt when a customer pays, and each morning's payment reminders. Each is a
/// switch the owner turns on. Only customers who agreed to WhatsApp messages get anything (the same consent the
/// Reminders page asks for), and a bill or receipt is never sent twice. Saving never waits for WhatsApp: jobs go on a
/// queue that a background worker sends.
/// </summary>
public static class AutoWhatsApp
{
    /// <summary>Morning reminders go out at this hour, India time: late enough not to wake anyone.</summary>
    public const int ReminderHour = 10;

    public static IServiceCollection AddAutoWhatsApp(this IServiceCollection services)
    {
        services.AddSingleton(Channel.CreateBounded<AutoWhatsAppJob>(new BoundedChannelOptions(5000) { FullMode = BoundedChannelFullMode.DropOldest }));
        services.AddHostedService<AutoWhatsAppWorker>();
        services.AddHostedService<MorningWhatsAppReminders>();
        return services;
    }

    public static IEndpointRouteBuilder MapAutoWhatsApp(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/whatsapp/business/auto").WithTags("WhatsApp").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", async (AppDbContext db, CancellationToken ct) =>
            await db.ShopWhatsApps.AsNoTracking().Select(w => new AutoWhatsAppSettings(w.AutoBill, w.AutoReceipt, w.AutoReminders, w.MessageLanguage)).SingleOrDefaultAsync(ct) is { } s
                ? Results.Ok(s) : Results.Ok(new AutoWhatsAppSettings(false, false, false)));
        group.MapPut("", async (AutoWhatsAppSettings request, AppDbContext db, CancellationToken ct) =>
        {
            if (await db.ShopWhatsApps.SingleOrDefaultAsync(ct) is not { } row)
            {
                return Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "Connect the shop's WhatsApp number first.");
            }

            if (request.MessageLanguage is { } lang && !WhatsAppShopMessages.Languages.Contains(lang))
            {
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["MessageLanguage"] = ["Choose English, Hindi or Gujarati."] });
            }

            (row.AutoBill, row.AutoReceipt, row.AutoReminders, row.MessageLanguage) = (request.AutoBill, request.AutoReceipt, request.AutoReminders, request.MessageLanguage);
            await db.SaveChangesAsync(ct);
            return Results.Ok(request);
        });
        return app;
    }

    /// <summary>Puts a job on the queue; never throws, never waits. Called after a bill or payment is saved.</summary>
    public static void Queue(IServiceProvider services, AutoWhatsAppJob job) =>
        services.GetService<Channel<AutoWhatsAppJob>>()?.Writer.TryWrite(job);

    /// <summary>Sends one job in its shop's scope, if the shop wants it, the customer agreed and it wasn't sent before.</summary>
    internal static async Task SendAsync(IServiceProvider scoped, AutoWhatsAppJob job, CancellationToken ct)
    {
        scoped.GetRequiredService<TenantContext>().SetShop(job.ShopId);
        var db = scoped.GetRequiredService<AppDbContext>();
        if (job.Kind == "offer")
        {
            // Asked again at send time: a STOP that came in after the offer was queued still wins.
            if (await db.Customers.SingleOrDefaultAsync(c => c.Id == job.CustomerId && c.OfferConsentAt != null, ct) is { } customer)
            {
                var shopName = await db.Shops.AsNoTracking().Where(s => s.Id == job.ShopId).Select(s => s.Name).SingleAsync(ct);
                await WhatsAppShopMessages.SendOfferAsync(db, scoped, customer, shopName, job.Text ?? "", ct);
            }

            return;
        }

        if (job.Kind == "offer-email")
        {
            if (await db.Customers.AsNoTracking().SingleOrDefaultAsync(c => c.Id == job.CustomerId && c.OfferConsentAt != null && c.Email != null, ct) is { } customer)
            {
                var shopName = await db.Shops.AsNoTracking().Where(s => s.Id == job.ShopId).Select(s => s.Name).SingleAsync(ct);
                var body = $"Namaste {customer.Name},\n\n{job.Text}\n\n{shopName}\n\nDon't want offers from {shopName}? Stop them here: {job.Link}";
                await scoped.GetRequiredService<Identity.IEmailSender>().SendAsync(customer.Email!, $"{shopName}: offer", body, ct);
            }

            return;
        }

        if (await db.ShopWhatsApps.AsNoTracking().SingleOrDefaultAsync(ct) is not { } settings
            || (job.Kind == "bill" && !settings.AutoBill) || (job.Kind == "receipt" && !settings.AutoReceipt))
        {
            return;
        }

        var customerId = job.Kind == "bill"
            ? await db.Bills.AsNoTracking().Where(b => b.Id == job.BillId).Select(b => b.CustomerId).SingleOrDefaultAsync(ct)
            : await db.LedgerEntries.AsNoTracking().Where(e => e.Id == job.EntryId && e.Kind == LedgerEntryKind.Payment).Select(e => (Guid?)e.CustomerId).SingleOrDefaultAsync(ct);
        if (customerId is null || !await db.Customers.AsNoTracking().AnyAsync(c => c.Id == customerId && c.ReminderConsentAt != null, ct))
        {
            return;
        }

        var already = job.Kind == "bill"
            ? await db.ShopWhatsAppMessages.AnyAsync(m => m.Kind == "bill" && m.BillId == job.BillId && m.Status != "failed", ct)
            : await db.ShopWhatsAppMessages.AnyAsync(m => m.Kind == "receipt" && m.EntryId == job.EntryId && m.Status != "failed", ct);
        if (already)
        {
            return;
        }

        await SendTemplateAsync(scoped, db, job.ShopId, new WaSendRequest(job.Kind, job.BillId, customerId, job.EntryId), ct);
    }

    internal static Task<IResult> SendTemplateAsync(IServiceProvider scoped, AppDbContext db, Guid shopId, WaSendRequest request, CancellationToken ct) =>
        WhatsAppShopMessages.SendAsync(request, db, scoped.GetRequiredService<ITenantContext>(), scoped, scoped.GetRequiredService<IDataProtectionProvider>(),
            scoped.GetRequiredService<IOptions<BillingOptions>>(), scoped.GetRequiredService<TimeProvider>(), ct);
}

/// <summary>Sends queued bills and receipts one by one; a failure is logged with the message and the next one goes on.</summary>
public sealed class AutoWhatsAppWorker(Channel<AutoWhatsAppJob> queue, IServiceScopeFactory scopes, ILogger<AutoWhatsAppWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await AutoWhatsApp.SendAsync(scope.ServiceProvider, job, stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogWarning(e, "Automatic WhatsApp {Kind} failed for shop {ShopId}", job.Kind, job.ShopId);
            }
        }
    }
}

/// <summary>
/// Each morning at <see cref="AutoWhatsApp.ReminderHour"/> India time, every shop that switched it on sends the day's
/// ready payment reminders (the Reminders page's list: agreed to WhatsApp, owes money, not reminded this week, nothing
/// waiting to be matched) and marks each one reminded, so the page doesn't offer it again.
/// </summary>
public sealed class MorningWhatsAppReminders(IServiceScopeFactory scopes, TimeProvider clock, ILogger<MorningWhatsAppReminders> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(Until(clock.GetUtcNow()), clock, stoppingToken);
                await RunAsync(stoppingToken);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogError(e, "Morning WhatsApp reminders failed");
                await Task.Delay(TimeSpan.FromHours(1), clock, stoppingToken);
            }
        }
    }

    public static TimeSpan Until(DateTimeOffset now)
    {
        var india = now.ToOffset(IndiaTime.Offset);
        var next = new DateTimeOffset(india.Year, india.Month, india.Day, AutoWhatsApp.ReminderHour, 0, 0, india.Offset);
        return (next <= india ? next.AddDays(1) : next) - india;
    }

    public async Task RunAsync(CancellationToken ct)
    {
        List<Guid> shops;
        await using (var scope = scopes.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            shops = await db.ShopWhatsApps.IgnoreQueryFilters().AsNoTracking().Where(w => w.AutoReminders).Select(w => w.ShopId).ToListAsync(ct);
        }

        foreach (var shopId in shops)
        {
            try
            {
                await RunShopAsync(shopId, ct);
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                logger.LogWarning(e, "Morning WhatsApp reminders failed for shop {ShopId}", shopId);
            }
        }
    }

    /// <summary>One shop's reminders. Public for tests.</summary>
    public async Task<int> RunShopAsync(Guid shopId, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(shopId);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var owner = await db.Memberships.AsNoTracking().Where(m => m.ShopId == shopId && m.Role == ShopRole.Owner && m.IsActive).Select(m => (Guid?)m.UserId).FirstOrDefaultAsync(ct);
        if (owner is null)
        {
            return 0;
        }

        var sent = 0;
        foreach (var item in (await Reminders.TodayAsync(db, clock, ct)).Ready)
        {
            var result = await AutoWhatsApp.SendTemplateAsync(scope.ServiceProvider, db, shopId, new WaSendRequest("reminder", null, item.CustomerId), ct);
            if (result is not IStatusCodeHttpResult { StatusCode: 200 })
            {
                continue;
            }

            var now = clock.GetUtcNow();
            await db.Customers.Where(c => c.Id == item.CustomerId).ExecuteUpdateAsync(s => s.SetProperty(c => c.LastRemindedAt, now), ct);
            db.ReminderLogs.Add(new ReminderLog { CustomerId = item.CustomerId, Amount = item.Balance, UserId = owner.Value, SentAt = now });
            await db.SaveChangesAsync(ct);
            sent++;
        }

        return sent;
    }
}
