using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Freight, packing and loading on a sale bill: lines with no item, taxed at the main item's rate.</summary>
[Collection(ApiCollection.Name)]
public sealed class BillChargeTests(ApiFactory api)
{
    [Fact]
    public async Task Freight_is_added_to_the_bill_and_taxed_as_the_goods_without_touching_stock()
    {
        var (shop, _) = await api.SignUpGstAsync("Freight Store");
        var tiles = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = tiles, name = "Floor tiles", unit = "box", sellingPrice = 1180m, gstRate = 18m, hsnCode = "6907", openingStock = 50m })).EnsureSuccessStatusCode();
        var customer = await KhataTests.CreateCustomerAsync(shop, "Gupta");

        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), customerId = customer, paidAmount = 0m, lines = new[] { new { productId = tiles, quantity = 2m, unitPrice = 1180m } },
            charges = new object[] { new { kind = "freight", amount = 590m }, new { kind = "other", amount = 118m, name = "Unloading" } },
        })).ReadAsync<BillDto>();

        Assert.Equal(2360m + 590m + 118m, bill.Total);
        var freight = bill.Lines.Single(l => l.Name == "Freight");
        Assert.Equal((null, 18m, "6907", 500m), (freight.ProductId, freight.GstRate, freight.HsnCode, freight.TaxableValue));
        Assert.Contains(bill.Lines, l => l.Name == "Unloading");
        Assert.Equal(48m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{tiles}")).Stock);
        Assert.Equal(3068m, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).ClosingBalance);

        // An "other" charge needs a name; a charge can't be below ₹0.
        object Bad(object charge) => new { id = Guid.CreateVersion7(), paidAmount = 1180m, paymentMode = "cash", lines = new[] { new { productId = tiles, quantity = 1m, unitPrice = 1180m } }, charges = new[] { charge } };
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/bills", Bad(new { kind = "other", amount = 50m }))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/bills", Bad(new { kind = "freight", amount = -5m }))).StatusCode);
    }
}
