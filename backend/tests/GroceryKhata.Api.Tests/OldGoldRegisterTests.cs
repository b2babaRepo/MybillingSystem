using System.Net;
using System.Net.Http.Headers;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>The old gold register: old metal bought on bills and on vouchers in one list, with totals by metal.</summary>
[Collection(ApiCollection.Name)]
public sealed class OldGoldRegisterTests(ApiFactory api)
{
    [Fact]
    public async Task Old_metal_from_bills_and_vouchers_is_listed_with_seller_PAN_and_totals_and_cancelled_bills_drop_out()
    {
        var (shop, _) = await api.SignUpGstAsync("Purana Sona Jewellers");
        await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 14_000m, buyPerGram = 13_500m }, new { metal = "silver", purity = 999, sellPerGram = 95m, buyPerGram = 90m } } });
        var customer = await (await shop.PostJsonAsync("/api/v1/customers", new { id = Guid.CreateVersion7(), name = "Sita Devi" })).ReadAsync<CustomerDto>();

        async Task<Guid> SellAsync(string name, object old, Guid? customerId = null)
        {
            var piece = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name, metal = "gold", purity = 916, gross = 6m, makingType = "per_gram", makingValue = 400m })).ReadAsync<JewelleryPieceDto>();
            var body = new { lines = new[] { new { pieceId = piece.Id } }, oldMetal = new[] { old } };
            var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", body)).ReadAsync<JewelleryQuoteDto>();
            var billId = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId, customerId, body.lines, body.oldMetal, moneyPaid = quote.ToPay, mode = "upi" })).EnsureSuccessStatusCode();
            return billId;
        }

        var kept = await SellAsync("Chain", new { description = "Old bangle", metal = "gold", gross = 5m, reading = 87.5m, deductionPercent = 2m }, customer.Id);
        var cancelled = await SellAsync("Ring", new { description = "Old ear tops", metal = "gold", gross = 3m, reading = 75m, deductionPercent = 0m });
        (await shop.PostJsonAsync($"/api/v1/bills/{cancelled}/cancel", new { reason = "Wrong piece" })).EnsureSuccessStatusCode();
        var voucher = await (await shop.PostJsonAsync("/api/v1/jewellery/old-metal-vouchers", new
        {
            id = Guid.CreateVersion7(), sellerName = "Ramesh Kumar", pan = "ABCDE1234F", mode = "bank",
            oldMetal = new object[] { new { description = "Old chain", metal = "gold", gross = 10m, reading = 91.6m, deductionPercent = 0m }, new { description = "Payal", metal = "silver", gross = 100m, reading = 80m, deductionPercent = 0m } },
        })).ReadAsync<OldMetalVoucherDto>();

        var register = await shop.GetJsonAsync<OldMetalRegisterDto>("/api/v1/jewellery/reports/old-metal");
        Assert.Equal(3, register.Rows.Count);
        Assert.DoesNotContain(register.Rows, r => r.BillId == cancelled);

        var onBill = register.Rows.Single(r => r.Source == "bill");
        // 5 g × 87.5% = 4.375 g fine × ₹13,500 = ₹59,062.50, less 2% = ₹57,881.25.
        Assert.Equal((kept, "Sita Devi", "Old bangle", 4.375m, 57_881.25m), (onBill.BillId!.Value, onBill.Name, onBill.Description, onBill.Fine, onBill.Value));
        var chain = register.Rows.Single(r => r.Metal == "gold" && r.Source == "voucher");
        Assert.Equal(($"V-{voucher.Number}", "Ramesh Kumar", "ABCDE1234F", 9.16m, 123_660m), (chain.Ref, chain.Name, chain.Pan, chain.Fine, chain.Value));

        var gold = register.Totals.Single(t => t.Metal == "gold");
        Assert.Equal((2, 15m, 13.535m, 57_881.25m + 123_660m, 57_881.25m, 123_660m), (gold.Lots, gold.Gross, gold.Fine, gold.Value, gold.OnBills, gold.OnVouchers));
        var silver = register.Totals.Single(t => t.Metal == "silver");
        Assert.Equal((1, 80m, 7_200m), (silver.Lots, silver.Fine, silver.Value));

        // Last year's register is empty.
        var lastYear = await shop.GetJsonAsync<OldMetalRegisterDto>($"/api/v1/jewellery/reports/old-metal?fy={register.Fy - 1}");
        Assert.Empty(lastYear.Rows);
    }

    [Fact]
    public async Task Only_the_owner_sees_the_old_gold_register()
    {
        var (owner, _) = await api.SignUpGstAsync("Malik Jewellers");
        var phone = ApiFactory.NewPhone();
        (await owner.PostJsonAsync("/api/v1/shop/staff", new { name = "Raju", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<AuthResponse>();
        var staff = api.CreateClient();
        staff.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await staff.GetAsync("/api/v1/jewellery/reports/old-metal")).StatusCode);
    }
}
