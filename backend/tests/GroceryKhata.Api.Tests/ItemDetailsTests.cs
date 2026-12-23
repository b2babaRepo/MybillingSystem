using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class ItemDetailsTests(ApiFactory api)
{
    private const string Machine = "Model: RT-180\nEngine no.: SAMPLE-001\nChassis no.: SAMPLE-002\nColour: Green";

    [Fact]
    public async Task One_machines_numbers_leave_the_item_when_it_is_sold()
    {
        var (shop, _) = await api.SignUpAsync("Details Agri");
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id, name = "Rotavator 6 ft", unit = "piece", sellingPrice = 90000m, openingStock = 2m, billDetails = Machine })).EnsureSuccessStatusCode();
        async Task<string?> Kept() => (await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products")).Single(p => p.Id == id).BillDetails;
        Assert.Equal(Machine, await Kept());

        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = 90000m, lines = new[] { new { productId = id, name = "Rotavator 6 ft", quantity = 1m, unitPrice = 90000m, description = Machine } } })).EnsureSuccessStatusCode();

        Assert.Equal("Model: RT-180\nColour: Green", await Kept());
    }

    [Fact]
    public async Task An_item_kept_by_serial_puts_the_numbers_on_the_machine()
    {
        var (shop, _) = await api.SignUpAsync("Details Serial Agri");
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id, name = "Rotavator 7 ft", unit = "piece", sellingPrice = 95000m, openingStock = 1m, tracksSerials = true, billDetails = Machine })).EnsureSuccessStatusCode();

        Assert.Equal("Model: RT-180\nColour: Green", (await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products")).Single(p => p.Id == id).BillDetails);
        var unit = Assert.Single(await shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={id}"));
        Assert.Equal(("SAMPLE-002", "Engine no.: SAMPLE-001\nChassis no.: SAMPLE-002"), (unit.SerialNo, unit.Details));

        var changed = await (await shop.PostJsonAsync($"/api/v1/serials/{unit.Id}/details", new { details = " Engine no.: SAMPLE-009 " })).ReadAsync<SerialDto>();
        Assert.Equal("Engine no.: SAMPLE-009", changed.Details);
        var (other, _) = await api.SignUpAsync("Details Other Shop");
        Assert.Equal(System.Net.HttpStatusCode.NotFound, (await other.PostJsonAsync($"/api/v1/serials/{unit.Id}/details", new { details = "x" })).StatusCode);
    }

    [Theory]
    [InlineData("Engine no.: 1", "Engine no.: 2", "Engine no.: 1")]
    [InlineData("Engine no.: 1", "Engine no.: 1\nColour: Red", null)]
    [InlineData("Colour: Red", "Colour: Red", "Colour: Red")]
    [InlineData("Colour: Red", null, "Colour: Red")]
    public void Only_what_was_sold_goes(string had, string? sold, string? left) => Assert.Equal(left, BillTexts.AfterSale(had, sold));
}
