using GroceryKhata.Helper.Browser;
using GroceryKhata.Helper.Core;
using Microsoft.Playwright;

namespace GroceryKhata.Helper.Tests;

/// <summary>Place Order against the stand-in portal: PO searched first, filled in the portal's units, never submitted by the helper.</summary>
public sealed class OrderTests : IDisposable
{
    private readonly FillerTests fillers = new();
    private readonly string shots = Path.Combine(Path.GetTempPath(), "helper-tests", "order-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        fillers.Dispose();
        try
        {
            Directory.Delete(shots, recursive: true);
        }
        catch (IOException)
        {
        }
    }

    internal static Recipe WithOrder() => FillerTests.StandInRecipe() with
    {
        Order = new RecipeOrder("https://portal.test/order.html",
        [
            new("poNo", "#poNo", FieldKind.Text, "order.poNo", Required: true),
            new("poDate", "#poDate", FieldKind.Date, "order.poDate", Required: true),
            new("orderTo", "#orderTo", FieldKind.Select, "order.orderTo"),
            new("orderPlType", "#orderPlType", FieldKind.Select, "order.orderPlType", Required: true),
            new("remarks", "#remarks", FieldKind.Text, "order.remarks"),
        ],
        new RecipeLines("#addItem", "#oRows tr",
        [
            new("item", "#oItem", FieldKind.Text, "line.itemCode", Required: true),
            new("uom", "#oUom", FieldKind.Select, "line.uom", Required: true),
            new("qty", "#oQty", FieldKind.Text, "line.quantity", Required: true),
            new("rate", "#oRate", FieldKind.Text, "line.rate"),
        ], SaveButton: "#oSave"),
        "#oTotal", "#oSubmit",
        new RecipeSearch("https://portal.test/orderSearch.html", "#q", "#go", "#found tr", "#none:visible", ".inv", ".date", ".trn"),
        new RecipeSuccess("#oSaved", @"Trn No:\s*(\S+)"),
        new RecipeOrderStatus(".status", new Dictionary<string, string>
        {
            ["Not Received"] = "notReceived", ["Part Delivery Under Transit"] = "partInTransit", ["Part Delivery"] = "partDelivered",
            ["Full Delivery Under Transit"] = "fullInTransit", ["Fulfilled"] = "fulfilled", ["Cancelled"] = "cancelled",
        }, TransporterCell: ".tr", LrNoCell: ".lr")),
    };

    private static PortalOrder Order(string firstCode = "HHTLFA1", decimal? total = 9695m) => new(Guid.NewGuid(), "PO-12", new DateOnly(2026, 12, 4), "Mumbai WH", "Regular", "Fresh",
        "Urgent", [new PortalOrderLine(Guid.NewGuid(), firstCode, "TASKI R6 2X5L", "CASE", 2.5m, 3518m), new PortalOrderLine(Guid.NewGuid(), "HHR2", "TASKI R2 1L", "PCS", 3m, 300m)],
        total);

    private static Task<(string Banner, string Colour)> DealerAsync(IPage page, string click) => Task.Run(async () =>
    {
        await page.Locator("#gk-banner").WaitForAsync(new LocatorWaitForOptions { Timeout = 60_000 });
        var banner = await page.Locator("#gk-banner").InnerTextAsync();
        var colour = await page.EvaluateAsync<string>("() => document.getElementById('gk-banner').style.background");
        await page.ClickAsync(click, new PageClickOptions { Force = true });
        return (banner, colour);
    });

