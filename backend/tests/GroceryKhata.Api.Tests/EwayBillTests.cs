using System.Text.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

public class EwayBillTests
{
    private static Bill B2b(string? buyerGstin = null, string? gstin = "27AAPFU0939F1ZV", string? pos = null) => new()
    {
        Gstin = gstin, BuyerGstin = buyerGstin, PlaceOfSupply = pos, FinancialYear = "2026-27", Number = 12, Total = 63000m,
        OccurredAt = new DateTimeOffset(2026, 12, 8, 10, 0, 0, TimeSpan.Zero),
        Lines =
        [
            new BillLine { LineNo = 1, Name = "Kurta S Red", Quantity = 30, Unit = Unit.Piece, Amount = 31500m, GstRate = 5, HsnCode = "6211" },
            new BillLine { LineNo = 2, Name = "Blazer", Quantity = 10, FreeQuantity = 1, Unit = Unit.Piece, Amount = 31500m, GstRate = 18, HsnCode = "6203" },
        ],
    };

    private static JsonElement Json(object o) => JsonSerializer.SerializeToElement(o).GetProperty("billLists")[0];

    [Fact]
    public void An_interstate_b2b_bill_becomes_the_portal_json_with_igst()
    {
        var (json, problems) = EwayBill.Build(B2b(pos: "24"), "Demo Fashion House", "MG Road, Pune 411001", "Pune", "Shah Traders", "Ring Road, Surat 395002", null, 350, "mh 12 ab 1234", null, null, "road");
        Assert.Empty(problems);
        var b = Json(json!);
        Assert.Equal("2026-27/0012", b.GetProperty("docNo").GetString());
        Assert.Equal("08/12/2026", b.GetProperty("docDate").GetString());
        Assert.Equal(411001, b.GetProperty("fromPincode").GetInt32());
        Assert.Equal(395002, b.GetProperty("toPincode").GetInt32());
        Assert.Equal(24, b.GetProperty("toStateCode").GetInt32());
        Assert.Equal("MH12AB1234", b.GetProperty("vehicleNo").GetString());
        var items = b.GetProperty("itemList");
        Assert.Equal(5m, items[0].GetProperty("igstRate").GetDecimal());
        Assert.Equal(0m, items[0].GetProperty("cgstRate").GetDecimal());
        Assert.Equal(11m, items[1].GetProperty("quantity").GetDecimal()); // free pieces travel too
        Assert.Equal(6211, b.GetProperty("mainHsnCode").GetInt32());
    }

    [Fact]
    public void A_bill_in_the_same_state_splits_cgst_and_sgst_and_an_unregistered_buyer_is_urp()
    {
        var (json, problems) = EwayBill.Build(B2b(buyerGstin: null), "Shop", "Pune 411001", "Pune", null, "Kothrud 411038", null, 12, "MH12AB1234", null, null, null);
        Assert.Empty(problems);
        var b = Json(json!);
        Assert.Equal("URP", b.GetProperty("toGstin").GetString());
        Assert.Equal(2.5m, b.GetProperty("itemList")[0].GetProperty("cgstRate").GetDecimal());
    }

    [Fact]
    public void Missing_details_are_named()
    {
        var (_, problems) = EwayBill.Build(B2b(gstin: null), "Shop", "Pune", null, null, null, null, null, null, null, null, "cart");
        Assert.Equal(["Bill", "Mode", "Distance", "ShopAddress", "BuyerAddress"], problems.Select(p => p.Field).Distinct());
    }
}
