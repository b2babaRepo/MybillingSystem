using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>An electrical counter: wire bought in coils and sold whole or by the metre, and a fan that comes back faulty.</summary>
[Collection(ApiCollection.Name)]
public sealed class ElectricalShopTests(ApiFactory api)
{
    [Theory]
    [InlineData(3200, "3,200")]
    [InlineData(134848, "1,34,848")]
    public void Whole_rupees_show_no_paise(int amount, string expected) => Assert.Equal(expected, Money.Rs(amount));

    [Fact]
    public void Paise_show_when_there_are_any() => Assert.Equal("1,499.50", Money.Rs(1499.5m));

    [Theory]
    [InlineData(5, 347.5, Unit.Coil, 3)] // 12.5 m sold loose opened one: 3 whole coils and 77.5 m
    [InlineData(5, 360, Unit.Coil, 4)]
    [InlineData(4, 347.5, null, 4)] // grain bags vary in weight: 4 light ones are still 4
    public void Sealed_coils_never_exceed_the_metres_on_hand(int counted, double stock, Unit? pack, int expected) =>
        Assert.Equal(expected, StockService.SealedBags(counted, (decimal)stock, 90m, pack));

    [Fact]
    public async Task Wire_is_bought_in_coils_and_sells_as_a_coil_or_by_the_metre()
    {
        var (shop, _) = await api.SignUpGstAsync("Bijli Electricals");
        var wire = Guid.CreateVersion7();
        var made = await shop.PostJsonAsync("/api/v1/products", new { id = wire, name = "Wire 1.5 sq mm red", unit = "metre", sellingPrice = 22m, gstRate = 18m, hsnCode = "8544", bagSize = 90m, purchaseUnit = "coil", bagPrice = 1800m });
        Assert.True(made.IsSuccessStatusCode, await made.Content.ReadAsStringAsync());
        (await shop.PostJsonAsync("/api/v1/stock-movements", new { id = Guid.CreateVersion7(), productId = wire, kind = "purchase", quantity = 180m, bags = 2m })).EnsureSuccessStatusCode();
        var sold = await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), paidAmount = 2075m, paymentMode = "cash",
            lines = new object[] { new { productId = wire, quantity = 90m, unitPrice = 20m, bags = 1m }, new { productId = wire, quantity = 12.5m, unitPrice = 22m } },
        });
        Assert.True(sold.IsSuccessStatusCode, await sold.Content.ReadAsStringAsync());
        var left = await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{wire}");
        Assert.Equal((77.5m, 0m, Unit.Coil), (left.Stock, left.Bags, left.PurchaseUnit));
        Assert.Equal("ROL", GstReturns.Uqc(Unit.Coil));
        Assert.True(Units.IsWhole(Unit.Coil));
    }

    [Fact]
    public async Task A_coil_comes_to_exactly_its_price_and_a_changed_rate_is_worked_out_as_usual()
    {
        var (shop, _) = await api.SignUpGstAsync("Bijli Electricals");
        var wire = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = wire, name = "Wire 2.5 sq mm", unit = "metre", sellingPrice = 35m, gstRate = 18m, hsnCode = "8544", bagSize = 90m, purchaseUnit = "coil", bagPrice = 2900m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/stock-movements", new { id = Guid.CreateVersion7(), productId = wire, kind = "purchase", quantity = 450m, bags = 5m })).EnsureSuccessStatusCode();
        async Task<BillDto> Sell(object line, decimal paid)
        {
            var made = await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = paid, paymentMode = "cash", lines = new[] { line } });
            Assert.True(made.IsSuccessStatusCode, await made.Content.ReadAsStringAsync());
            return await made.ReadAsync<BillDto>();
        }

        var coil = await Sell(new { productId = wire, quantity = 90m, unitPrice = 32.22m, bags = 1m, packPrice = 2900m }, 2900m);
        Assert.Equal(2900m, coil.Total);
        Assert.Equal(2900m, coil.Lines[0].TaxableValue + coil.Lines[0].Cgst + coil.Lines[0].Sgst);
        Assert.Equal(2700m, (await Sell(new { productId = wire, quantity = 90m, unitPrice = 30m, bags = 1m, packPrice = 2900m }, 2700m)).Total);
        // A short coil (88 m) isn't a whole one: it goes by its metres.
        Assert.Equal(2899.60m, (await Sell(new { productId = wire, quantity = 88m, unitPrice = 32.95m, bags = 1m, packPrice = 2900m }, 2899.60m)).Total);
        // An app not updated yet sends no pack price: as before.
        Assert.Equal(2899.80m, (await Sell(new { productId = wire, quantity = 90m, unitPrice = 32.22m, bags = 1m }, 2899.80m)).Total);
    }

    [Theory]
    [InlineData(false, SerialStatus.Defective)]
    [InlineData(true, SerialStatus.InStock)]
    public async Task A_fan_that_comes_back_is_faulty_or_back_on_the_shelf_never_still_sold(bool restock, SerialStatus expected)
    {
        var (shop, _) = await api.SignUpAsync("Bijli Electricals");
        var fan = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = fan, name = "Ceiling fan", unit = "piece", sellingPrice = 2800m, tracksSerials = true, warrantyMonths = 24 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/stock-movements", new { id = Guid.CreateVersion7(), productId = fan, kind = "purchase", quantity = 1m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/serials/receive", new { productId = fan, serials = new[] { "FAN001" } })).EnsureSuccessStatusCode();
        var billId = Guid.CreateVersion7();
        var sold = await shop.PostJsonAsync("/api/v1/bills", new { id = billId, paidAmount = 2800m, paymentMode = "cash", lines = new[] { new { productId = fan, quantity = 1m, unitPrice = 2800m } }, serials = new[] { new { productId = fan, serialNo = "FAN001" } } });
        Assert.True(sold.IsSuccessStatusCode, await sold.Content.ReadAsStringAsync());

        var back = await shop.PostJsonAsync($"/api/v1/bills/{billId}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Not working", restock, lines = new[] { new { lineNo = 1, quantity = 1m } } });
        Assert.True(back.IsSuccessStatusCode, await back.Content.ReadAsStringAsync());
        Assert.Equal(expected, Assert.Single(await shop.GetJsonAsync<List<SerialDto>>("/api/v1/serials")).Status);
    }
}
