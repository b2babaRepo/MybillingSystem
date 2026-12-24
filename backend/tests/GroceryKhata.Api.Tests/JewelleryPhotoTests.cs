using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A tagged piece's photo: added, served in both sizes, replaced, removed, and never another shop's to change.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryPhotoTests(ApiFactory api)
{
    // The smallest PNG: one pixel.
    private const string Pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    [Fact]
    public async Task A_piece_takes_a_photo_the_counter_shows_it_and_another_shop_cannot_touch_it()
    {
        var (owner, auth) = await api.SignUpGstAsync("Photo Jewellers");
        var ring = await (await owner.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Ruby ring", metal = "gold", purity = 916, gross = 4m })).ReadAsync<JewelleryPieceDto>();
        Assert.Null(ring.PhotoAt);
        var url = $"/api/v1/images/{auth.ShopId}/pieces/{ring.Id}";
        var anyone = api.CreateClient();
        Assert.Equal(HttpStatusCode.NotFound, (await anyone.GetAsync(url)).StatusCode);

        (await owner.PutJsonAsync($"/api/v1/jewellery/pieces/{ring.Id}/photo", new { dataUrl = Pixel, thumbDataUrl = Pixel })).EnsureSuccessStatusCode();
        Assert.NotNull((await owner.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces")).Single(p => p.Id == ring.Id).PhotoAt);
        foreach (var size in new[] { "", "?size=thumb" })
        {
            var photo = await anyone.GetAsync(url + size);
            Assert.Equal((HttpStatusCode.OK, "image/png"), (photo.StatusCode, photo.Content.Headers.ContentType!.MediaType));
        }

        // Editing the piece keeps its photo.
        var edited = await (await owner.PutJsonAsync($"/api/v1/jewellery/pieces/{ring.Id}", new { name = "Ruby ring, new", metal = "gold", purity = 916, gross = 4m })).ReadAsync<JewelleryPieceDto>();
        Assert.NotNull(edited.PhotoAt);

        // Not a picture, or not this shop's piece.
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutJsonAsync($"/api/v1/jewellery/pieces/{ring.Id}/photo", new { dataUrl = "data:image/png;base64,AAAA" })).StatusCode);
        var (other, _) = await api.SignUpGstAsync("Other Jewellers");
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutJsonAsync($"/api/v1/jewellery/pieces/{ring.Id}/photo", new { dataUrl = Pixel })).StatusCode);
        await other.DeleteAsync($"/api/v1/jewellery/pieces/{ring.Id}/photo");
        Assert.Equal(HttpStatusCode.OK, (await anyone.GetAsync(url)).StatusCode);

        // A piece with a photo can be removed; its photo goes too.
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/v1/jewellery/pieces/{ring.Id}/photo")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await anyone.GetAsync(url)).StatusCode);
        (await owner.PutJsonAsync($"/api/v1/jewellery/pieces/{ring.Id}/photo", new { dataUrl = Pixel })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/v1/jewellery/pieces/{ring.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await anyone.GetAsync(url)).StatusCode);
    }
}
