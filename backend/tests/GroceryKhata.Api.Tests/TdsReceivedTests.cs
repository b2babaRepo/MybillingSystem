using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>TDS a business customer keeps back: it settles their khata, stays out of the cash, and is listed for Form 26AS.</summary>
[Collection(ApiCollection.Name)]
public sealed class TdsReceivedTests(ApiFactory api)
{
    [Fact]
    public async Task TDS_kept_back_by_a_customer_settles_the_khata_and_is_listed_for_the_year_but_is_no_cash()
    {
        var (shop, _) = await api.SignUpAsync("Jain Pump Service");
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Rajasthan Agro Ltd", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "credit", amount = 10_000m })).EnsureSuccessStatusCode();

        // They pay 9,800 and keep 200 back as contractor TDS (2%).
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "payment", amount = 9_800m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "tds", amount = 200m, paymentMode = "cash" })).StatusCode);
        var tds = await (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "tds", amount = 200m, note = "194C" })).ReadAsync<KhataEntryResponse>();
        Assert.Equal((0m, LedgerEntryKind.Tds, (PaymentMode?)null), (tds.CustomerBalance, tds.Entry.Kind, tds.Entry.PaymentMode));

        // Only the 9,800 came into the drawer.
        Assert.Equal(9_800m, (await shop.GetJsonAsync<CashBookDto>("/api/v1/cash-book")).Cash);

        var year = await shop.GetJsonAsync<TdsReceivedDto>("/api/v1/reports/tds-received");
        var row = Assert.Single(year.Customers);
        Assert.Equal(("Rajasthan Agro Ltd", 200m, "194C"), (row.Name, row.Total, row.Entries.Single().Note));
        Assert.Equal(200m, year.Total);

        // Entered by mistake and taken back: off the list, and owed again.
        var back = await (await shop.PostJsonAsync($"/api/v1/ledger-entries/{tds.Entry.Id}/reverse", new { id = Guid.CreateVersion7(), note = "Wrong customer" })).ReadAsync<KhataEntryResponse>();
        Assert.Equal(200m, back.CustomerBalance);
        Assert.Empty((await shop.GetJsonAsync<TdsReceivedDto>("/api/v1/reports/tds-received")).Customers);
    }
}
