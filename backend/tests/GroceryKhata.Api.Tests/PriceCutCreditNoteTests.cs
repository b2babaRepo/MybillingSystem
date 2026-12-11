using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A credit note for money only (rate difference, late discount): no goods come back, the tax comes down.</summary>
[Collection(ApiCollection.Name)]
public sealed class PriceCutCreditNoteTests(ApiFactory api)
{
    [Fact]
    public async Task A_price_cut_lowers_the_sale_and_its_tax_without_moving_stock()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Verma Traders", fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "building_materials" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        await shop.PostJsonAsync("/api/v1/products/starter", new { });
        var cement = (await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products")).Single(p => p.Name == "Cement OPC 53 (50 kg)");
        var settings = await shop.GetJsonAsync<GroceryKhata.Api.Shops.ShopSettingsDto>("/api/v1/shop");
        await shop.PutAsJsonAsync("/api/v1/shop", settings with { Gstin = "08ABCDE1234F1Z0" });
        var customer = await KhataTests.CreateCustomerAsync(shop, "Gupta");
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = customer, paidAmount = 0m, lines = new[] { new { productId = cement.Id, quantity = 4m, unitPrice = 1180m } } })).ReadAsync<BillDto>();
        var stock = (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{cement.Id}")).Stock;

        // ₹236 off (rate difference): ₹200 taxable and ₹18 + ₹18 tax come off; the bags stay sold.
        object Cut(decimal amount) => new { id = Guid.CreateVersion7(), reason = "Rate difference", lines = new[] { new { lineNo = 1, quantity = 0m, amount } } };
        var note = await (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/credit-notes", Cut(236m))).ReadAsync<CreditNoteDto>();
        Assert.Equal((236m, 0m, 200m, 18m, 18m), (note.Total, note.Lines[0].Quantity, note.Lines[0].TaxableValue, note.Lines[0].Cgst, note.Lines[0].Sgst));
        Assert.StartsWith("CN/", note.NoteNo);
        Assert.Equal(4720m - 236m, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).ClosingBalance);
        Assert.Equal(stock, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{cement.Id}")).Stock);
        var month = await shop.GetJsonAsync<GstMonthDto>("/api/v1/gst/month");
        Assert.Equal((1, 236m), (month.CreditNotes, month.CreditNoteValue));

        // Never more than the line has left, and never mixed with goods coming back.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/credit-notes", Cut(4500m))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/credit-notes",
            new { id = Guid.CreateVersion7(), reason = "Mixed", lines = new[] { new { lineNo = 1, quantity = 1m, amount = 50m } } })).StatusCode);

        // All 4 bags back afterwards: only what is left on the line (₹4,484) goes back, not the full ₹4,720.
        var back = await (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/credit-notes", new { id = Guid.CreateVersion7(), reason = "All back", lines = new[] { new { lineNo = 1, quantity = 4m } } })).ReadAsync<CreditNoteDto>();
        Assert.Equal(4484m, back.Total);
        Assert.Equal(0m, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).ClosingBalance);
    }
}
