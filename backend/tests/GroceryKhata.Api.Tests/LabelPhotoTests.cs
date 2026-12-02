using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>A pack or label photo drafts a new item: the barcode is checked, GST comes from the common list, and an item the shop already has is pointed out.</summary>
public sealed class LabelPhotoTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private sealed class FakeReader(LabelGuess guess) : ILabelReader
    {
        public Task<LabelGuess> ReadAsync(string mediaType, string base64, CancellationToken ct) => Task.FromResult(guess);
    }

    [Fact]
    public void The_model_output_is_bounded_and_codes_are_digits_only()
    {
        var guess = ClaudeLabelReader.Parse("""{"name":"Tata Salt 1kg","brand":"Tata","unit":"packet","mrp":-5,"barcode":"8 904043 901015","hsn":"HSN 2501","isMedicine":false,"composition":null}""");
        Assert.Equal(new LabelGuess("Tata Salt 1kg", "Tata", Unit.Packet, null, "8904043901015", "2501", false, null), guess);
    }

    [Fact]
    public void A_wrong_check_digit_is_dropped_and_the_common_list_gives_gst()
    {
        MasterPick[] master = [new(3, "Dolo 650 Tablet", "Fever and pain", Unit.Strip, 5m, "30049099")];
        var draft = LabelPhotos.Draft(new LabelGuess("Dolo 650 Tablet 15s", "Micro Labs", Unit.Strip, 34m, "8901234567891", null, true, "Paracetamol 650 mg"), [], master);
        Assert.Null(draft.Barcode);
        Assert.Equal(("Dolo 650 Tablet", 5m, "30049099", 3, "Fever and pain"), (draft.Name, draft.GstRate, draft.HsnCode, draft.MasterItemId, draft.Category));
        Assert.Equal("Paracetamol 650 mg", draft.Composition);
    }

    [Fact]
    public void An_item_with_the_same_barcode_is_pointed_out()
    {
        var salt = Guid.NewGuid();
        var draft = LabelPhotos.Draft(new LabelGuess("Tata Salt 1kg", "Tata", Unit.Packet, 28m, "8904043901015", null, false, null),
            [(salt, "Namak (Tata)", ["8904043901015"])], []);
        Assert.True(draft.SameBarcode);
        Assert.Equal([new SimilarItem(salt, "Namak (Tata)")], draft.Existing);
    }

    [Fact]
    public async Task Reading_a_label_needs_consent_and_returns_a_draft()
    {
        var guess = new LabelGuess("Surf Excel Easy Wash 1kg", "Surf Excel", Unit.Packet, 140m, null, null, false, null);
        using var app = api.WithWebHostBuilder(b => b.ConfigureTestServices(s => s.AddSingleton<ILabelReader>(new FakeReader(guess))));
        var (_, auth) = await api.SignUpAsync("Label Photo Store");
        var shop = app.CreateClient();
        shop.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var photo = new { imageDataUrl = "data:image/png;base64,iVBORw0KGgo=" };
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/products/label-photo", photo)).StatusCode);
        await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true });
        var draft = await (await shop.PostJsonAsync("/api/v1/products/label-photo", photo)).ReadAsync<JsonElement>();
        Assert.Equal(140m, draft.GetProperty("mrp").GetDecimal());
        Assert.Equal("packet", draft.GetProperty("unit").GetString());
    }
}
