using System.IO.Compression;
using System.Net;
using System.Text;
using GroceryKhata.Helper.Core;

namespace GroceryKhata.Helper.Tests;

public sealed class CoreTests : IDisposable
{
    private readonly HelperPaths paths = new(Path.Combine(Path.GetTempPath(), "helper-tests", Guid.NewGuid().ToString("N")));

    public void Dispose()
    {
        if (Directory.Exists(paths.Root))
        {
            Directory.Delete(paths.Root, recursive: true);
        }
    }

    [Fact]
    public void A_portal_password_is_kept_locked_to_this_user_apart_from_the_helper_key_and_can_be_forgotten()
    {
        var store = new SecretStore(paths);
        var company = Guid.NewGuid();
        var password = SecretStore.PortalPasswordFor(company);
        store.Save(password, "Diversey@2026");
        store.Save(SecretStore.HelperKey, "gkh_abc");

        Assert.Equal("Diversey@2026", store.Read(password));
        Assert.Equal("gkh_abc", store.Read(SecretStore.HelperKey));
        Assert.Null(store.Read(SecretStore.PortalPasswordFor(Guid.NewGuid())));
        // On disk it is neither readable nor named after what it holds.
        foreach (var file in Directory.GetFiles(paths.Secrets))
        {
            var bytes = File.ReadAllBytes(file);
            Assert.DoesNotContain("Diversey@2026", Encoding.UTF8.GetString(bytes));
            Assert.DoesNotContain("Diversey@2026", Encoding.Unicode.GetString(bytes));
            Assert.DoesNotContain("password", Path.GetFileName(file));
        }

        // One file copied over another can't be read as it (each name has its own entropy).
        var keyFile = Directory.GetFiles(paths.Secrets).Single(f => f != PasswordFile());
        File.Copy(PasswordFile(), keyFile, overwrite: true);
        Assert.Null(store.Read(SecretStore.HelperKey));
        string PasswordFile()
        {
            var before = Directory.GetFiles(paths.Secrets).ToDictionary(f => f, File.ReadAllBytes);
            store.Save(password, "Diversey@2026");
            return Directory.GetFiles(paths.Secrets).Single(f => !before[f].SequenceEqual(File.ReadAllBytes(f)));
        }

        store.Forget(password);
        Assert.False(store.Has(password));
        Assert.Null(store.Read(password));
    }

    [Fact]
    public void The_log_takes_only_a_step_an_id_and_a_count_and_keeps_14_days()
    {
        var clock = new FixedClock(new DateTimeOffset(2026, 12, 4, 10, 0, 0, TimeSpan.Zero));
        var log = new HelperLog(paths, clock);
        var id = Guid.NewGuid();
        log.Write("sales.read", id, 14);
        Assert.Throws<ArgumentException>(() => log.Write("Hotel Sagar paid 4720"));
        Assert.Throws<ArgumentException>(() => log.Write(""));
        var line = File.ReadAllText(Path.Combine(paths.Logs, "2026-12-04.log")).Trim();
        Assert.Equal($"2026-12-04T10:00:00.0000000+00:00 sales.read id={id:N} n=14", line);

        File.WriteAllText(Path.Combine(paths.Logs, "2026-11-19.log"), "old");
        File.WriteAllText(Path.Combine(paths.Logs, "2026-11-20.log"), "kept");
        Assert.Equal(1, log.Prune());
        Assert.Equal(["2026-11-20.log", "2026-12-04.log"], Directory.GetFiles(paths.Logs).Select(f => Path.GetFileName(f)!).Order().ToArray());
    }

    [Fact]
    public void Diagnostics_hold_the_logs_and_never_the_settings_or_secrets()
    {
        new SecretStore(paths).Save(SecretStore.HelperKey, "gkh_secret");
        new HelperSettings { Shop = "Jagdish Enterprises" }.Save(paths);
        var log = new HelperLog(paths, TimeProvider.System);
        log.Write("start");
        var zip = Path.Combine(paths.Root, "d.zip");
        log.ExportDiagnostics(zip, "0.1.0");

        using var archive = ZipFile.OpenRead(zip);
        var names = archive.Entries.Select(e => e.FullName).ToList();
        Assert.Contains("about.txt", names);
        Assert.All(names, n => Assert.True(n == "about.txt" || n.StartsWith("logs/", StringComparison.Ordinal)));
        foreach (var entry in archive.Entries)
        {
            using var reader = new StreamReader(entry.Open());
            var text = reader.ReadToEnd();
            Assert.DoesNotContain("gkh_secret", text);
            Assert.DoesNotContain("Jagdish", text);
        }
    }

    [Fact]
    public void The_run_asks_in_plain_words_for_a_whole_month_up_to_today()
    {
        Assert.Equal("Report 14 bills for Nov 2026 to Diversey India?", RunPlan.Question(14, new DateOnly(2026, 11, 1), "Diversey India"));
        Assert.Equal("Report 1 bill for Dec 2026 to Diversey India?", RunPlan.Question(1, new DateOnly(2026, 12, 1), "Diversey India"));
        Assert.Equal((new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30)), RunPlan.Month(new DateOnly(2026, 11, 17), new DateOnly(2026, 12, 4)));
        Assert.Equal((new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 4)), RunPlan.Month(new DateOnly(2026, 12, 1), new DateOnly(2026, 12, 4)));
    }

    [Fact]
    public async Task The_server_gets_the_helper_key_and_a_refused_key_means_unlinked()
    {
        var seen = new List<HttpRequestMessage>();
        var handler = new Stub(request =>
        {
            seen.Add(request);
            return request.RequestUri!.AbsolutePath.EndsWith("/pair", StringComparison.Ordinal)
                ? Reply(HttpStatusCode.OK, """{"key":"gkh_1","shop":"Jagdish","device":"Office PC","canReport":true,"companies":[{"id":"6f1c2d8e-0000-0000-0000-000000000001","name":"Diversey India","portal":{"url":"https://x.example"}}]}""")
                : request.Headers.TryGetValues(HelperApi.KeyHeader, out var key) && key.Single() == "gkh_1"
                    ? Reply(HttpStatusCode.OK, """{"ready":[],"blocked":[]}""")
                    : Reply(HttpStatusCode.Unauthorized, "{}");
        });
        var api = new HelperApi(new HttpClient(handler) { BaseAddress = new Uri("https://app.example") });

        var paired = await api.PairAsync("ABCD2345", CancellationToken.None);
        Assert.Equal(("gkh_1", "Diversey India"), (paired.Key, paired.Companies.Single().Name));
        var company = paired.Companies.Single().Id;
        Assert.Empty((await api.SalesAsync("gkh_1", company, new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), CancellationToken.None)).Ready);
        Assert.Equal("/api/helper/v1/suppliers/" + company + "/portal-sales", seen[^1].RequestUri!.AbsolutePath);
        Assert.Equal("?from=2026-11-01&to=2026-11-30&status=pending", seen[^1].RequestUri!.Query);
        await Assert.ThrowsAsync<HelperUnlinkedException>(() => api.SalesAsync("gkh_old", company, new DateOnly(2026, 11, 1), new DateOnly(2026, 11, 30), CancellationToken.None));
    }

    private static HttpResponseMessage Reply(HttpStatusCode code, string json) => new(code) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private sealed class Stub(Func<HttpRequestMessage, HttpResponseMessage> answer) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) => Task.FromResult(answer(request));
    }

    private sealed class FixedClock(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }
}
