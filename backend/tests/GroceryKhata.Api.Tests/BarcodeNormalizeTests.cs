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
}
