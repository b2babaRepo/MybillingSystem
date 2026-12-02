using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using Microsoft.Extensions.DependencyInjection;

namespace GroceryKhata.Api.Tests;

/// <summary>The customer confirms they got the goods: a code sent to their phone, or their signature.</summary>
[Collection(ApiCollection.Name)]
public sealed class HandoverProofTests(ApiFactory api)
{
    // A 1×1 PNG, standing in for a drawn signature.
    private const string Png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    private static async Task<Guid> BillAsync(HttpClient shop)
    {
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Gold testing machine", unit = "piece", sellingPrice = 75_000m, openingStock = 2m })).EnsureSuccessStatusCode();
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill, lines = new[] { new { productId = item, name = "Gold testing machine", quantity = 1m, unitPrice = 75_000m } }, paidAmount = 75_000m, paymentMode = "upi" }))
            .EnsureSuccessStatusCode();
        return bill;
    }

    [Fact]
    public async Task The_customer_reads_back_the_code_sent_to_their_phone_and_the_delivery_is_done()
    {
        var (shop, _) = await api.SignUpAsync();
        var bill = await BillAsync(shop);
        var phone = ApiFactory.NewPhone();
        (await shop.PutAsJsonAsync($"/api/v1/dispatch/bill/{bill}", new { mode = "transport", status = "in_transit", transporter = "VRL", recipientPhone = phone, ewayBillNo = "181234567890" }, ApiFactory.Json))
            .EnsureSuccessStatusCode();

        // No code typed and no signature: nothing to confirm with.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/confirm", new { })).StatusCode);

        // The code goes to the receiver's number on the delivery.
        var sent = await (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/code", new { })).ReadAsync<HandoverProofDto>();
        Assert.EndsWith(phone[^3..], sent.CodeSentTo);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/code", new { })).StatusCode);

        var code = api.Services.GetRequiredService<DevSmsSender>().LastCodeFor(PhoneNumber.Normalize(phone)!)!;
        var wrong = code == "000000" ? "111111" : "000000";
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/confirm", new { code = wrong })).StatusCode);

        var proof = await (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/confirm", new { code })).ReadAsync<HandoverProofDto>();
        Assert.Equal(ProofKind.Otp, proof.Proof);
        Assert.NotNull(proof.ProvedAt);

        var dispatch = await shop.GetJsonAsync<SaleDispatchDto>($"/api/v1/dispatch/bill/{bill}");
        Assert.Equal(DispatchStatus.Delivered, dispatch.Status);
        Assert.NotNull(dispatch.DeliveredAt);
    }

    [Fact]
    public async Task Five_wrong_codes_lock_the_code_and_a_signature_needs_a_name()
    {
        var (shop, _) = await api.SignUpAsync();
        var bill = await BillAsync(shop);
        var phone = ApiFactory.NewPhone();
        (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/code", new { phone })).EnsureSuccessStatusCode();
        var code = api.Services.GetRequiredService<DevSmsSender>().LastCodeFor(PhoneNumber.Normalize(phone)!)!;
        var wrong = code == "000000" ? "111111" : "000000";
        for (var i = 0; i < HandoverProofEndpoints.MaxTries; i++)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/confirm", new { code = wrong })).StatusCode);
        }

        // Even the right code is refused now.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/confirm", new { code })).StatusCode);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/confirm", new { signatureDataUrl = Png })).StatusCode);
        var signed = await (await shop.PostJsonAsync($"/api/v1/handover/bill/{bill}/confirm", new { signatureDataUrl = Png, signedBy = "Mehul Soni" })).ReadAsync<HandoverProofDto>();
        Assert.Equal((ProofKind.Signature, "Mehul Soni"), (signed.Proof!.Value, signed.SignedBy));
        Assert.StartsWith("data:image/png;base64,", signed.SignatureDataUrl);

        // A signed pickup is delivered, with the signer as receiver; another shop can't see it.
        Assert.Equal("Mehul Soni", (await shop.GetJsonAsync<SaleDispatchDto>($"/api/v1/dispatch/bill/{bill}")).RecipientName);
        var (other, _) = await api.SignUpAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/v1/handover/bill/{bill}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/handover/order/{bill}")).StatusCode);
    }
}
