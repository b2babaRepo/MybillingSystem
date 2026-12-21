using System.Net.Http.Headers;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;

namespace GroceryKhata.Api.Tests;

/// <summary>Hardware and paint are one kind of shop, with the items of both.</summary>
[Collection(ApiCollection.Name)]
public sealed class HardwarePaintTests(ApiFactory api)
{
    [Fact]
    public void Paint_is_kept_as_hardware_once_and_both_lists_open()
    {
        var shop = new Shop { Name = "Rang Hardware", Slug = "x", Type = ShopType.Paint, ExtraTypes = ["paint", "electrical", "hardware"], RequestedTypes = ["paint"] };
        Assert.Equal(ShopType.Hardware, shop.Type);
        Assert.Equal(["hardware", "electrical"], shop.ExtraTypes);
        Assert.Equal(["hardware"], shop.RequestedTypes!);
        Assert.Equal(["hardware", "paint", "electrical"], ShopTypes.Lists(shop.Type, shop.ExtraTypes));
        Assert.Equal(["clothes"], ShopTypes.Lists(ShopType.Clothes, []));
    }

    [Theory]
    [InlineData("paint")] // an app not updated yet
    [InlineData("hardware")]
    public async Task A_shop_opened_as_either_gets_the_items_of_both(string type)
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Rang Hardware", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        Assert.Equal(ShopType.Hardware, (await shop.GetJsonAsync<ShopSettingsDto>("/api/v1/shop")).Type);
        Assert.Equal(["hardware", "paint"], (await shop.GetJsonAsync<List<MasterItemDto>>("/api/v1/master-items")).Select(m => m.Trade).Distinct().Order());
        (await shop.PostJsonAsync("/api/v1/products/starter", new { })).EnsureSuccessStatusCode();
        var items = await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products");
        Assert.Contains(items, p => p.Name == "Interior emulsion 1 L");
        Assert.Contains(items, p => p.Name == StarterItems.For(ShopType.Hardware)[0].Name);
    }
    [Theory]
    [InlineData("paint", Unit.Kg, "1|5|10|20? kg", "1 kg|5 kg|10 kg|20 kg")]
    [InlineData("paint", Unit.Litre, "0.2?|1|4", "0.2 L|1 L|4 L")]
    [InlineData("paint", Unit.Litre, "20 L(?)|40 L(?)", "20 L|40 L")]
    [InlineData("paint", Unit.Litre, "100 ml?|200 ml|1|20 L", "100 ml|200 ml|1 L|20 L")]
    [InlineData("kirana", Unit.Packet, "Rs 10|20|50", "Rs 10|20|50")]
    [InlineData("kirana", Unit.Piece, "1|3|6", "1|3|6")]
    [InlineData("kirana", Unit.Piece, "20|72 sheets", "20|72 sheets")]
    [InlineData("clothes", Unit.Piece, "28|30|32", "28|30|32")]
    public void Sizes_read_with_their_unit_and_no_question_marks(string trade, Unit unit, string typed, string read) =>
        Assert.Equal(read.Split('|'), MasterItems.SizesOf(new MasterItem { Trade = trade, Category = "x", Name = "x", Unit = unit, PackSizes = [.. typed.Split('|')] }));

    [Fact]
    public async Task Tins_picked_are_pieces_and_a_size_typed_the_old_way_still_picks()
    {
        var shop = await SignUpAsync();
        var putty = (await shop.GetJsonAsync<List<MasterItemDto>>("/api/v1/master-items")).Single(m => m.Name == "Berger Wall Putty");
        Assert.Equal(["1 kg", "5 kg", "10 kg", "20 kg"], putty.PackSizes);
        var bison = (await shop.GetJsonAsync<List<MasterItemDto>>("/api/v1/master-items")).Single(m => m.Name == "Bison Emulsion (interior)");
        (await shop.PostJsonAsync("/api/v1/products/from-master", new
        {
            ids = new[] { putty.Id, bison.Id },
            sizes = new Dictionary<string, string[]> { [putty.Id.ToString()] = ["20? kg", "5"], [bison.Id.ToString()] = ["4 L"] },
        })).EnsureSuccessStatusCode();
        var items = await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products");
        Assert.Equal(["Berger Wall Putty 20 kg", "Berger Wall Putty 5 kg", "Bison Emulsion (interior) 4 L"], items.Select(p => p.Name).Order(StringComparer.Ordinal));
        Assert.Equal(Unit.Piece, items.Single(p => p.Name.StartsWith("Bison")).Unit);
    }

    [Fact]
    public async Task Goods_that_come_back_earn_the_painter_nothing()
    {
        var shop = await SignUpAsync();
        var painter = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/painters", new { id = painter, name = "Raju", commissionPercent = 5m })).EnsureSuccessStatusCode();
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill, lines = new[] { new { name = "Screws", quantity = 2m, unitPrice = 1000m } }, paidAmount = 2000m, painterId = painter })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/bills/{bill}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Not needed", refundMode = "cash", lines = new[] { new { lineNo = 1, quantity = 1m } } })).EnsureSuccessStatusCode();

        var row = Assert.Single(await shop.GetJsonAsync<List<GroceryKhata.Api.Ledger.PainterCommission>>("/api/v1/painters/commission"));
        Assert.Equal((1, 1000m, 50m, 50m), (row.Bills, row.Sales, row.Commission, row.Due));
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/painters/{painter}/payouts", new { id = Guid.CreateVersion7(), amount = 51m })).StatusCode);
    }

    [Fact]
    public async Task A_colourant_in_bottles_comes_off_by_the_ml()
    {
        var shop = await SignUpAsync();
        async Task<Guid> Add(string name)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "piece", sellingPrice = 100m, openingStock = 10m })).EnsureSuccessStatusCode();
            return id;
        }
        var (tin, stainer) = (await Add("Emulsion 4 L"), await Add("Stainer 200 ml"));
        (await shop.PutJsonAsync("/api/v1/tint-recipes", new { shade = "7B23", parts = new[] { new { colourantId = stainer, perLitre = 5m } } })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = tin, name = "Emulsion 4 L · Shade 7B23", quantity = 1m, unitPrice = 100m } }, paidAmount = 100m })).EnsureSuccessStatusCode();
        // 5 ml a litre in 4 L is 20 ml: a tenth of a bottle.
        Assert.Equal(9.9m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{stainer}")).Stock);
    }

    private async Task<HttpClient> SignUpAsync()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Rang Hardware", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type = "hardware" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return shop;
    }
}
