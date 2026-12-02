using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

/// <summary>The owner sees who agreed to AI and can switch AI off for the whole shop.</summary>
public sealed class ShopAiPrivacyTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task The_owner_sees_who_agreed_and_switching_off_stops_every_ai_feature()
    {
        var (shop, _) = await api.SignUpAsync("Privacy Store");
        var view = await shop.GetJsonAsync<JsonElement>("/api/v1/shop/ai-privacy");
        Assert.False(view.GetProperty("off").GetBoolean());
        var me = view.GetProperty("people")[0];
        Assert.Equal(("Ramesh Sharma", JsonValueKind.Null), (me.GetProperty("name").GetString(), me.GetProperty("consentedAt").ValueKind));

        await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true });
        Assert.NotEqual(JsonValueKind.Null, (await shop.GetJsonAsync<JsonElement>("/api/v1/shop/ai-privacy")).GetProperty("people")[0].GetProperty("consentedAt").ValueKind);
        (await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "2 kilo aata" })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.NoContent, (await shop.PutJsonAsync("/api/v1/shop/ai-privacy", new { off = true })).StatusCode);
        var refused = await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "2 kilo aata" });
        Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
        Assert.True(JsonDocument.Parse(await refused.Content.ReadAsStringAsync()).RootElement.GetProperty("aiOff").GetBoolean());
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/shop/ask", new { question = "sales?" })).StatusCode);

        await shop.PutJsonAsync("/api/v1/shop/ai-privacy", new { off = false });
        (await shop.PostJsonAsync("/api/v1/sales/ai-list", new { text = "2 kilo aata" })).EnsureSuccessStatusCode();
    }
}
