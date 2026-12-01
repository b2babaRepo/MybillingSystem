using System.Net;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

public sealed class SafeOutputTests
{
    [Theory]
    [InlineData("Ramesh", "Ramesh")]
    [InlineData("=HYPERLINK(\"x\")", "\"'=HYPERLINK(\"\"x\"\")\"")]
    [InlineData("+91 98", "'+91 98")]
    [InlineData("-5", "'-5")]
    [InlineData("@SUM(A1)", "'@SUM(A1)")]
    [InlineData("Sharma, Ram", "\"Sharma, Ram\"")]
    [InlineData(null, "")]
    public void Csv_text_cells_never_run_as_excel_formulas(string? text, string expected) => Assert.Equal(expected, CsvCell.Text(text));

    [Theory]
    [InlineData("8.8.8.8", true)]
    [InlineData("203.0.113.9", true)]
    [InlineData("127.0.0.1", false)]
    [InlineData("10.1.2.3", false)]
    [InlineData("172.20.0.1", false)]
    [InlineData("192.168.0.10", false)]
    [InlineData("169.254.169.254", false)]
    [InlineData("100.64.0.1", false)]
    [InlineData("::1", false)]
    [InlineData("fd00::1", false)]
    [InlineData("::ffff:10.0.0.1", false)]
    public void Mall_push_goes_only_to_public_addresses(string address, bool isPublic) => Assert.Equal(isPublic, PublicAddress.IsPublic(IPAddress.Parse(address)));
}
