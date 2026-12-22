using System.Net;
using System.Net.Http.Headers;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class LabelTests(ApiFactory api)
{
    private static object Roll(string name, decimal width = 33, int across = 3) => new { name, roll = true, width, height = 15m, across, gapX = 2m, left = 1m };

    [Fact]
    public async Task A_shop_keeps_its_own_label_sizes_by_name_and_no_other_shop_sees_them()
    {
        var shop = await SignUpAsync();
        var id = Guid.CreateVersion7();
        (await shop.PutJsonAsync($"/api/v1/label-sizes/{id}", Roll("My roll"))).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/label-sizes/{id}", Roll("Counter roll", 38, 2))).EnsureSuccessStatusCode(); // changed, not doubled
        var size = Assert.Single(await shop.GetJsonAsync<List<LabelSizeDto>>("/api/v1/label-sizes"));
        Assert.Equal(("Counter roll", 38m, 2, 1), (size.Name, size.Width, size.Across, size.Down));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/label-sizes/{Guid.CreateVersion7()}", Roll("counter ROLL"))).StatusCode);

        var other = await SignUpAsync();
        Assert.Empty(await other.GetJsonAsync<List<LabelSizeDto>>("/api/v1/label-sizes"));
        Assert.Equal(HttpStatusCode.NoContent, (await other.DeleteAsync($"/api/v1/label-sizes/{id}")).StatusCode);
        Assert.Single(await shop.GetJsonAsync<List<LabelSizeDto>>("/api/v1/label-sizes"));
        (await shop.DeleteAsync($"/api/v1/label-sizes/{id}")).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<LabelSizeDto>>("/api/v1/label-sizes"));
    }

    [Fact]
    public void Labels_must_fit_their_paper()
    {
        LabelSizeDto Size(bool roll, decimal w, decimal h, int across, int down = 1, decimal left = 0, decimal gapX = 0) => new(Guid.Empty, "x", roll, w, h, across, down, 0, left, gapX);
        Assert.Null(Labels.Problem(Size(true, 33, 15, 3, gapX: 2)));
        Assert.NotNull(Labels.Problem(Size(true, 50, 25, 3)));
        Assert.NotNull(Labels.Problem(Size(true, 20, 15, 5)));
        Assert.Null(Labels.Problem(Size(false, 48.5m, 25.4m, 4, 11, left: 8)));
        Assert.NotNull(Labels.Problem(Size(false, 48.5m, 25.4m, 5, 11)));
        Assert.NotNull(Labels.Problem(Size(false, 48.5m, 25.4m, 4, 12)));
        Assert.NotNull(Labels.Problem(Size(true, 33.25m, 15, 1)));
        Assert.NotNull(Labels.Problem(Size(true, 5, 15, 1)));
    }

    [Fact]
    public async Task A_print_is_kept_once_with_its_items_and_setup()
    {
        var shop = await SignUpAsync();
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Hammer", unit = "piece", sellingPrice = 320m })).EnsureSuccessStatusCode();
        var print = new { id = Guid.CreateVersion7(), design = "packed", paper = "My roll", lines = new[] { new { productId = item, name = "Hammer", count = 12 } }, setup = new { packedOn = "2026-12-22" } };
        (await shop.PostJsonAsync("/api/v1/label-prints", print)).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/label-prints", print)).EnsureSuccessStatusCode(); // sent twice: once

        var row = Assert.Single(await shop.GetJsonAsync<List<LabelPrintDto>>("/api/v1/label-prints"));
        Assert.Equal(("packed", "My roll", 12, "Test Owner"), (row.Design, row.Paper, row.Labels, row.By));
        Assert.Equal(new LabelPrintLine(item, "Hammer", 12), Assert.Single(row.Lines));
        Assert.Equal("2026-12-22", row.Setup.GetProperty("packedOn").GetString());

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/label-prints", new { id = Guid.CreateVersion7(), design = "poster", paper = "x", print.lines, print.setup })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/label-prints", new { id = Guid.CreateVersion7(), design = "price", paper = "x", lines = Array.Empty<object>(), print.setup })).StatusCode);
        Assert.Empty(await (await SignUpAsync()).GetJsonAsync<List<LabelPrintDto>>("/api/v1/label-prints"));
    }

    private async Task<HttpClient> SignUpAsync()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Label Shop", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type = "kirana" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return shop;
    }
}
