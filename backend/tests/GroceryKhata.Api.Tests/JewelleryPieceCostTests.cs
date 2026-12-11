using System.Net.Http.Headers;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>The cost of a tag added by hand: set by the owner, valued in stock, never shown to staff or lost by their edits.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryPieceCostTests(ApiFactory api)
{
    [Fact]
    public async Task The_owner_sets_a_tags_cost_it_counts_in_stock_and_staff_neither_see_nor_wipe_it()
    {
        var (owner, _) = await api.SignUpGstAsync("Cost Price Jewellers");
        var phone = ApiFactory.NewPhone();
        (await owner.PostJsonAsync("/api/v1/shop/staff", new { name = "Raju", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<AuthResponse>();
        var staff = api.CreateClient();
        staff.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);

        var ring = await (await owner.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Old stock ring", metal = "gold", purity = 916, gross = 4m, cost = 48_000m })).ReadAsync<JewelleryPieceDto>();
        Assert.Equal((48_000m, false), (ring.Cost!.Value, ring.FromLot));
        Assert.Equal(48_000m, (await owner.GetJsonAsync<ProfitLossReport>("/api/v1/reports/pnl")).ClosingStock);

        // Staff see the tag without its cost, and editing it (with no cost sent) keeps the cost.
        Assert.Null((await staff.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces")).Single(p => p.Id == ring.Id).Cost);
        var renamed = await (await staff.PutJsonAsync($"/api/v1/jewellery/pieces/{ring.Id}", new { name = "Ring (plain)", metal = "gold", purity = 916, gross = 4m, cost = 1m })).ReadAsync<JewelleryPieceDto>();
        Assert.Null(renamed.Cost);
        Assert.Equal(48_000m, (await owner.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces")).Single(p => p.Id == ring.Id).Cost);

        // The owner can correct it; a lot's tag keeps its share of the supplier's bill whatever is sent.
        var fixedCost = await (await owner.PutJsonAsync($"/api/v1/jewellery/pieces/{ring.Id}", new { name = "Ring (plain)", metal = "gold", purity = 916, gross = 4m, cost = 47_500m })).ReadAsync<JewelleryPieceDto>();
        Assert.Equal(47_500m, fixedCost.Cost);
        var supplier = Guid.CreateVersion7();
        (await owner.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Rajkot Chains" })).EnsureSuccessStatusCode();
        var lot = await (await owner.PostJsonAsync("/api/v1/jewellery/lots", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, billNo = "RC/1", metal = "gold", purity = 916, gross = 5m, cost = 60_000m,
            pieces = new[] { new { name = "Chain", metal = "gold", purity = 916, gross = 5m } },
        })).ReadAsync<JewelleryLotDto>();
        var chain = await (await owner.PutJsonAsync($"/api/v1/jewellery/pieces/{lot.Pieces[0].Id}", new { name = "Chain 18 in", metal = "gold", purity = 916, gross = 5m, cost = 1m })).ReadAsync<JewelleryPieceDto>();
        Assert.Equal((60_000m, true), (chain.Cost!.Value, chain.FromLot));
    }
}
