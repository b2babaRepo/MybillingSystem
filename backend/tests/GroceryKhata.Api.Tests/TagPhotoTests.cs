using System.Net;
using System.Net.Http.Headers;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class TagPhotoTests(ApiFactory api)
{
    [Fact]
    public void A_tag_reading_keeps_only_sane_values()
    {
        var guess = ClaudeTagReader.Parse("""
            { "name": "Jeans  Slim Fit", "brand": "Killer", "size": "32", "colour": "Light Indigo", "mrp": 3699.004,
              "barcode": "8 909622 382918", "netQuantity": "1 unit", "details": "Style 91819-SLM · Batch KLOS32860 · Length 78.5 cm" }
            """);
        Assert.Equal(("Jeans Slim Fit", "Killer", "32", "Light Indigo", 3699m, "8909622382918"), (guess.Name, guess.Brand, guess.Size, guess.Colour, guess.Mrp, guess.Barcode));
        Assert.Equal("Style 91819-SLM · Batch KLOS32860 · Length 78.5 cm", guess.Details);

        // A misread: a 13-digit code whose last digit doesn't check out, a price that isn't one, blank text.
        var bad = ClaudeTagReader.Parse("""
            { "name": " ", "brand": null, "size": null, "colour": null, "mrp": -5, "barcode": "8909622382919", "netQuantity": null, "details": null }
            """);
        Assert.Equal(((string?)null, (decimal?)null, (string?)null), (bad.Name, bad.Mrp, bad.Barcode));

        // A short or lettered code printed on a tag is kept as it is.
        Assert.Equal("85883", ClaudeTagReader.Parse("""{ "name": "Girls dress", "brand": null, "size": null, "colour": null, "mrp": 920, "barcode": "85883", "netQuantity": null, "details": null }""").Barcode);
    }

    [Fact]
    public async Task Reading_a_tag_needs_AI_consent_and_a_photo()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Tag Shop", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type = "clothes" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var photo = new { imageDataUrl = "data:image/png;base64,iVBORw0KGgo=" };
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/products/read-tag", photo)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true })).StatusCode);
        // The test server has no AI key: the shop is told to type the details instead.
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await shop.PostJsonAsync("/api/v1/products/read-tag", photo)).StatusCode);
    }
}
