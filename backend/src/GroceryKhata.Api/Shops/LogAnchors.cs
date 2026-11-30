using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>
/// Proof that lives outside the server (report B2), and deploys in the record (B4).
/// Every night at 11:50 pm India time the admin log's newest entry number and fingerprint are emailed to every admin:
/// once a fingerprint is in someone's inbox, nobody on the server can quietly rewrite anything before it.
/// And each new release (App:Release, the git commit) is written to the log at start-up, and the admins are told.
/// </summary>
public sealed class LogAnchors(IServiceScopeFactory scopes, TimeProvider clock, IConfiguration configuration, ILogger<LogAnchors> logger) : BackgroundService
{
    /// <summary>The log's "system" actor: deploys and the nightly fingerprint (no person).</summary>
    public static readonly Guid System = Guid.Empty;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await RecordReleaseAsync(stoppingToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Could not record the release in the admin log");
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            var india = clock.GetUtcNow().ToOffset(IndiaTime.Offset);
            var next = new DateTimeOffset(india.Year, india.Month, india.Day, 23, 50, 0, india.Offset);
            if (next <= india) next = next.AddDays(1);
            try
            {
                await Task.Delay(next - india, clock, stoppingToken);
                await SendFingerprintAsync(stoppingToken);
                await ClearOldAiTextAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "The nightly admin-log fingerprint could not be sent");
            }
        }
    }

    /// <summary>A release not seen before: one "DEPLOY" row (and so an alert to every admin).</summary>
    public async Task RecordReleaseAsync(CancellationToken ct)
    {
        var release = configuration["App:Release"];
        if (string.IsNullOrWhiteSpace(release) || release == "latest")
        {
            return;
        }

        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var last = await db.PlatformActivities.AsNoTracking().Where(a => a.Outcome == "deploy").OrderByDescending(a => a.Seq).Select(a => a.Action).FirstOrDefaultAsync(ct);
        if (last == $"DEPLOY {release}")
        {
            return;
        }

        await PlatformActivityLog.RecordSecurityAsync(scopes, System, $"DEPLOY {release}", new { release, previous = last?.Replace("DEPLOY ", "") }, ct, outcome: "deploy");
    }

    /// <summary>The AI helper's texts are kept 30 days; the fingerprints (and the log rows) stay.</summary>
    public async Task ClearOldAiTextAsync(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var cutoff = clock.GetUtcNow().AddDays(-30);
        await db.AiRuns.Where(r => r.CreatedAt < cutoff && (r.Input != null || r.Output != null))
            .ExecuteUpdateAsync(x => x.SetProperty(r => r.Input, (string?)null).SetProperty(r => r.Output, (string?)null), ct);
    }

    /// <summary>The newest entry's number and fingerprint, emailed to every admin with a verified email.</summary>
    public async Task SendFingerprintAsync(CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var head = await db.PlatformActivities.AsNoTracking().OrderByDescending(a => a.Seq).Select(a => new { a.Seq, a.Hash, a.CreatedAt }).FirstOrDefaultAsync(ct);
        if (head is null)
        {
            return;
        }

        await AdminAlerts.SendToAdminsAsync(scope.ServiceProvider, "Apna Kaarobar admin log fingerprint",
            $"Admin log at {clock.GetUtcNow().ToOffset(IndiaTime.Offset):dd MMM yyyy HH:mm} India time:\nNewest entry: #{head.Seq}\nFingerprint: {head.Hash}\n\n" +
            "Keep this email. If the log is ever questioned, Admin activity > Check the log must still show entry #" + head.Seq + " with this same fingerprint.");
    }
}
