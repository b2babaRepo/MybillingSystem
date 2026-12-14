using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Ply and timber sold by size: 3 sheets of 8×4 billed as 96 sq ft, and the sheets kept by size as Marg's ply detail keeps them.</summary>
[Collection(ApiCollection.Name)]
public sealed class SheetSizeTests(ApiFactory api)
{
    [Theory]
    [InlineData(Unit.SqFt, 3, 8, 4.0, null, 96, "8×4")]
    [InlineData(Unit.SqFt, 2, 7.5, 3.5, null, 52.5, "7.5×3.5")]
    [InlineData(Unit.RunningFt, 10, 7, null, null, 70, "7 ft")]
    [InlineData(Unit.Cft, 6, 12, 6.0, 2.0, 6, "12′×6″×2″")]
    public void Sizes_come_to_the_quantity_in_the_unit(Unit unit, double pieces, double length, double? width, double? thick, double quantity, string label)
    {
        var size = new LineSize((decimal)pieces, (decimal)length, (decimal?)width, (decimal?)thick);
        var m = SheetSizes.Measure(unit, size, out var problem);
        Assert.Null(problem);
        Assert.Equal(label, m!.Value.Label);
        Assert.Equal((decimal)quantity, SheetSizes.Quantity(size.Pieces, m.Value.PerPiece));
        Assert.Equal(m.Value.PerPiece, SheetSizes.PerPiece(unit, label));
    }

    [Fact]
    public void A_sheet_without_a_width_or_a_piece_unit_is_refused()
    {
        Assert.Null(SheetSizes.Measure(Unit.SqFt, new LineSize(3, 8), out var p1));
        Assert.NotNull(p1);
        Assert.Null(SheetSizes.Measure(Unit.Piece, new LineSize(3, 8, 4), out var p2));
        Assert.NotNull(p2);
    }

