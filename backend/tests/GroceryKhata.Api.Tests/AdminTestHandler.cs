using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// Lets every test run with production's admin locks on (the admin code and a reason on every change), the way a
/// real admin would meet them: each admin change carries a reason, and when the server says an admin sign-in hasn't
/// typed its code, this sets up the authenticator (once per person) and types the code through the real endpoints,
/// then sends the request again. Tests of the locks themselves use their own clients.
/// </summary>
public sealed class AdminTestHandler(bool addReason = true) : DelegatingHandler
{
    private static readonly ConcurrentDictionary<string, byte[]> Keys = new();
    private static readonly ConcurrentDictionary<string, long> LastStep = new();
    private static readonly SemaphoreSlim OneAtATime = new(1, 1);

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
    {
        var path = request.RequestUri?.AbsolutePath ?? "";
        var admin = path.StartsWith("/api/v1/platform/", StringComparison.Ordinal) && !path.StartsWith("/api/v1/platform/two-step", StringComparison.Ordinal);
        if (addReason && admin && request.Method != HttpMethod.Get && !request.Headers.Contains("X-Admin-Reason"))
        {
            request.Headers.Add("X-Admin-Reason", "fix_mistake");
        }

        // Kept so the request can be sent again after the code is typed.
        var body = request.Content is null ? null : await request.Content.ReadAsByteArrayAsync(ct);
        var contentType = request.Content?.Headers.ContentType;
        var response = await base.SendAsync(request, ct);
        if (!admin || response.StatusCode != HttpStatusCode.Forbidden || request.Headers.Authorization is not { } auth || !await TypeCodeAsync(request, auth, ct))
        {
            return response;
        }

        var again = new HttpRequestMessage(request.Method, request.RequestUri);
        foreach (var header in request.Headers) again.Headers.TryAddWithoutValidation(header.Key, header.Value);
        if (body is not null)
        {
            again.Content = new ByteArrayContent(body);
            again.Content.Headers.ContentType = contentType;
        }
        return await base.SendAsync(again, ct);
    }

    /// <summary>True when this was an admin sign-in without its code, and the code is now typed.</summary>
    private async Task<bool> TypeCodeAsync(HttpRequestMessage original, System.Net.Http.Headers.AuthenticationHeaderValue auth, CancellationToken ct)
    {
        var baseUri = new Uri(original.RequestUri!.GetLeftPart(UriPartial.Authority));
        async Task<HttpResponseMessage> Call(HttpMethod method, string path, object? json = null)
        {
            var message = new HttpRequestMessage(method, new Uri(baseUri, path)) { Content = json is null ? null : JsonContent.Create(json) };
            message.Headers.Authorization = auth;
            return await base.SendAsync(message, ct);
        }

        var status = await Call(HttpMethod.Get, "/api/v1/platform/two-step");
        if (!status.IsSuccessStatusCode)
        {
            return false; // not an admin at all
        }

        var state = await status.Content.ReadFromJsonAsync<JsonElement>(ct);
        if (state.GetProperty("verifiedUntil").ValueKind != JsonValueKind.Null)
        {
            return false; // already typed: the 403 is a real "not allowed"
        }

        var person = Subject(auth.Parameter!);
        await OneAtATime.WaitAsync(ct);
        try
        {
            if (!state.GetProperty("enrolled").GetBoolean() || !Keys.ContainsKey(person))
            {
                var setup = await Call(HttpMethod.Post, "/api/v1/platform/two-step/setup", new { });
                if (!setup.IsSuccessStatusCode)
                {
                    return false; // set up elsewhere (a test of the lock itself)
                }
                Keys[person] = FromBase32((await setup.Content.ReadFromJsonAsync<JsonElement>(ct)).GetProperty("secret").GetString()!);
                LastStep.TryRemove(person, out _);
            }

            // A code can't be used twice: take the next unused 30-second step in the window the server accepts, or wait.
            while (true)
            {
                var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30;
                var step = Math.Max(now - 1, LastStep.TryGetValue(person, out var last) ? last + 1 : now - 1);
                if (step > now + 1)
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), ct);
                    continue;
                }

                var verify = await Call(HttpMethod.Post, "/api/v1/platform/two-step/verify", new { code = Code(Keys[person], step) });
                LastStep[person] = step;
                if (verify.IsSuccessStatusCode)
                {
                    return true;
                }
                if (verify.StatusCode == HttpStatusCode.TooManyRequests)
                {
                    return false;
                }
            }
        }
        finally
        {
            OneAtATime.Release();
        }
    }

    private static string Subject(string token)
    {
        var payload = token.Split('.')[1].Replace('-', '+').Replace('_', '/');
        payload = payload.PadRight(payload.Length + (4 - payload.Length % 4) % 4, '=');
        return JsonDocument.Parse(Convert.FromBase64String(payload)).RootElement.GetProperty("sub").GetString()!;
    }

    public static string Code(byte[] key, long step)
    {
        var counter = BitConverter.GetBytes(step);
        if (BitConverter.IsLittleEndian) Array.Reverse(counter);
        var hash = HMACSHA1.HashData(key, counter);
        var o = hash[^1] & 0x0f;
        var n = ((hash[o] & 0x7f) << 24) | (hash[o + 1] << 16) | (hash[o + 2] << 8) | hash[o + 3];
        return (n % 1_000_000).ToString("D6");
    }

    public static byte[] FromBase32(string text)
    {
        const string alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
        var bytes = new List<byte>();
        int buffer = 0, bits = 0;
        foreach (var c in text)
        {
            buffer = (buffer << 5) | alphabet.IndexOf(c);
            bits += 5;
            if (bits >= 8)
            {
                bytes.Add((byte)(buffer >> (bits - 8)));
                bits -= 8;
            }
        }
        return bytes.ToArray();
    }
}
