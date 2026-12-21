using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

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

        var day = await shop.GetJsonAsync<TableDaySummaryDto>($"/api/v1/table-orders/day?date={DateOnly.FromDateTime(IndiaClock.Now):yyyy-MM-dd}");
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
        var day = await shop.GetJsonAsync<TableDaySummaryDto>($"/api/v1/table-orders/day?date={DateOnly.FromDateTime(IndiaClock.Now):yyyy-MM-dd}");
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

    [Fact]
    public async Task A_swiggy_order_is_billed_without_GST_and_goes_to_table_14b_not_b2cs()
    {
        var (shop, _) = await api.SignUpGstAsync("App Orders Kitchen");
        var biryani = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = biryani, name = "Veg Biryani", unit = "piece", sellingPrice = 210m, gstRate = 5m, hsnCode = "996331" })).EnsureSuccessStatusCode();

        // A dine-in table pays 5% GST as usual.
        var dine = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = dine, table = "T2", covers = 1 });
        await shop.PostJsonAsync($"/api/v1/table-orders/{dine}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = biryani, quantity = 1m } } });
        var dineBill = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/table-orders/{dine}/settle", new { billId = dineBill, paidAmount = 210m, mode = "cash" })).EnsureSuccessStatusCode();
        Assert.Equal(5m, Assert.Single((await shop.GetJsonAsync<BillView>($"/api/v1/bills/{dineBill}")).Bill.Lines).GstRate);

        // Two Swiggy orders: section 9(5), so no GST on the bill; a bad app GSTIN is refused, and a dine-in can't carry one.
        var app = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = app, kind = "swiggy" });
        await shop.PostJsonAsync($"/api/v1/table-orders/{app}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = biryani, quantity = 2m } } });
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/table-orders/{app}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 420m, mode = "upi", operatorGstin = "12345" })).StatusCode);
        var appBill = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/table-orders/{app}/settle", new { billId = appBill, paidAmount = 420m, mode = "upi", operatorGstin = "27AAFCB7707D1ZU" })).EnsureSuccessStatusCode();
        var bill = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{appBill}")).Bill;
        var line = Assert.Single(bill.Lines);
        Assert.Equal((null, "996331", 420m), (line.GstRate, line.HsnCode, bill.Total));
        Assert.Equal(("Swiggy", "27AAFCB7707D1ZU"), (bill.EcoOperator, bill.EcoGstin));

        var month = DateTime.UtcNow.AddHours(5.5).ToString("yyyy-MM");
        var gst = await shop.GetJsonAsync<GstMonthDto>($"/api/v1/gst/month?month={month}");
        Assert.Equal(new AppSalesDto("Swiggy", "27AAFCB7707D1ZU", 1, 420m), Assert.Single(gst.AppSales!));
        Assert.Equal(10m, gst.Cgst + gst.Sgst); // only the dine-in bill: ₹210 with 5% in it
        Assert.DoesNotContain(gst.Checks, c => c.Code == "noRate");

        var file = (await shop.GetJsonAsync<System.Text.Json.JsonElement>($"/api/v1/gst/gstr1.json?month={month}")).GetProperty("file");
        var b2cs = Assert.Single(file.GetProperty("b2cs").EnumerateArray());
        Assert.Equal(200m, b2cs.GetProperty("txval").GetDecimal());
        var paytx = Assert.Single(file.GetProperty("supeco").GetProperty("paytx").EnumerateArray());
        Assert.Equal(("27AAFCB7707D1ZU", 420m), (paytx.GetProperty("etin").GetString(), paytx.GetProperty("suppval").GetDecimal()));
    }

    [Fact]
    public async Task A_dish_takes_its_raw_materials_off_stock_and_a_cancelled_bill_puts_them_back()
    {
        var shop = await SignUpAsync("restaurant");
        var paneer = Guid.CreateVersion7();
        var oil = Guid.CreateVersion7();
        var dish = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = paneer, name = "Paneer", unit = "kg", sellingPrice = 400m, costPrice = 360m, openingStock = 5m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = oil, name = "Refined oil", unit = "litre", sellingPrice = 150m, costPrice = 140m, openingStock = 10m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dish, name = "Paneer Tikka", unit = "piece", sellingPrice = 260m })).EnsureSuccessStatusCode();

        // A material can't be listed twice, and a dish can't be its own material.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync("/api/v1/dish-recipes", new { dishId = dish, parts = new[] { new { ingredientId = dish, perPortion = 1m } } }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync("/api/v1/dish-recipes", new { dishId = dish, parts = new[] { new { ingredientId = paneer, perPortion = 0.15m }, new { ingredientId = oil, perPortion = 0.02m } } }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var recipe = Assert.Single(await shop.GetJsonAsync<List<DishRecipeDto>>("/api/v1/dish-recipes"));
        Assert.Equal((2, (decimal?)56.8m), (recipe.Parts.Count, recipe.CostPerPortion)); // 0.15 × 360 + 0.02 × 140

        var id = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id, table = "T3", covers = 3 });
        await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = dish, quantity = 3m } } });
        var billId = Guid.CreateVersion7();
        // The service charge is the guest's choice: asked for here, 10% of ₹780, printed as voluntary.
        (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/settle", new { billId, paidAmount = 858m, mode = "cash", serviceChargePercent = 10m })).EnsureSuccessStatusCode();
        var bill = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billId}")).Bill;
        Assert.Equal(858m, bill.Total);
        Assert.Contains(bill.Lines, l => l.Name == "Service charge 10% (voluntary)" && l.Amount == 78m);

        Assert.Equal(4.55m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{paneer}")).Stock); // 5 − 3 × 0.15
        Assert.Equal(9.94m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{oil}")).Stock);  // 10 − 3 × 0.02

        (await shop.PostJsonAsync($"/api/v1/bills/{billId}/cancel", new { reason = "Wrong table billed" })).EnsureSuccessStatusCode();
        Assert.Equal(5m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{paneer}")).Stock);
        Assert.Equal(10m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{oil}")).Stock);
    }

    [Fact]
    public async Task No_service_charge_on_an_app_order_and_never_above_20_percent()
    {
        var shop = await SignUpAsync("restaurant");
        var app = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = app, kind = "zomato" });
        await shop.PostJsonAsync($"/api/v1/table-orders/{app}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { name = "Thali", quantity = 1m, unitPrice = 200m } } });
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/table-orders/{app}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 210m, mode = "upi", serviceChargePercent = 5m })).StatusCode);
        var dine = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = dine, table = "T9", covers = 2 });
        await shop.PostJsonAsync($"/api/v1/table-orders/{dine}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { name = "Thali", quantity = 1m, unitPrice = 200m } } });
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/table-orders/{dine}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 250m, mode = "cash", serviceChargePercent = 25m })).StatusCode);
    }

    [Fact]
    public async Task A_dish_without_a_price_never_reaches_the_table_free()
    {
        var shop = await SignUpAsync("restaurant");
        // The starting menu comes in without prices, as the shop's own list does.
        (await shop.PostJsonAsync("/api/v1/products/starter?type=restaurant", new { })).EnsureSuccessStatusCode();
        var menu = await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products");
        var dal = menu.Single(p => p.Name == "Dal makhani").Id;
        var naan = menu.Single(p => p.Name == "Butter naan").Id;
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/table-orders", new { id, table = "T9", covers = 2 })).EnsureSuccessStatusCode();

        // Sent without a price: refused, naming the dish. A helper can't price it: the owner sets it.
        var refused = await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new { id = Guid.CreateVersion7(), lines = new object[] { new { productId = dal, quantity = 1m } } });
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        Assert.Contains("Dal makhani", await refused.Content.ReadAsStringAsync());
        var helper = await HelperAsync(shop);
        var byHelper = await helper.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new { id = Guid.CreateVersion7(), lines = new object[] { new { productId = dal, quantity = 1m, unitPrice = 500m } } });
        Assert.Equal(HttpStatusCode.BadRequest, byHelper.StatusCode);
        Assert.Contains("owner", await byHelper.Content.ReadAsStringAsync());

        // The owner prices them on the KOT: billed at those prices, and they become the menu prices.
        var order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new
        {
            id = Guid.CreateVersion7(), lines = new object[] { new { productId = dal, quantity = 1m, unitPrice = 220m }, new { productId = naan, quantity = 2m, unitPrice = 40m } },
        })).ReadAsync<TableOrderDto>();
        Assert.Equal(300m, order.Total);
        Assert.Equal(220m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{dal}")).SellingPrice);
        Assert.Equal(40m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{naan}")).SellingPrice);
        // An owner's price for a dish that already has one is for this table only.
        order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new { id = Guid.CreateVersion7(), lines = new object[] { new { productId = naan, quantity = 1m, unitPrice = 30m } } })).ReadAsync<TableOrderDto>();
        Assert.Equal(330m, order.Total);
        Assert.Equal(40m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{naan}")).SellingPrice);
    }

    [Fact]
    public async Task A_dish_sent_at_nothing_before_the_fix_takes_the_menu_price_at_the_bill_or_stops_it()
    {
        var shop = await SignUpAsync("restaurant");
        var shopId = Assert.Single((await shop.GetJsonAsync<MeResponse>("/api/v1/auth/me")).Memberships).ShopId;
        var dal = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dal, name = "Dal Makhani", unit = "piece", sellingPrice = 220m })).EnsureSuccessStatusCode();
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/table-orders", new { id, table = "T7", covers = 2 })).EnsureSuccessStatusCode();
        var order = await (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/kot", new
        {
            id = Guid.CreateVersion7(), lines = new object[] { new { productId = dal, quantity = 1m }, new { name = "Raita", quantity = 1m, unitPrice = 60m } },
        })).ReadAsync<TableOrderDto>();

        // As the old app left them: both lines sent at ₹0.
        using (var scope = api.Services.CreateScope())
        {
            scope.ServiceProvider.GetRequiredService<GroceryKhata.Api.Common.TenantContext>().SetShop(shopId);
            var db = scope.ServiceProvider.GetRequiredService<GroceryKhata.Api.Persistence.AppDbContext>();
            var lineIds = order.Kots.SelectMany(k => k.Lines).Select(l => l.Id).ToList();
            Assert.Equal(2, await db.KotLines.Where(l => lineIds.Contains(l.Id)).ExecuteUpdateAsync(u => u.SetProperty(l => l.UnitPrice, 0m)));
        }

        // Raita has no menu price to fall back on: the bill stops and names it.
        var stopped = await shop.PostJsonAsync($"/api/v1/table-orders/{id}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 220m, mode = "cash" });
        Assert.Equal(HttpStatusCode.BadRequest, stopped.StatusCode);
        var stoppedBody = await stopped.Content.ReadAsStringAsync();
        Assert.True(stoppedBody.Contains("Raita"), stoppedBody);

        // Struck off, the rest bills with the dal at today's menu price: nothing goes free.
        var raita = order.Kots.SelectMany(k => k.Lines).Single(l => l.Name == "Raita");
        (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/lines/{raita.Id}/void", new { reason = "No price" })).EnsureSuccessStatusCode();
        var billId = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/table-orders/{id}/settle", new { billId, paidAmount = 220m, mode = "cash" })).EnsureSuccessStatusCode();
        Assert.Equal(220m, (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billId}")).Bill.Total);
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