    [Fact]
    public async Task Sheets_bought_and_sold_by_size_keep_their_count_by_size()
    {
        var shop = await SignUpAsync();
        var ply = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = ply, name = "Ply 18 mm BWP", unit = "sq_ft", sellingPrice = 95m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Century Depot" })).EnsureSuccessStatusCode();

        // 10 sheets of 8×4 and 5 of 7×4 = 320 + 140 = 460 sq ft.
        var purchase = Guid.CreateVersion7();
        var bought = await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = purchase, supplierId = supplier, billNo = "CD-1", paidAmount = 0m,
            lines = new object[]
            {
                new { productId = ply, quantity = 320m, unitCost = 70m, size = new { pieces = 10m, length = 8m, width = 4m } },
                new { productId = ply, quantity = 140m, unitCost = 70m, size = new { pieces = 5m, length = 7m, width = 4m } },
            },
        });
        Assert.True(bought.IsSuccessStatusCode, await bought.Content.ReadAsStringAsync());
        Assert.Equal(460m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{ply}")).Stock);
        Assert.Equal([("7×4", 5m), ("8×4", 10m)], await Sheets(shop, ply));

        // 3 sheets of 8×4 billed: 96 sq ft at the sq ft rate, and the bill keeps the size.
        var bill = Guid.CreateVersion7();
        var res = await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = bill, lines = new[] { new { productId = ply, quantity = 96m, unitPrice = 95m, size = new { pieces = 3m, length = 8m, width = 4m } } },
            paidAmount = 9120m, paymentMode = "cash",
        });
        Assert.True(res.IsSuccessStatusCode, await res.Content.ReadAsStringAsync());
        var saved = await res.ReadAsync<BillDto>();
        Assert.Equal(("8×4", (decimal?)3m), (saved.Lines[0].Size, saved.Lines[0].Pieces));
        Assert.Equal([("7×4", 5m), ("8×4", 7m)], await Sheets(shop, ply));

        // Cancelling the bill puts the sheets back.
        (await shop.PostJsonAsync($"/api/v1/bills/{bill}/cancel", new { reason = "Wrong size" })).EnsureSuccessStatusCode();
        Assert.Equal([("7×4", 5m), ("8×4", 10m)], await Sheets(shop, ply));

        // Cancelling the supplier bill takes its sheets out again.
        (await shop.PostJsonAsync($"/api/v1/suppliers/purchases/{purchase}/cancel", new { })).EnsureSuccessStatusCode();
        Assert.Empty(await Sheets(shop, ply));
    }

    [Fact]
    public async Task A_quantity_that_does_not_match_the_size_is_refused()
    {
        var shop = await SignUpAsync();
        var ply = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = ply, name = "Ply 12 mm MR", unit = "sq_ft", sellingPrice = 60m })).EnsureSuccessStatusCode();
        var res = await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), lines = new[] { new { productId = ply, quantity = 90m, unitPrice = 60m, size = new { pieces = 3m, length = 8m, width = 4m } } },
            paidAmount = 5400m, paymentMode = "cash",
        });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Timber_is_billed_in_cft_from_feet_and_inches()
    {
        var shop = await SignUpAsync();
        var teak = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = teak, name = "Teak plank", unit = "cft", sellingPrice = 4200m })).EnsureSuccessStatusCode();
        var res = await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), lines = new[] { new { productId = teak, quantity = 6m, unitPrice = 4200m, size = new { pieces = 6m, length = 12m, width = 6m, thickness = 2m } } },
            paidAmount = 25200m, paymentMode = "cash",
        });
        res.EnsureSuccessStatusCode();
        Assert.Equal("12′×6″×2″", (await res.ReadAsync<BillDto>()).Lines[0].Size);
    }

    [Fact]
    public async Task Round_logs_are_billed_in_cft_by_the_hoppus_rule()
    {
        // girth 48 in, 12 ft: (48 ÷ 4)² × 12 ÷ 144 = 12 cft a log; 2 logs = 24 cft.
        Assert.Equal(12m, SheetSizes.Hoppus(12, 48));
        var shop = await SignUpAsync();
        var log = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = log, name = "Sal log", unit = "cft", sellingPrice = 1500m })).EnsureSuccessStatusCode();
        var res = await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), lines = new[] { new { productId = log, quantity = 24m, unitPrice = 1500m, size = new { pieces = 2m, length = 12m, girth = 48m } } },
            paidAmount = 36000m, paymentMode = "cash",
        });
        Assert.True(res.IsSuccessStatusCode, await res.Content.ReadAsStringAsync());
        Assert.Equal("12′ G48″", (await res.ReadAsync<BillDto>()).Lines[0].Size);
        Assert.Equal(12m, SheetSizes.PerPiece(Unit.Cft, "12′ G48″"));
    }

    [Fact]
    public async Task The_owner_counts_a_size_on_the_shelf()
    {
        var shop = await SignUpAsync();
        var ply = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = ply, name = "Ply 6 mm", unit = "sq_ft", sellingPrice = 40m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/products/{ply}/sheets/count", new { size = "8×4", pieces = 12m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/products/{ply}/sheets/count", new { size = "8×4", pieces = 9m })).EnsureSuccessStatusCode();
        var rows = await shop.GetJsonAsync<List<SheetStockDto>>($"/api/v1/products/{ply}/sheets");
        Assert.Equal(("8×4", 9m, (decimal?)288m), (rows.Single().Size, rows.Single().Pieces, rows.Single().Measure));

        // The count moves the item's stock too: 12 sheets in (384 sq ft), then 3 missing (96 sq ft out), as count corrections.
        Assert.Equal(288m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{ply}")).Stock);
        var ledger = await shop.GetJsonAsync<ItemLedger>($"/api/v1/products/{ply}/ledger");
        Assert.Contains(ledger.Lines, l => l.Out == 96m);
    }

    private static async Task<List<(string, decimal)>> Sheets(HttpClient shop, Guid product) =>
        (await shop.GetJsonAsync<List<SheetStockDto>>($"/api/v1/products/{product}/sheets")).OrderBy(r => r.Size).Select(r => (r.Size, r.Pieces)).ToList();

    private async Task<HttpClient> SignUpAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = $"Ply {Guid.NewGuid():N}"[..30], fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "woodwork" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }
}
