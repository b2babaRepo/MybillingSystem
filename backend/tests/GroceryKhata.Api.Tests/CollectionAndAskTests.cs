using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>The khata collection helper and "Ask your shop", both part of the AI add-on.</summary>
public sealed class CollectionAndAskTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    [Fact]
    public void Ai_messages_are_kept_only_with_placeholders_and_no_figures()
    {
        Assert.True(CollectionAi.Safe("Hello {name}, ₹{amount} is due at {shop}."));
        Assert.False(CollectionAi.Safe("Hello {name}, ₹500 is due."));
        Assert.False(CollectionAi.Safe("Hello {name}, ₹{amount} due, pay in ३ days"));
        Assert.False(CollectionAi.Safe("Hello {name}, ₹{amount} due, pay at http://x"));
        Assert.False(CollectionAi.Safe("Hello, ₹{amount} is due."));
        var parsed = CollectionAi.ParseMessages("""{"messages":[{"index":1,"text":"Namaste {name}, ₹{amount} baaki hai."},{"index":0,"text":"pay 200"},{"index":9,"text":"{name} {amount} ok ok"}]}""", 2);
        Assert.Null(parsed[0]);
        Assert.NotNull(parsed[1]);
        Assert.True(CollectionAi.Score(1000, 60, 0) > CollectionAi.Score(1000, 60, 3));
        Assert.True(CollectionAi.Score(1000, 90, 0) > CollectionAi.Score(1000, 5, 0));
        Assert.Contains("{amount}", RuleReminderWriter.For(new DueFacts(0, 60, 0, false), "hi"));
    }

    [Fact]
    public async Task Ask_your_shop_answers_from_the_shops_figures_and_needs_the_add_on()
    {
        var helper = new FakeHelper();
        var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IShopHelper>(helper)));
        var (_, auth) = await api.SignUpAsync("Ask Shop Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        (await shop.PostJsonAsync("/api/v1/products", new { id = Guid.CreateVersion7(), name = "Aata", unit = "kg", sellingPrice = 42m })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/shop/ask", new { question = "who owes most?" })).StatusCode);
        await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true });
        var answer = await (await shop.PostJsonAsync("/api/v1/shop/ask", new { question = "who owes most?" })).ReadAsync<JsonElement>();
        Assert.Equal("fine", answer.GetProperty("answer").GetString());
        Assert.Contains("Items: 1", helper.Records);
        Assert.Contains("Customers owe", helper.Records);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/shop/ask", new { question = "" })).StatusCode);
    }

    private sealed class FakeHelper : IShopHelper
    {
        public string Records { get; private set; } = "";

        public Task<string> AskAsync(string question, string records, CancellationToken ct)
        {
            Records = records;
            return Task.FromResult("fine");
        }
    }
}
