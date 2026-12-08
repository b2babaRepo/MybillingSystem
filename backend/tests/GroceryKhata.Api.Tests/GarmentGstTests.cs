using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

public class GarmentGstTests
{
    [Theory]
    [InlineData("6204", 5, 999, 5)]
    [InlineData("6204", 5, 2625, 5)]   // 2,625 ÷ 1.05 = 2,500: still 5%
    [InlineData("6203", 5, 2626, 18)]
    [InlineData("6109", 18, 1200, 5)]  // an item set at 18% sold cheap goes down to 5%
    [InlineData("6402", 5, 4000, 18)]  // footwear follows the same rule
    [InlineData("6302", 5, 3000, 18)]  // a bedsheet set (made-up textile) too
    public void Garments_are_taxed_by_the_piece_price(string hsn, int itemRate, int price, int expected) =>
        Assert.Equal(expected, GarmentGst.RateFor(hsn, itemRate, price));

    [Theory]
    [InlineData("1001", 5, 5000, 5)]   // not a garment
    [InlineData("5208", 5, 5000, 5)]   // fabric by the metre
    [InlineData("5007", 5, 3200, 5)]   // a silk saree is fabric: 5% at any price
    [InlineData("6204", 0, 5000, 0)]   // a rate the shop set on purpose
    public void Other_items_keep_their_rate(string hsn, int itemRate, int price, int expected) =>
        Assert.Equal(expected, GarmentGst.RateFor(hsn, itemRate, price));

    [Theory]
    [InlineData(3000, 1, 1, 5)]   // buy 1 get 1 at 3,000: each piece goes out at 1,500
    [InlineData(6000, 1, 1, 18)]  // 3,000 a piece even with the free one
    [InlineData(3000, 2, 0, 18)]  // no free pieces: the price stands
    public void Free_pieces_share_the_price(int price, int qty, int free, int expected) =>
        Assert.Equal(expected, GarmentGst.RateFor("6205", 5, price, qty, free));

    [Fact]
    public void An_item_with_no_rate_stays_without_one() => Assert.Null(GarmentGst.RateFor("6204", null, 3000));
}

public class Ean13Tests
{
    [Theory]
    [InlineData("400638133393", 1)] // a known real EAN-13: 4006381333931
    [InlineData("890123456789", 0)] // 8901234567890
    [InlineData("200000000001", 5)] // the first shop code: 2000000000015
    public void Check_digit_matches_the_standard(string twelve, int expected) =>
        Assert.Equal(expected, GroceryKhata.Api.Catalogue.ProductEndpoints.Ean13Check(twelve));
}
