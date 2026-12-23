using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

public sealed class BillNumberTests
{
    [Theory]
    [InlineData("Girja Enterprises", "GE")]
    [InlineData("  the Om Medical & Surgical Agency ", "OMS")]
    [InlineData("Medico", "ME")]
    [InlineData("Raj's Kirana", "RK")]
    [InlineData("24 Seven", "2S")]
    [InlineData("राज किराना", null)]
    [InlineData("123", null)]
    public void A_shop_name_gives_its_initials(string name, string? initials) => Assert.Equal(initials, BillNumbers.ShortName(name));

    [Theory]
    [InlineData("+GE", 47, "GE047/26-27")]
    [InlineData("+A1", 47, "A1-047/26-27")]
    [InlineData("+GEX", 999_999, "GEX999999/26-27")]
    [InlineData("+GE1", 999_999, "GE1-999999/26-27")]
    [InlineData("MB", 47, "MB/2026-27/0047")]
    [InlineData(null, 47, "2026-27/0047")]
    public void It_prints_within_sixteen_letters(string? prefix, int number, string printed)
    {
        Assert.Equal(printed, BillNumbers.Text(prefix, "2026-27", number));
        Assert.True(printed.Length <= 16);
        if (BillNumbers.IsShort(prefix)) Assert.Equal((prefix!, number, "2026-27"), BillNumbers.Read(printed));
    }

    [Fact]
    public void It_is_read_as_people_type_it()
    {
        Assert.Equal(("+GE", 47, (string?)null), BillNumbers.Read(" ge47 "));
        Assert.Null(BillNumbers.Read("2026-27/0047"));
        Assert.Null(BillNumbers.Read("MB/2026-27/0047"));
        Assert.Null(BillNumbers.Read("47"));
        Assert.Null(BillNumbers.Read("9876543210"));
    }
}
