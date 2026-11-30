using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Shops;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>Report D3: a field agent's sign-up checked from its shop photos (never the owner's photo), with the code's facts first.</summary>
[Collection(ApiCollection.Name)]
public sealed class RegistrationAiCheckTests(ApiFactory api) : AgentTestBase(api)
{
    private sealed class PhotoModel : IAdminAiModel
    {
        public int PhotosSeen { get; private set; }
        public string? Input { get; private set; }
        public string Name => "fake-vision";

        public Task<string> AskAsync(string feature, string instructions, string schema, string input, CancellationToken ct) =>
            throw new InvalidOperationException("The photo check must send the photos.");

        public Task<string> AskWithPhotosAsync(string feature, string instructions, string schema, string input, IReadOnlyList<(string MediaType, string Base64)> photos, CancellationToken ct)
        {
            (PhotosSeen, Input) = (photos.Count, input);
            return Task.FromResult("""{"signboardName":"Gupta Kirana","nameMatches":"yes","looksLikeShop":"yes","concerns":[],"verdict":"fine"}""");
        }
    }

    [Fact]
    public async Task A_sign_up_is_checked_from_its_shop_photos_only()
    {
        var agent = await ApprovedAgentAsync();
        var registration = await SubmitAsync(agent, Form(ApiFactory.NewPhone(), "Gupta Kirana", 23.3441, 85.3096, "cash", null));
        var reviewer = await AdminAsync("approver");
        // The admin code is typed on this sign-in by the test client; the same sign-in then talks to the app with the stand-in model.
        (await reviewer.GetAsync("/api/v1/platform/registrations")).EnsureSuccessStatusCode();

        var model = new PhotoModel();
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IAdminAiModel>(model)));
        var admin = app.CreateDefaultClient(new AdminTestHandler());
        admin.DefaultRequestHeaders.Authorization = reviewer.DefaultRequestHeaders.Authorization;

        var response = await admin.PostJsonAsync($"/api/v1/platform/ai/registrations/{registration.Id}/check", new { });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var answer = await response.ReadAsync<AiAnswer>();
        Assert.Equal("fine", answer.Answer.GetProperty("verdict").GetString());
        Assert.True(model.PhotosSeen >= 1);
        Assert.Contains("\"samePhotoOnOtherSignUps\":", model.Input);
        Assert.DoesNotContain("owner", model.Input!.Replace("ownerName", "").ToLowerInvariant().Replace("photossent", ""), StringComparison.Ordinal);
    }
}
