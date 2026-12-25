using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

public sealed class BarcodeNormalizeTests
{
    [Theory]
    [InlineData("]C115073423", "15073423")] // GS1-128 from a phone camera
    [InlineData("(15)073423", "15073423")] // the same code typed by a scanner gun
    [InlineData("]E08901030865336", "8901030865336")]
    [InlineData("012345678905", "0012345678905")] // UPC-A kept as its EAN-13
    [InlineData(" 8901-0308 65336 ", "8901030865336")]
    [InlineData("]C1", "C1")] // nothing after the mark: kept as typed
    public void A_code_has_one_spelling_however_it_was_read(string read, string kept) =>
        Assert.Equal(kept, Barcodes.Normalize(read));

    [Theory]
    [InlineData("10001")]
    [InlineData("10002", "10001")]
    [InlineData("10006", "10005", "2000000000015", "8901234567894", "101")] // only 5 to 7 digit numbers count
    [InlineData("100001", "99999")]
    [InlineData("100002", "99999", "100001")]
    [InlineData("1000001", "99999", "999999")]
    [InlineData("10001", "99999", "999999", "9999999")] // the last numbers typed by hand: the first gap
    [InlineData("10001", "AB123", "5000")]
    public void A_new_shop_code_is_a_short_number_after_the_highest(string next, params string[] used) => Assert.Equal(next, Barcodes.NextShopCode(used));
}
