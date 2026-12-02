using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>How sold goods leave: pickup, own delivery or transporter (LR, vehicle, freight, e-way bill), and where they have got to.</summary>
[Collection(ApiCollection.Name)]
public sealed class SaleDispatchTests(ApiFactory api)
{
    private static async Task<Guid> BillAsync(HttpClient shop, decimal price)
    {
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Note counting machine", unit = "piece", sellingPrice = price, openingStock = 5m })).EnsureSuccessStatusCode();
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill, lines = new[] { new { productId = item, name = "Note counting machine", quantity = 1m, unitPrice = price } }, paidAmount = price, paymentMode = "cash" }))
            .EnsureSuccessStatusCode();
        return bill;
    }

    [Fact]
    public async Task A_big_bill_sent_by_transport_asks_for_the_e_way_bill_and_moves_from_packed_to_delivered()
    {
        var (shop, _) = await api.SignUpAsync();
        var bill = await BillAsync(shop, 60_000m);

        var fresh = await shop.GetJsonAsync<SaleDispatchDto>($"/api/v1/dispatch/bill/{bill}");
        Assert.Equal((DispatchStatus.Packed, 60_000m), (fresh.Status, fresh.Value));
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/dispatch/invoice/{bill}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/dispatch/bill/{Guid.NewGuid()}")).StatusCode);

        object Send(string status, string? eway, string? transporter = "VRL Logistics") => new
        {
            mode = "transport", status, transporter, lrNo = "LR-4471", vehicleNo = "mh 12 ab 3456", ewayBillNo = eway, freight = 850m, freightTerms = "to_pay",
            recipientName = "Sharma Jewellers", recipientPhone = "9822012345",
        };

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/dispatch/bill/{bill}", Send("in_transit", "1234"), ApiFactory.Json)).StatusCode);
        // Sent by transport with neither the transporter nor the LR written.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/dispatch/bill/{bill}", new { mode = "transport", status = "in_transit" }, ApiFactory.Json)).StatusCode);

        var sent = await (await shop.PutAsJsonAsync($"/api/v1/dispatch/bill/{bill}", Send("in_transit", "1812 3456 7890"), ApiFactory.Json)).ReadAsync<SaleDispatchDto>();
        Assert.Equal((DispatchStatus.InTransit, "MH12AB3456", "181234567890", FreightTerms.ToPay, false), (sent.Status, sent.VehicleNo, sent.EwayBillNo, sent.FreightTerms, sent.EwayNeeded));
        Assert.NotNull(sent.DispatchedAt);

        var done = await (await shop.PutAsJsonAsync($"/api/v1/dispatch/bill/{bill}", Send("delivered", "181234567890"), ApiFactory.Json)).ReadAsync<SaleDispatchDto>();
        // The sent time stays as it was (the database keeps microseconds, so compare to the millisecond).
        Assert.Equal(DispatchStatus.Delivered, done.Status);
        Assert.Equal(sent.DispatchedAt!.Value, done.DispatchedAt!.Value, TimeSpan.FromMilliseconds(1));
        Assert.NotNull(done.DeliveredAt);
    }

    [Fact]
    public async Task A_small_pickup_needs_no_e_way_bill_and_is_delivered_when_handed_over()
    {
        var (shop, _) = await api.SignUpAsync();
        var bill = await BillAsync(shop, 4_500m);
        Assert.False((await shop.GetJsonAsync<SaleDispatchDto>($"/api/v1/dispatch/bill/{bill}")).EwayNeeded);

        var picked = await (await shop.PutAsJsonAsync($"/api/v1/dispatch/bill/{bill}", new { mode = "pickup", status = "in_transit", transporter = "ignored", recipientName = "Ravi" }, ApiFactory.Json))
            .ReadAsync<SaleDispatchDto>();
        Assert.Equal((DispatchStatus.Delivered, (string?)null, "Ravi"), (picked.Status, picked.Transporter, picked.RecipientName));

        // Another shop can't see it.
        var (other, _) = await api.SignUpAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/v1/dispatch/bill/{bill}")).StatusCode);
    }
}
