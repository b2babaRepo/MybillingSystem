using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

/// <summary>Customers ask a shop for an item it doesn't list; the shop sees it in its own box and adds it or turns it down.</summary>
public sealed class ItemRequestTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private const string Photo = "data:image/png;base64,iVBORw0KGgo=";

    [Fact]
    public async Task A_customer_asks_and_the_owner_sees_adds_and_closes_it()
    {
        var (shop, auth) = await api.SignUpAsync("Request Store");
        var slug = auth.Memberships.Single().ShopSlug;
        var guest = api.CreateClient();
        var phone = ApiFactory.NewPhone();

        Assert.Equal(HttpStatusCode.BadRequest, (await guest.PostJsonAsync($"/api/v1/store/{slug}/item-requests", new { phone })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await guest.PostJsonAsync($"/api/v1/store/{slug}/item-requests", new { phone = "12", note = "Maggi" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await guest.PostJsonAsync($"/api/v1/store/{slug}/item-requests", new { phone, note = "Maggi atta noodles", imageDataUrl = Photo })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await guest.PostJsonAsync("/api/v1/store/no-such-shop/item-requests", new { phone, note = "x" })).StatusCode);

        var open = await shop.GetJsonAsync<List<ItemRequestDto>>("/api/v1/item-requests");
        var request = Assert.Single(open);
        Assert.Equal(("Maggi atta noodles", true), (request.Note, request.HasPhoto));
        Assert.Equal(Photo, (await shop.GetJsonAsync<JsonElement>($"/api/v1/item-requests/{request.Id}/photo")).GetProperty("imageDataUrl").GetString());
        // Reading the photo is an AI call: it needs the owner's consent first.
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync($"/api/v1/item-requests/{request.Id}/read", new { })).StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync($"/api/v1/item-requests/{request.Id}/close", new { productId = (Guid?)null })).StatusCode);
        Assert.Empty(await shop.GetJsonAsync<List<ItemRequestDto>>("/api/v1/item-requests"));
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/item-requests/{request.Id}/photo")).StatusCode);
    }

    [Fact]
    public async Task One_number_can_have_only_a_few_open_requests_and_other_shops_never_see_them()
    {
        var (shop, auth) = await api.SignUpAsync("Request Limit Store");
        var (other, _) = await api.SignUpAsync("Other Request Store");
        var slug = auth.Memberships.Single().ShopSlug;
        var guest = api.CreateClient();
        var phone = ApiFactory.NewPhone();
        for (var i = 0; i < ItemRequests.MaxPerPhone; i++)
        {
            Assert.Equal(HttpStatusCode.NoContent, (await guest.PostJsonAsync($"/api/v1/store/{slug}/item-requests", new { phone, note = $"Item {i}" })).StatusCode);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, (await guest.PostJsonAsync($"/api/v1/store/{slug}/item-requests", new { phone, note = "One more" })).StatusCode);
        Assert.Equal(ItemRequests.MaxPerPhone, (await shop.GetJsonAsync<List<ItemRequestDto>>("/api/v1/item-requests")).Count);
        Assert.Empty(await other.GetJsonAsync<List<ItemRequestDto>>("/api/v1/item-requests"));
    }
}
