using System.Net;
using System.Net.Http.Headers;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class TagPhotoTests(ApiFactory api)
{
    [Fact]
    public void A_tag_reading_keeps_only_sane_values()
    {
        var guess = ClaudeTagReader.Parse("""
            { "name": "Jeans  Slim Fit", "brand": "Killer", "size": "32", "colour": "Light Indigo", "mrp": 3699.004,
              "barcode": "8 909622 382919", "netQuantity": "1 unit", "details": "Style 91819-SLM · Batch KLOS32860 · Length 78.5 cm" }
            """);
        Assert.Equal(("Jeans Slim Fit", "Killer", "32", "Light Indigo", 3699m, "8909622382919"), (guess.Name, guess.Brand, guess.Size, guess.Colour, guess.Mrp, guess.Barcode));
        Assert.Equal("Style 91819-SLM · Batch KLOS32860 · Length 78.5 cm", guess.Details);

        // A misread: a 13-digit code whose last digit doesn't check out, a price that isn't one, blank text.
        var bad = ClaudeTagReader.Parse("""
            { "name": " ", "brand": null, "size": null, "colour": null, "mrp": -5, "barcode": "8909622382918", "netQuantity": null, "details": null }
            """);
        Assert.Equal(((string?)null, (decimal?)null, (string?)null), (bad.Name, bad.Mrp, bad.Barcode));

        // A short or lettered code printed on a tag is kept as it is.
        Assert.Equal("85883", ClaudeTagReader.Parse("""{ "name": "Girls dress", "brand": null, "size": null, "colour": null, "mrp": 920, "barcode": "85883", "netQuantity": null, "details": null }""").Barcode);
    }

    [Fact]
    public async Task Each_shop_counts_its_own_tag_photos_a_month()
    {
        var (one, two) = (await ShopIdAsync(), await ShopIdAsync());
        using var scope = api.Services.CreateScope();
        async Task<int> Count(Guid shop, string month)
        {
            var db = scope.ServiceProvider.GetRequiredService<Persistence.AppDbContext>();
            await using var tx = await db.Database.BeginTransactionAsync();
            await db.Database.ExecuteSqlAsync($"SELECT set_config('app.shop_id', {shop.ToString()}, true)");
            var reads = await TagPhotos.CountAsync(db, shop, month, default);
            await tx.CommitAsync();
            return reads;
        }

        Assert.Equal((1, 2, 1, 1), (await Count(one, "2026-12"), await Count(one, "2026-12"), await Count(two, "2026-12"), await Count(one, "2027-01")));
    }

    [Fact]
    public async Task Reading_a_tag_needs_AI_consent_and_a_photo()
    {
        var shop = await SignUpAsync();
        var photo = new { imageDataUrl = "data:image/png;base64,iVBORw0KGgo=" };
        // Off for every shop until the platform turns it on.
        Assert.Equal(new TagPhotoStatus(false, null), await shop.GetJsonAsync<TagPhotoStatus>("/api/v1/products/read-tag"));
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/products/read-tag", photo)).StatusCode);
        await using (var scope = api.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<Persistence.AppDbContext>();
            var id = (await shop.GetJsonAsync<GroceryKhata.Api.Shops.ShopSettingsDto>("/api/v1/shop")).Slug;
            await db.Shops.Where(s => s.Slug == id).ExecuteUpdateAsync(s => s.SetProperty(x => x.TagPhotos, true));
        }

        Assert.True((await shop.GetJsonAsync<TagPhotoStatus>("/api/v1/products/read-tag")).Allowed);
        // On, but this person hasn't agreed to AI reading yet.
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/products/read-tag", photo)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true })).StatusCode);
        // The test server has no AI key: the shop is told to type the details instead.
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await shop.PostJsonAsync("/api/v1/products/read-tag", photo)).StatusCode);
    }

    private async Task<Guid> ShopIdAsync()
    {
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Tag Shop", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type = "clothes" })).ReadAsync<AuthResponse>();
        return auth.ShopId!.Value;
    }

    private async Task<HttpClient> SignUpAsync()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Tag Shop", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type = "clothes" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return shop;
    }
}
