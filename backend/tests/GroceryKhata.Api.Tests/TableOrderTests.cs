using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// Running tables in a restaurant or cafe: open a table, send KOTs, strike a dish off with a reason, move and join
/// tables, settle to one bill, and the owner's day list of every leak.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class TableOrderTests(ApiFactory api)
{
    [Fact]
    public async Task A_table_runs_on_kots_and_settles_to_one_bill_with_every_void_on_the_day_list()
    {
        var shop = await SignUpAsync("restaurant");
        var paneer = Guid.CreateVersion7();
        var naan = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = paneer, name = "Paneer Butter Masala", unit = "piece", sellingPrice = 280m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = naan, name = "Butter Naan", unit = "piece", sellingPrice = 60m })).EnsureSuccessStatusCode();

        var id = Guid.CreateVersion7();
        var order = await (await shop.PostJsonAsync("/api/v1/table-orders", new { id, table = "T1", covers = 4, waiter = "Ramesh" })).ReadAsync<TableOrderDto>();
        Assert.Equal(("T1", TableOrderKind.DineIn, TableOrderStatus.Open), (order.Table, order.Kind, order.Status));

        // Same table again (any case) is refused while it is open; the same request again is not a second table.
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync("/api/v1/table-orders", new { id = Guid.CreateVersion7(), table = "t1", covers = 2 })).StatusCode);
        Assert.Equal(id, (await (await shop.PostJsonAsync("/api/v1/table-orders", new { id, table = "T1", covers = 4 })).ReadAsync<TableOrderDto>()).Id);

        // Two KOTs: the menu price is used, the extra item not on the menu carries its own price.
        var kot1 = Guid.CreateVersion7();
        order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new
        {
            id = kot1, lines = new object[] { new { productId = paneer, quantity = 2m, note = "less spicy" }, new { productId = naan, quantity = 4m } },
        })).ReadAsync<TableOrderDto>();
        Assert.Equal(800m, order.Total); // 2 × ₹280 + 4 × ₹60 at menu price
        order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new
        {
            id = Guid.CreateVersion7(), lines = new object[] { new { name = "Masala Papad", quantity = 1m, unitPrice = 40m } },
        })).ReadAsync<TableOrderDto>();
        Assert.Equal(2, order.Kots.Count);
        Assert.True(order.Kots[1].Number > order.Kots[0].Number);
        var total = order.Total;

        // A void needs a reason; one naan of four is struck off.
        var naanLine = order.Kots[0].Lines.Single(l => l.ProductId == naan);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/lines/{naanLine.Id}/void", new { reason = "" })).StatusCode);
        order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/lines/{naanLine.Id}/void", new { reason = "Guest changed mind", quantity = 1m })).ReadAsync<TableOrderDto>();
        Assert.Equal(total - 60m, order.Total);

        (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kots/{kot1}/reprint", new { })).EnsureSuccessStatusCode();

        // Move to T4, then settle: one bill, counter = table, only live quantities.
        order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/move", new { table = "T4" })).ReadAsync<TableOrderDto>();
        Assert.Equal("T4", order.Table);
        var billId = Guid.CreateVersion7();
        order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/settle", new { billId, paidAmount = order.Total, mode = "upi" })).ReadAsync<TableOrderDto>();
        Assert.Equal((TableOrderStatus.Billed, billId), (order.Status, order.BillId));
        var bill = await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billId}");
        Assert.Equal(order.Total, bill.Bill.Total);
        Assert.Equal(3m, bill.Bill.Lines.Single(l => l.ProductId == naan).Quantity);
        Assert.Equal("T4", bill.Bill.Counter);

        // Closed: no more KOTs, and T4 is free again.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = naan, quantity = 1m } } })).StatusCode);
        Assert.Empty(await shop.GetJsonAsync<List<TableOrderDto>>("/api/v1/table-orders"));
        (await shop.PostJsonAsync("/api/v1/table-orders", new { id = Guid.CreateVersion7(), table = "T4", covers = 2 })).EnsureSuccessStatusCode();

        var day = await shop.GetJsonAsync<TableDaySummaryDto>($"/api/v1/table-orders/day?date={DateOnly.FromDateTime(DateTime.Now):yyyy-MM-dd}");
        Assert.Equal((1, 4, order.Total), (day.Billed, day.Covers, day.Sales));
        var v = Assert.Single(day.Voids);
        Assert.Equal(("Butter Naan", 1m, 60m, "Guest changed mind"), (v.Name, v.Quantity, v.Amount, v.Reason));
        Assert.Equal((1, 1), (day.Reprints, day.StillOpen));
        Assert.Equal("Ramesh", Assert.Single(day.ByWaiter).Waiter);
    }

    [Fact]
    public async Task Joined_tables_bill_together_and_a_helper_cannot_cancel_a_table_with_food_on_it()
    {
        var shop = await SignUpAsync("restaurant");
        var coffee = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = coffee, name = "Cold Coffee", unit = "piece", sellingPrice = 150m })).EnsureSuccessStatusCode();
        var a = Guid.CreateVersion7();
        var b = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = a, table = "C1", covers = 2 });
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = b, table = "C2", covers = 3 });
        await shop.PostJsonAsync($"/api/v1/table-orders/{a}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = coffee, quantity = 2m } } });
        await shop.PostJsonAsync($"/api/v1/table-orders/{b}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = coffee, quantity = 1m } } });

        // Moving C1 onto busy C2 by name is refused; joining it is allowed.
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"/api/v1/table-orders/{a}/move", new { table = "C2" })).StatusCode);
        var joined = await (await shop.PostJsonAsync($"/api/v1/table-orders/{a}/move", new { intoOrderId = b })).ReadAsync<TableOrderDto>();
        Assert.Equal((450m, 5, 2), (joined.Total, joined.Covers, joined.Kots.Count));
        Assert.Single(await shop.GetJsonAsync<List<TableOrderDto>>("/api/v1/table-orders"));

        // A helper can take orders and strike off with a reason, but not cancel a table that has food on it.
        var helper = await HelperAsync(shop);
        var parcel = await (await helper.PostJsonAsync("/api/v1/table-orders", new { id = Guid.CreateVersion7(), kind = "parcel" })).ReadAsync<TableOrderDto>();
        Assert.StartsWith("Parcel", parcel.Table);
        Assert.Equal(HttpStatusCode.Forbidden, (await helper.PostJsonAsync($"/api/v1/table-orders/{b}/cancel", new { reason = "Walked out" })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await helper.GetAsync("/api/v1/table-orders/day")).StatusCode);
        (await helper.PostJsonAsync($"/api/v1/table-orders/{parcel.Id}/cancel", new { })).EnsureSuccessStatusCode(); // nothing on it

        var cancelled = await (await shop.PostJsonAsync($"/api/v1/table-orders/{b}/cancel", new { reason = "Walked out without paying" })).ReadAsync<TableOrderDto>();
        Assert.Equal(TableOrderStatus.Cancelled, cancelled.Status);
        var day = await shop.GetJsonAsync<TableDaySummaryDto>($"/api/v1/table-orders/day?date={DateOnly.FromDateTime(DateTime.Now):yyyy-MM-dd}");
        Assert.Contains(day.Cancelled, c => c.CancelReason == "Walked out without paying" && c.Total == 450m);
        Assert.DoesNotContain(day.Cancelled, c => c.CancelReason!.StartsWith("Joined"));
    }

    [Fact]
    public async Task A_food_shop_keeps_its_14_digit_FSSAI_number_for_the_bill()
    {
        var shop = await SignUpAsync("restaurant");
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync("/api/v1/shop/print", new { theme = "classic", fssaiNo = "12345" })).StatusCode);
        (await shop.PutAsJsonAsync("/api/v1/shop/print", new { theme = "classic", fssaiNo = "1222 4008 000123" })).EnsureSuccessStatusCode();
        Assert.Equal("12224008000123", (await shop.GetJsonAsync<GroceryKhata.Api.Shops.BillPrintDto>("/api/v1/shop/print")).FssaiNo);
        (await shop.PutAsJsonAsync("/api/v1/shop/print", new { theme = "classic", fssaiNo = "" })).EnsureSuccessStatusCode();
        Assert.Null((await shop.GetJsonAsync<GroceryKhata.Api.Shops.BillPrintDto>("/api/v1/shop/print")).FssaiNo);
    }

    private async Task<HttpClient> SignUpAsync(string type)
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = $"Tables {type} {Guid.NewGuid():N}"[..30], fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }

    private async Task<HttpClient> HelperAsync(HttpClient shop)
    {
        var phone = ApiFactory.NewPhone();
        (await shop.PostJsonAsync("/api/v1/shop/staff", new { name = "Raju", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<AuthResponse>();
        var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return helper;
    }
}
