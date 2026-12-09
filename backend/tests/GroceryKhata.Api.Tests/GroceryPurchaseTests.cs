using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

/// <summary>A kirana's supplier bill: the pack's MRP and barcode come in on the row, with no batch (Marg's grocery purchase).</summary>
[Collection(ApiCollection.Name)]
public sealed class GroceryPurchaseTests(ApiFactory api)
{
    [Fact]
    public async Task A_grocery_line_brings_the_packs_mrp_and_barcode_onto_the_item()
    {
        var (shop, _) = await api.SignUpAsync("Grocery Purchase Store");
        var salt = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = salt, name = "Tata Salt 1kg", unit = "piece", sellingPrice = 28m, mrp = 28m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Gupta Traders" })).EnsureSuccessStatusCode();

        // New cartons at MRP ₹27, a barcode scanned off the pack, and a sale rate of ₹26 typed on the row.
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m,
            lines = new[] { new { productId = salt, quantity = 50m, unitCost = 24m, freeQuantity = 2m, mrp = 27m, saleRate = 26m, barcode = "8904043901015" } } })).EnsureSuccessStatusCode();
        var item = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}");
        Assert.Equal(27m, item.GetProperty("mrp").GetDecimal());
        Assert.Equal(26m, item.GetProperty("sellingPrice").GetDecimal());
        Assert.Equal("8904043901015", item.GetProperty("barcode").GetString());

        // A lower MRP later, with the ₹27 packs still in hand: the two are kept apart, and the price comes down to ₹25.
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m,
            lines = new[] { new { productId = salt, quantity = 10m, unitCost = 23m, mrp = 25m } } })).EnsureSuccessStatusCode();
        item = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}");
        Assert.Equal(27m, item.GetProperty("mrp").GetDecimal()); // the highest MRP still on the shelf
        Assert.Equal(25m, item.GetProperty("sellingPrice").GetDecimal());
        Assert.True(item.GetProperty("mrpLots").GetBoolean());
    }

    [Fact]
    public async Task Packs_at_an_old_mrp_sell_first_and_the_price_moves_up_when_they_are_gone()
    {
        var (shop, _) = await api.SignUpAsync("Grocery Lots Store");
        var salt = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = salt, name = "Salt", unit = "piece", sellingPrice = 25m, mrp = 25m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Gupta Traders" })).EnsureSuccessStatusCode();
        async Task BuyAsync(decimal mrp, decimal cost) => (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m,
            lines = new[] { new { productId = salt, quantity = 10m, unitCost = cost, mrp } } })).EnsureSuccessStatusCode();

        // One MRP on the shelf: no lots.
        await BuyAsync(25m, 21m);
        Assert.False((await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}")).GetProperty("mrpLots").GetBoolean());

        // New cartons at ₹27 while ten ₹25 packs are in hand: two lots, oldest first, and the shop keeps selling at ₹25.
        await BuyAsync(27m, 22m);
        var lots = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}/batches");
        Assert.Equal(["MRP 25", "MRP 27"], lots.EnumerateArray().Select(b => b.GetProperty("batchNo").GetString()));
        Assert.Equal(21m, lots[0].GetProperty("costPrice").GetDecimal()); // the old packs keep their own cost
        var item = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}");
        Assert.Equal(25m, item.GetProperty("sellingPrice").GetDecimal());
        Assert.Equal(27m, item.GetProperty("mrp").GetDecimal());

        // ₹27 isn't allowed yet: the ₹25 packs go first.
        var tooHigh = await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = salt, name = "Salt", quantity = 1m, unitPrice = 27m } }, paidAmount = 27m, paymentMode = "cash" });
        Assert.Equal(HttpStatusCode.BadRequest, tooHigh.StatusCode);
        Assert.Contains("MRP ₹25 sell first", await tooHigh.Content.ReadAsStringAsync());

        // Twelve sold: all ten old packs and two new. The bill names both lots, and the price moves up to ₹27.
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill, lines = new[] { new { productId = salt, name = "Salt", quantity = 12m, unitPrice = 25m } }, paidAmount = 300m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        Assert.Contains("MRP 25; MRP 27", (await shop.GetJsonAsync<JsonElement>($"/api/v1/bills/{bill}")).GetRawText());
        lots = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}/batches");
        Assert.Equal(8m, Assert.Single(lots.EnumerateArray()).GetProperty("quantity").GetDecimal());
        Assert.Equal(27m, (await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}")).GetProperty("sellingPrice").GetDecimal());

        // Two returned without naming a lot: they go back on the newest lot, not refused for want of a batch.
        (await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "not_needed", lines = new[] { new { productId = salt, quantity = 2m, rate = 25m } } })).EnsureSuccessStatusCode();
        Assert.Equal(10m, Assert.Single((await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{salt}/batches")).EnumerateArray()).GetProperty("quantity").GetDecimal());
    }

    [Fact]
    public async Task A_barcode_already_on_another_item_or_with_a_wrong_check_digit_is_refused()
    {
        var (shop, _) = await api.SignUpAsync("Grocery Barcode Store");
        var (salt, sugar) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = salt, name = "Salt", unit = "piece", sellingPrice = 28m, barcode = "8904043901015" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = sugar, name = "Sugar 1kg", unit = "piece", sellingPrice = 48m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Gupta Traders" })).EnsureSuccessStatusCode();

        async Task<HttpStatusCode> BuyAsync(string barcode) => (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m,
            lines = new[] { new { productId = sugar, quantity = 5m, unitCost = 40m, barcode } } })).StatusCode;

        Assert.Equal(HttpStatusCode.BadRequest, await BuyAsync("8904043901015")); // the salt's
        Assert.Equal(HttpStatusCode.BadRequest, await BuyAsync("8904043901016")); // check digit off by one
        Assert.Equal(0m, (await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{sugar}")).GetProperty("stock").GetDecimal()); // nothing went in
    }
    [Fact]
    public async Task A_suppliers_free_scheme_ticked_on_the_row_becomes_a_buy_get_offer_once()
    {
        var (shop, _) = await api.SignUpAsync("Scheme Pass On Store");
        var soap = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = soap, name = "Lux Soap", unit = "piece", sellingPrice = 40m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "HUL Distributor" })).EnsureSuccessStatusCode();
        async Task<HttpStatusCode> BuyAsync(int? buy, int? get) => (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m,
            lines = new[] { new { productId = soap, quantity = 30m, unitCost = 32m, freeQuantity = 3m, passOnBuy = buy, passOnGet = get } } })).StatusCode;

        // 10+1 from the distributor, passed on: customers buy 10, get 1 free, from today for 30 days.
        Assert.Equal(HttpStatusCode.OK, await BuyAsync(10, 1));
        var offers = (await shop.GetJsonAsync<JsonElement>("/api/v1/offers")).EnumerateArray().ToList();
        var offer = Assert.Single(offers);
        Assert.Equal("Lux Soap 10+1", offer.GetProperty("name").GetString());
        Assert.Equal(10, offer.GetProperty("buyQty").GetInt32());
        Assert.Equal(1, offer.GetProperty("getQty").GetInt32());
        Assert.Equal(soap, Assert.Single(offer.GetProperty("productIds").EnumerateArray()).GetGuid());

        // The next carton on the same scheme doesn't make a second offer; a row not ticked makes none.
        Assert.Equal(HttpStatusCode.OK, await BuyAsync(10, 1));
        Assert.Equal(HttpStatusCode.OK, await BuyAsync(null, null));
        Assert.Single((await shop.GetJsonAsync<JsonElement>("/api/v1/offers")).EnumerateArray());

        // Half a scheme, or a silly one, is refused.
        Assert.Equal(HttpStatusCode.BadRequest, await BuyAsync(10, null));
        Assert.Equal(HttpStatusCode.BadRequest, await BuyAsync(0, 1));
    }
}
