using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Bank reconciliation: a bank's CSV statement ticked against the bank book.</summary>
[Collection(ApiCollection.Name)]
public sealed class BankReconcileTests(ApiFactory api)
{
    [Fact]
    public void A_statement_with_debit_and_credit_columns_is_read_and_lines_match_by_reference_then_amount_and_date()
    {
        var csv = "Bank statement for account 1234\n"
            + "Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance\n"
            + "02/11/26,UPI-MEENA-UTR123456789,123456789,02/11/26,,\"1,500.00\",\"11,500.00\"\n"
            + "03/11/26,UPI-RAVI,000,03/11/26,,500.00,\"12,000.00\"\n"
            + "05/11/26,SMS CHARGES,,05/11/26,17.70,,\"11,982.30\"\n"
            + "Total,,,,17.70,2000.00,\n";
        var (rows, skipped) = BankReconcile.Parse(csv);
        Assert.Equal(3, rows.Count);
        Assert.Equal((new DateOnly(2026, 11, 2), 1500m, 11500m), (rows[0].Date, rows[0].Amount, rows[0].Balance!.Value));
        Assert.Equal(-17.70m, rows[2].Amount);
        Assert.Single(skipped); // the Total line

        var at = new DateTimeOffset(2026, 11, 2, 10, 0, 0, TimeSpan.FromHours(5.5));
        var books = new List<BankBookLine>
        {
            new(at.AddDays(1), BankBookSource.KhataPayment, "Ravi", PaymentMode.Upi, 500m, null, 0),
            new(at, BankBookSource.KhataPayment, "Meena", PaymentMode.Upi, 1500m, "123456789", 0),
            new(at.AddDays(10), BankBookSource.KhataPayment, "Late", PaymentMode.Upi, 500m, null, 0), // too far from the 3rd
            new(at.AddDays(4), BankBookSource.KhataPayment, "Cheque", PaymentMode.Cheque, 2000m, "445566", 0),
        };
        var (matched, onlyBank, onlyBooks) = BankReconcile.Match(rows, books);
        Assert.Equal(["Meena", "Ravi"], matched.Select(m => m.Book.Who));
        Assert.Equal(-17.70m, Assert.Single(onlyBank).Amount);
        Assert.Equal(["Late", "Cheque"], onlyBooks.Select(l => l.Who));
    }

    [Fact]
    public void A_statement_with_one_amount_column_and_dr_cr_reads_signs()
    {
        var (rows, _) = BankReconcile.Parse("Txn Date,Description,Amount,Dr/Cr,Balance\n01-Nov-2026,NEFT FROM X,2500.00,CR,5000\n02-Nov-2026,ATM,1000.00,DR,4000\n");
        Assert.Equal([2500m, -1000m], rows.Select(r => r.Amount));
    }

    [Fact]
    public async Task The_reconcile_endpoint_matches_a_khata_upi_payment_and_reports_the_difference()
    {
        var (shop, _) = await api.SignUpAsync("Bank Rec Store");
        var customer = await KhataTests.CreateCustomerAsync(shop, "Meena");
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "credit", amount = 900m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "payment", amount = 900m, paymentMode = "upi", upiRef = "UTR9988776655" })).EnsureSuccessStatusCode();
        var today = DateTime.UtcNow.AddHours(5.5).ToString("dd/MM/yyyy");
        var csv = $"Date,Narration,Debit,Credit,Balance\n{today},UPI/UTR9988776655/MEENA,,900.00,900.00\n{today},CHARGES,5.90,,894.10\n";
        var result = await (await shop.PostJsonAsync("/api/v1/bank-book/reconcile", new { csv })).ReadAsync<BankReconciliation>();
        Assert.Single(result.Matched);
        Assert.Equal(-5.90m, Assert.Single(result.OnlyInBank).Amount);
        Assert.Empty(result.OnlyInBooks);
        Assert.Equal((894.10m, -5.90m), (result.BankClosing!.Value, result.Difference!.Value));
    }
}
