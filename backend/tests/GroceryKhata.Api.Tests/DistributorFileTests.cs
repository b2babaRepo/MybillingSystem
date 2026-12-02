using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A distributor's bill file is read by its column names, without AI, into the same draft as a photo.</summary>
public sealed class DistributorFileTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    [Theory]
    [InlineData("05/27", "2027-05")]
    [InlineData("5/2027", "2027-05")]
    [InlineData("2027-05", "2027-05")]
    [InlineData("MAY-27", "2027-05")]
    [InlineData("31/05/2027", "2027-05")]
    [InlineData("13/27", null)]
    [InlineData("soon", null)]
    public void Expiry_dates_in_distributor_formats(string text, string? month) => Assert.Equal(month, DistributorFiles.Expiry(text));

    [Fact]
    public void A_csv_with_a_title_row_finds_its_header_and_skips_totals()
    {
        const string csv = """
            SHREE PHARMA DISTRIBUTORS,,,,,,,,
            Inv No,Item Name,Pack,Batch No,Exp.,MRP,Qty,Free Qty,PTR,Disc %,CGST %,HSN
            SPD/9,DOLO 650 TAB,15'S,B12,05/27,34.00,20,2,24.80,0,2.5,30049099
            SPD/9,"AZEE 500, TAB",3'S,AZ1,MAY-28,120,5,0,88.5,5,2.5,3004
            ,,,,,,,,,,,
            ,Total,,,,,,,,,,
            """;
        var guess = DistributorFiles.Parse(csv, "Shree Pharma")!;
        Assert.Equal(("Shree Pharma", "SPD/9", 2), (guess.SupplierName, guess.BillNo, guess.Lines.Count));
        Assert.Equal(new InvoiceLineGuess("DOLO 650 TAB 15'S", "B12", "2027-05", 34m, 20m, 2m, 24.8m, 0m, 5m, "30049099"), guess.Lines[0]);
        Assert.Equal(("AZEE 500, TAB 3'S", "2028-05", 5m), (guess.Lines[1].Name, guess.Lines[1].ExpiryMonth, guess.Lines[1].DiscountPercent));
    }

    [Fact]
    public void Tab_separated_files_work_and_a_file_without_columns_is_refused()
    {
        var guess = DistributorFiles.Parse("Product\tQty\tRate\tGST\nCROCIN ADVANCE\t10\t18.5\t5\n")!;
        Assert.Equal((10m, 18.5m, 5m), (guess.Lines[0].Quantity, guess.Lines[0].Rate, guess.Lines[0].GstRate));
        Assert.Null(DistributorFiles.Parse("hello,world\n1,2\n"));
    }

    [Fact]
    public async Task Importing_a_file_drafts_the_bill_for_this_supplier()
    {
        var (shop, _) = await api.SignUpAsync("Distributor File Store");
        var supplier = Guid.NewGuid();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Shree Pharma" })).EnsureSuccessStatusCode();
        var draft = await (await shop.PostJsonAsync("/api/v1/suppliers/purchases/file", new { supplierId = supplier, text = "Item Name,Qty,PTR,MRP\nDOLO 650 TAB 15'S,10,24.8,34\n" })).ReadAsync<JsonElement>();
        Assert.Equal(supplier, draft.GetProperty("supplierId").GetGuid());
        Assert.Equal("DOLO 650 TAB 15'S", draft.GetProperty("lines")[0].GetProperty("read").GetProperty("name").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/suppliers/purchases/file", new { supplierId = supplier, text = "a,b\n1,2" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.PostJsonAsync("/api/v1/suppliers/purchases/file", new { supplierId = Guid.NewGuid(), text = "x" })).StatusCode);
    }
}
