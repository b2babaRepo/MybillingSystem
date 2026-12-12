using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class Gstr1AndBatchReportTests(ApiFactory api)
{
    [Fact]
    public async Task Gstr1_json_puts_registered_buyers_in_b2b_and_the_rest_in_b2cs_by_state_and_rate()
    {
        var (shop, _) = await api.SignUpGstAsync("GSTR1 Store");
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Cough syrup", unit = "piece", sellingPrice = 112m, gstRate = 12m, hsnCode = "3004", openingStock = 100m })).EnsureSuccessStatusCode();
        var buyer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = buyer, name = "City Hospital" })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{buyer}/gstin", new { gstin = "08AAPFU0939F1ZV" })).EnsureSuccessStatusCode();
        // A registered buyer in Rajasthan (IGST), and a walk-in here (CGST + SGST).
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = buyer, lines = new[] { new { productId = item, quantity = 10m, unitPrice = 112m } }, paidAmount = 1120m, paymentMode = "upi" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = item, quantity = 1m, unitPrice = 112m } }, paidAmount = 112m, paymentMode = "cash" })).EnsureSuccessStatusCode();

        var month = DateTime.UtcNow.AddHours(5.5).ToString("yyyy-MM");
        var result = await shop.GetJsonAsync<JsonElement>($"/api/v1/gst/gstr1.json?month={month}");
        var file = result.GetProperty("file");
        Assert.Equal("27AAPFU0939F1ZV", file.GetProperty("gstin").GetString());
        Assert.Equal(DateTime.UtcNow.AddHours(5.5).ToString("MMyyyy"), file.GetProperty("fp").GetString());
        var inv = file.GetProperty("b2b")[0].GetProperty("inv")[0];
        Assert.Equal("08", inv.GetProperty("pos").GetString());
        var det = inv.GetProperty("itms")[0].GetProperty("itm_det");
        Assert.Equal(1000m, det.GetProperty("txval").GetDecimal());
        Assert.Equal(120m, det.GetProperty("iamt").GetDecimal());
        var b2cs = file.GetProperty("b2cs")[0];
        Assert.Equal("INTRA", b2cs.GetProperty("sply_ty").GetString());
        Assert.Equal(100m, b2cs.GetProperty("txval").GetDecimal());
        Assert.Equal(6m, b2cs.GetProperty("camt").GetDecimal());
        Assert.Equal(0, file.GetProperty("b2cl").GetArrayLength());
        Assert.Equal("3004", file.GetProperty("hsn").GetProperty("hsn_b2b")[0].GetProperty("hsn_sc").GetString());
    }

    [Fact]
    public async Task Gstr1_json_lists_credit_notes_to_registered_buyers_in_cdnr_and_counts_documents_issued()
    {
        var (shop, _) = await api.SignUpGstAsync("CDNR Store");
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Cough syrup", unit = "piece", sellingPrice = 112m, gstRate = 12m, hsnCode = "3004", openingStock = 100m })).EnsureSuccessStatusCode();
        var buyer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = buyer, name = "City Hospital" })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{buyer}/gstin", new { gstin = "08AAPFU0939F1ZV" })).EnsureSuccessStatusCode();
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = buyer, lines = new[] { new { productId = item, quantity = 10m, unitPrice = 112m } }, paidAmount = 0m })).ReadAsync<GroceryKhata.Api.Ledger.BillDto>();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = item, quantity = 1m, unitPrice = 112m } }, paidAmount = 112m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        // A price cut of ₹224 on the hospital's bill: ₹200 taxable, ₹24 IGST back.
        var note = await (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Rate difference", lines = new[] { new { lineNo = 1, quantity = 0m, amount = 224m } } }))
            .ReadAsync<GroceryKhata.Api.Ledger.CreditNoteDto>();

        var month = DateTime.UtcNow.AddHours(5.5).ToString("yyyy-MM");
        var result = await shop.GetJsonAsync<JsonElement>($"/api/v1/gst/gstr1.json?month={month}");
        var file = result.GetProperty("file");
        var cdnr = file.GetProperty("cdnr")[0];
        Assert.Equal("08AAPFU0939F1ZV", cdnr.GetProperty("ctin").GetString());
        var nt = cdnr.GetProperty("nt")[0];
        Assert.Equal((note.NoteNo, "C", "08", 224m), (nt.GetProperty("nt_num").GetString(), nt.GetProperty("ntty").GetString(), nt.GetProperty("pos").GetString(), nt.GetProperty("val").GetDecimal()));
        var det = nt.GetProperty("itms")[0].GetProperty("itm_det");
        Assert.Equal((200m, 24m, 12m), (det.GetProperty("txval").GetDecimal(), det.GetProperty("iamt").GetDecimal(), det.GetProperty("rt").GetDecimal()));
        Assert.Equal(0, file.GetProperty("cdnur").GetArrayLength());
        Assert.DoesNotContain(result.GetProperty("warnings").EnumerateArray(), w => w.GetString()!.Contains("CDNR"));

        var docs = file.GetProperty("doc_issue").GetProperty("doc_det");
        var invoices = docs[0].GetProperty("docs")[0];
        Assert.Equal((1, 2, 0, 2), (docs[0].GetProperty("doc_num").GetInt32(), invoices.GetProperty("totnum").GetInt32(), invoices.GetProperty("cancel").GetInt32(), invoices.GetProperty("net_issue").GetInt32()));
        Assert.Equal((5, 1), (docs[1].GetProperty("doc_num").GetInt32(), docs[1].GetProperty("docs")[0].GetProperty("totnum").GetInt32()));
    }

    [Fact]
    public async Task Batches_show_what_came_in_sold_and_is_left_and_near_expiry_stock_groups_by_supplier()
    {
        var (shop, _) = await api.SignUpAsync("Batch Report Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Azithro 500", unit = "strip", sellingPrice = 100m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Shiv Pharma" })).EnsureSuccessStatusCode();
        var soon = DateTime.UtcNow.AddMonths(1).ToString("yyyy-MM");
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m,
            lines = new[] { new { productId = med, quantity = 10m, unitCost = 60m, batchNo = "AZ1", expiryMonth = soon, mrp = 100m } } })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = med, quantity = 3m, unitPrice = 100m } }, paidAmount = 300m, paymentMode = "cash" })).EnsureSuccessStatusCode();

        var row = (await shop.GetJsonAsync<JsonElement>("/api/v1/batches/analysis")).EnumerateArray().Single();
        Assert.Equal(("AZ1", 10m, 3m, 7m, 420m, "Shiv Pharma"), (row.GetProperty("batchNo").GetString(), row.GetProperty("received").GetDecimal(), row.GetProperty("sold").GetDecimal(),
            row.GetProperty("inHand").GetDecimal(), row.GetProperty("value").GetDecimal(), row.GetProperty("supplier").GetString()));

        var group = (await shop.GetJsonAsync<JsonElement>("/api/v1/batches/expiring-by-supplier?days=90")).EnumerateArray().Single();
        Assert.Equal("Shiv Pharma", group.GetProperty("supplier").GetString());
        Assert.Equal(420m, group.GetProperty("value").GetDecimal());
    }
}
