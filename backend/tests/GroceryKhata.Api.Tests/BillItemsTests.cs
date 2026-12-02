using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// New items from a read supplier bill: unknown lines come back with a suggestion (from the common list when it is
/// there), the owner adds the ones they want with their own price, and the supplier's words are remembered.
/// </summary>
public sealed class BillItemsTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private static readonly DateOnly Today = new(2026, 12, 2);

    /// <summary>The quick read misses the rates, so the careful one is asked; both are counted.</summary>
    private sealed class FakeReader : IInvoiceReader
    {
        public int Quick;
        public int Careful;

        public Task<InvoiceGuess> ReadAsync(string mediaType, string base64, bool medical, bool careful, CancellationToken ct)
        {
            if (careful) Careful++; else Quick++;
            return Task.FromResult(new InvoiceGuess("Sharma Traders", "S-1", 448.4m,
                [new InvoiceLineGuess("ACC CEMENT 50 KG", null, null, null, 1m, 0m, careful ? 380m : null, 0m, 18m, "2523", Unit.Bag)]));
        }
    }

    [Fact]
    public void Unknown_lines_are_suggested_from_the_common_list_and_old_gst_is_flagged()
    {
        MasterPick[] master = [new(7, "Dolo 650 Tablet", "Fever and pain", Unit.Strip, 5m, "30049099"), new(8, "Crocin Advance", "Fever and pain", Unit.Strip, 5m, null)];
        var guess = new InvoiceGuess("Shree Pharma", "B-1", null,
        [
            new InvoiceLineGuess("DOLO-650 TAB 15'S", "B1", "2028-01", 34m, 10, 0, 25m, 0, 12),
            new InvoiceLineGuess("NEW SYRUP 100ML", "B2", "2028-01", 90m, 5, 0, 60m, 0, 5, "3004", Unit.Bottle),
        ]);
        var draft = InvoicePhotos.Draft(guess, [], [], Today, medical: true, master: master);

        var dolo = draft.Lines[0];
        Assert.Contains("oldGst", dolo.Problems);
        // 12% is gone since GST 2.0: the common list's 5% is suggested instead of the bill's old rate.
        Assert.Equal(new NewItemSuggestion("Dolo 650 Tablet", Unit.Strip, "Fever and pain", 5m, "30049099", 34m, 7, UnitsPerPack: 15, SellingPrice: 34m), dolo.NewItem);
        Assert.Equal(new NewItemSuggestion("New Syrup 100ml", Unit.Bottle, null, 5m, "3004", 90m, null, SellingPrice: 90m), draft.Lines[1].NewItem);
    }

    [Fact]
    public void A_remembered_line_matches_first_and_a_known_item_gets_no_suggestion()
    {
        var item = Guid.NewGuid();
        var guess = new InvoiceGuess("Sharma Traders", null, null, [new InvoiceLineGuess("Ultratech PPC 50kg", null, null, null, 10, 0, 370m, 0, 18)]);
        var remembered = new Dictionary<string, Guid> { [InvoicePhotos.Key("ULTRATECH PPC 50 KG")] = item };
        var line = InvoicePhotos.Draft(guess, [(item, "Cement (Ultratech)", null)], [], Today, medical: false, remembered: remembered).Lines.Single();
        Assert.Equal((item, "memory", null), (line.ProductId, line.Via, line.NewItem));
    }

    [Fact]
    public void An_unknown_line_lists_similar_items_so_the_owner_need_not_add_it_twice()
    {
        var white = (Guid.NewGuid(), "Apcolite Emulsion White 20L");
        var cement = (Guid.NewGuid(), "Cement");
        var similar = InvoicePhotos.Similar("APCOLITE EMULSION BRILLIANT WHITE 10L", [cement, white]);
        Assert.Equal([new SimilarItem(white.Item1, white.Item2)], similar);
        Assert.Empty(InvoicePhotos.Similar("10 KG", [cement, white]));
    }

    [Theory]
    [InlineData("DOLO 650 TAB 15'S", 15)]
    [InlineData("AZITHRAL 500 TAB 3S", 3)]
    [InlineData("PAN 40 TAB 10X10", 10)]
    [InlineData("CROCIN ADVANCE 1 x 20", 20)]
    [InlineData("Augmentin 625 strip of 6", 6)]
    [InlineData("BENADRYL SYP 100ML", null)]
    [InlineData("DOLO 650", null)]
    public void Tablets_per_strip_come_from_the_pack_on_the_bill(string name, int? tablets) => Assert.Equal(tablets, InvoicePhotos.TabletsPerStrip(name));

    [Fact]
    public void A_new_medicine_keeps_its_strip_size_and_schedule()
    {
        var line = new InvoiceLineGuess("TAXIM-O 200 TAB 10'S", "B9", "2028-03", 120m, 5, 0, 90m, 0, 5, null, Unit.Strip, DrugSchedule.H1);
        var s = InvoicePhotos.Suggest(line, [], medical: true);
        Assert.Equal((10, DrugSchedule.H1), (s.UnitsPerPack, s.Schedule));
        Assert.Equal((null, null), (InvoicePhotos.Suggest(line, [], medical: false).UnitsPerPack, InvoicePhotos.Suggest(line, [], medical: false).Schedule));
    }

    [Fact]
    public void A_garment_becomes_a_style_with_its_size_and_colour_and_gst_follows_the_piece_price()
    {
        var cheap = new InvoiceLineGuess("POLO T-SHIRT NAVY XL", null, null, 899m, 4, 0, 450m, 0, 5, "6109", Unit.Piece, null, "XL", "Navy");
        var s = InvoicePhotos.Suggest(cheap, [], medical: false, clothes: true);
        Assert.Equal(("Polo T-Shirt", "XL", "Navy", "Polo T-Shirt Navy XL", 5m), (s.StyleName, s.Size, s.Colour, s.Name, s.GstRate));

        // Over ₹2,500 a piece is 18%, whatever the bill printed.
        var dear = cheap with { Name = "WOOL BLAZER BLACK 40", Mrp = 4999m, GstRate = 5m, Size = "40", Colour = "Black" };
        Assert.Equal(("Wool Blazer", 18m), (InvoicePhotos.Suggest(dear, [], medical: false, clothes: true).StyleName, InvoicePhotos.Suggest(dear, [], medical: false, clothes: true).GstRate));

        // Not a clothes shop: no style, the bill's rate stays.
        Assert.Equal((null, 5m), (InvoicePhotos.Suggest(dear, [], medical: false).StyleName, InvoicePhotos.Suggest(dear, [], medical: false).GstRate));
    }

    [Fact]
    public void A_quick_read_with_missing_rates_or_a_wrong_total_asks_for_a_careful_one()
    {
        InvoiceLineGuess Line(decimal? rate) => new("X", null, null, null, 2, 0, rate, 0, 5);
        Assert.True(InvoicePhotos.NeedsCareful(new InvoiceGuess(null, null, null, [])));
        Assert.True(InvoicePhotos.NeedsCareful(new InvoiceGuess(null, null, null, [Line(null), Line(10)])));
        Assert.True(InvoicePhotos.NeedsCareful(new InvoiceGuess(null, null, 50m, [Line(10)])));
        Assert.False(InvoicePhotos.NeedsCareful(new InvoiceGuess(null, null, 21m, [Line(10)])));
    }

    [Fact]
    public async Task The_owner_adds_an_unknown_line_and_the_next_bill_from_that_supplier_matches_it()
    {
        var reader = new FakeReader();
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IInvoiceReader>(reader)));
        var (_, auth) = await api.SignUpAsync("Bill Items Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true })).StatusCode);
        var supplier = Guid.NewGuid();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Sharma Traders" })).EnsureSuccessStatusCode();
        var photo = new { imageDataUrl = "data:image/png;base64,iVBORw0KGgo=" };

        var first = await (await shop.PostJsonAsync("/api/v1/suppliers/purchases/photo", photo)).ReadAsync<JsonElement>();
        Assert.Equal((1, 1), (reader.Quick, reader.Careful));
        var line = first.GetProperty("lines")[0];
        Assert.Equal(JsonValueKind.Null, line.GetProperty("productId").ValueKind);
        Assert.Equal("bag", line.GetProperty("newItem").GetProperty("unit").GetString());

        var id = Guid.NewGuid();
        var body = new { supplierId = supplier, items = new[] { new { id, read = "ACC CEMENT 50 KG", name = "ACC Cement", unit = "bag", sellingPrice = 400m, gstRate = 18m, hsnCode = "2523" } } };
        var added = await (await shop.PostJsonAsync("/api/v1/suppliers/purchases/photo/new-items", body)).ReadAsync<JsonElement>();
        Assert.Equal(id, added.GetProperty("added")[0].GetProperty("id").GetGuid());
        // A repeated tap adds it once.
        await (await shop.PostJsonAsync("/api/v1/suppliers/purchases/photo/new-items", body)).ReadAsync<JsonElement>();
        var product = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{id}");
        Assert.Equal((400m, 18m), (product.GetProperty("sellingPrice").GetDecimal(), product.GetProperty("gstRate").GetDecimal()));

        var second = await (await shop.PostJsonAsync("/api/v1/suppliers/purchases/photo", photo)).ReadAsync<JsonElement>();
        var matched = second.GetProperty("lines")[0];
        Assert.Equal((id, "memory"), (matched.GetProperty("productId").GetGuid(), matched.GetProperty("via").GetString()));

        // A price is the owner's: a new item with none is refused, line by line.
        var bad = await (await shop.PostJsonAsync("/api/v1/suppliers/purchases/photo/new-items",
            new { supplierId = supplier, items = new[] { new { id = Guid.NewGuid(), read = "X", name = "Something", unit = "piece", sellingPrice = 0m } } })).ReadAsync<JsonElement>();
        Assert.Equal(0, bad.GetProperty("added").GetArrayLength());
        Assert.Single(bad.GetProperty("errors").EnumerateObject());
    }

    [Fact]
    public async Task Saving_a_read_bill_remembers_which_item_each_line_was()
    {
        var reader = new FakeReader();
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<IInvoiceReader>(reader)));
        var (_, auth) = await api.SignUpAsync("Bill Memory Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true });
        var supplier = Guid.NewGuid();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Sharma Traders" })).EnsureSuccessStatusCode();
        var product = Guid.NewGuid();
        (await shop.PostJsonAsync("/api/v1/products", new { id = product, name = "Grey cement bag", unit = "bag", sellingPrice = 400m })).EnsureSuccessStatusCode();

        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.NewGuid(), supplierId = supplier, billNo = "S-1", paidAmount = 0m,
            lines = new[] { new { productId = product, quantity = 1m, unitCost = 380m, gstRate = 18m, readName = "ACC CEMENT 50 KG" } },
        })).EnsureSuccessStatusCode();

        var read = await (await shop.PostJsonAsync("/api/v1/suppliers/purchases/photo", new { imageDataUrl = "data:image/png;base64,iVBORw0KGgo=" })).ReadAsync<JsonElement>();
        Assert.Equal(product, read.GetProperty("lines")[0].GetProperty("productId").GetGuid());
    }
}