    [Fact]
    public async Task An_order_is_filled_in_the_portals_units_the_dealer_submits_and_a_second_send_finds_it_instead()
    {
        var (filler, _) = await fillers.OpenAsync(WithOrder());
        await using var _f = filler;
        var page = filler.Page;
        var dealer = DealerAsync(page, "#oSubmit");
        var first = await filler.PlaceOrderAsync(Order(), testMode: false, shots, TimeSpan.FromSeconds(60));
        var (banner, colour) = await dealer;

        Assert.Equal((DealerChoice.Submitted, "SO2612077"), (first.Dealer!.Choice, first.Dealer.TrnNo));
        Assert.Contains("HHTLFA1 × 2.5 CASE; HHR2 × 3 PCS", banner, StringComparison.Ordinal);
        Assert.Contains("21, 128, 61", colour, StringComparison.Ordinal);
        Assert.Equal(("PO-12", "04/12/2026", "Mumbai WH", "Fresh"),
            (await page.InputValueAsync("#poNo"), await page.InputValueAsync("#poDate"), await page.InputValueAsync("#orderTo"), await page.InputValueAsync("#orderPlType")));

        // Sent again (say the helper crashed right after Submit): the search finds it, nothing is typed.
        var second = await filler.PlaceOrderAsync(Order(), testMode: false, shots, TimeSpan.FromSeconds(60));
        Assert.Equal("SO2612077", second.Found!.TrnNo);
        Assert.Null(second.Dealer);
    }

    [Fact]
    public async Task A_line_that_goes_in_twice_stops_and_a_total_that_differs_turns_the_banner_red_with_submit_covered_in_test_mode()
    {
        var (filler, _) = await fillers.OpenAsync(WithOrder());
        await using var _f = filler;
        Assert.Equal(new FillResult(false, null, "rowCount", "item"), (await filler.PlaceOrderAsync(Order("DOUBLE"), testMode: true, shots)).Stop);

        var page = filler.Page;
        var dealer = DealerAsync(page, "#gk-next");
        var outcome = await filler.PlaceOrderAsync(Order(total: 9000m), testMode: true, shots, TimeSpan.FromSeconds(60));
        var (banner, colour) = await dealer;

        Assert.Equal(DealerChoice.Next, outcome.Dealer!.Choice);
        Assert.Contains("ours is ₹9,000.00", banner, StringComparison.Ordinal);
        Assert.Contains("185, 28, 28", colour, StringComparison.Ordinal);
        Assert.False(await page.EvaluateAsync<bool>("() => window.placed === true"));
    }

    [Fact]
    public void A_recipe_without_a_place_order_screen_refuses_orders()
    {
        Assert.Throws<RecipeRefusedException>(() => FillPlan.ForOrder(FillerTests.StandInRecipe(), Order()));
        var (_, lines) = FillPlan.ForOrder(WithOrder(), Order());
        Assert.Equal(["HHTLFA1", "CASE", "2.5", "3518.00"], lines[0].Select(s => s.Value));
    }

    [Fact]
    public async Task Order_status_is_only_read_from_the_portal_and_mapped_with_the_lorry_and_unknown_words_give_no_code()
    {
        var (filler, _) = await fillers.OpenAsync(WithOrder());
        await using var _f = filler;
        var page = filler.Page;
        await page.GotoAsync("https://portal.test/orderSearch.html");
        await page.EvaluateAsync("""
            () => localStorage.setItem('orders', JSON.stringify([
              { inv: 'PO-12', date: '04/12/2026', trn: 'SO2612077', status: 'Full Delivery Under Transit', tr: 'VRL', lr: 'LR-551' },
              { inv: 'PO-13', date: '04/12/2026', trn: 'SO2612078', status: 'On Hold' }]))
            """);
        var before = await page.EvaluateAsync<string>("() => localStorage.getItem('orders')");

        Assert.Equal(new OrderStatusRead("fullInTransit", "Full Delivery Under Transit", "VRL", "LR-551", null),
            await filler.ReadOrderStatusAsync("PO-12", new DateOnly(2026, 12, 4)));
        Assert.Equal(new OrderStatusRead(null, "On Hold", null, null, null), await filler.ReadOrderStatusAsync("PO-13", new DateOnly(2026, 12, 4)));
        Assert.Null(await filler.ReadOrderStatusAsync("PO-99", new DateOnly(2026, 12, 4)));
        Assert.Equal(before, await page.EvaluateAsync<string>("() => localStorage.getItem('orders')"));
    }
}
