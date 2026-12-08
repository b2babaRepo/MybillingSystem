using System.Net;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class InfluencerTests(ApiFactory api)
{
    [Fact]
    public async Task A_plumber_is_an_influencer_and_token_cash_is_claimed_by_brand_not_taken_off_commission()
    {
        var shop = await SignUpAsync();
        var plumber = Guid.CreateVersion7();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/painters", new { id = Guid.CreateVersion7(), name = "Ghost", commissionPercent = 2m, kind = "astronaut" })).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await shop.PostJsonAsync("/api/v1/painters", new { id = plumber, name = "Sonu Plumber", commissionPercent = 2m, kind = "Plumber" })).StatusCode);
        Assert.Equal("plumber", Assert.Single(await shop.GetJsonAsync<List<PainterDto>>("/api/v1/painters")).Kind);

        // Nothing earned yet, but tokens can still be cashed: the company pays them back.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/painters/{plumber}/payouts", new { id = Guid.CreateVersion7(), amount = 100m })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/painters/{plumber}/payouts", new { id = Guid.CreateVersion7(), amount = 100m, tokenBrand = "Ashirvad", tokenCount = 0 })).StatusCode);
        (await shop.PostJsonAsync($"/api/v1/painters/{plumber}/payouts", new { id = Guid.CreateVersion7(), amount = 150m, tokenBrand = "Ashirvad", tokenCount = 15 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/painters/{plumber}/payouts", new { id = Guid.CreateVersion7(), amount = 50m, tokenBrand = "ashirvad", tokenCount = 5 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/painters/{plumber}/payouts", new { id = Guid.CreateVersion7(), amount = 80m, tokenBrand = "Supreme", tokenCount = 8 })).EnsureSuccessStatusCode();

        var row = Assert.Single(await shop.GetJsonAsync<List<PainterCommission>>("/api/v1/painters/commission"));
        Assert.Equal(("plumber", 0m, 0m, 280m), (row.Kind, row.PaidAllTime, row.Due, row.TokensPaidAllTime));
        var claims = await shop.GetJsonAsync<List<TokenClaimRow>>("/api/v1/painters/tokens");
        Assert.Equal([new TokenClaimRow("Ashirvad", 20, 200m, 2), new TokenClaimRow("Supreme", 8, 80m, 1)], claims);
    }

    private async Task<HttpClient> SignUpAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Pipe House", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "hardware" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }
}
