using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A technician's bag: parts moved into it, used on a job out of it, and counted at the end of the day.</summary>
[Collection(ApiCollection.Name)]
public sealed class TechnicianBagTests(ApiFactory api)
{
    [Fact]
    public async Task Parts_used_on_a_job_come_out_of_the_bag_and_the_daily_count_shows_what_is_short()
    {
        var (shop, _) = await api.SignUpAsync("Bank-tech Services");
        var phone = ApiFactory.NewPhone();
        (await shop.PostJsonAsync("/api/v1/shop/staff", new { name = "Suresh", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var suresh = (await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<AuthResponse>()).User.Id;

        // A store room can't be "carried" by someone outside the shop; Suresh's bag can.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/godowns", new { id = Guid.CreateVersion7(), name = "Stranger's bag", technicianUserId = Guid.NewGuid() })).StatusCode);
        var bag = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/godowns", new { id = bag, name = "Suresh's bag", technicianUserId = suresh })).EnsureSuccessStatusCode();
        var listed = Assert.Single(await shop.GetJsonAsync<List<GodownDto>>("/api/v1/godowns"));
        Assert.Equal((suresh, "Suresh", (DateTimeOffset?)null), (listed.TechnicianUserId!.Value, listed.TechnicianName, listed.LastCountedAt));

        var sensor = Guid.CreateVersion7();
        var roller = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = sensor, name = "UV sensor", unit = "piece", sellingPrice = 900m, costPrice = 500m, openingStock = 10m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = roller, name = "Feed roller", unit = "piece", sellingPrice = 400m, costPrice = 150m, openingStock = 10m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/godowns/transfers", new { id = Guid.CreateVersion7(), fromGodownId = (Guid?)null, toGodownId = bag, lines = new[] { new { productId = sensor, quantity = 3m }, new { productId = roller, quantity = 4m } } }))
            .EnsureSuccessStatusCode();

        var job = await (await shop.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title = "Note counter not feeding", price = 1200m })).ReadAsync<JobDetail>();

        // More than the bag holds is refused, and nothing is taken.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/jobs/{job.Job.Id}/material", new { id = Guid.CreateVersion7(), productId = sensor, quantity = 5m, bagId = bag })).StatusCode);
        (await shop.PostJsonAsync($"/api/v1/jobs/{job.Job.Id}/material", new { id = Guid.CreateVersion7(), productId = sensor, quantity = 1m, bagId = bag })).EnsureSuccessStatusCode();

        var stock = await shop.GetJsonAsync<List<PlaceStockDto>>("/api/v1/godowns/stock");
        var sensorStock = stock.Single(s => s.ProductId == sensor);
        Assert.Equal((9m, 2m, 7m), (sensorStock.Total, sensorStock.Godowns[bag], sensorStock.Shelf));

        // Evening count: 2 sensors there as expected, but only 3 of the 4 rollers.
        var count = await (await shop.PostJsonAsync($"/api/v1/godowns/{bag}/counts", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = sensor, counted = 2m }, new { productId = roller, counted = 3m } } }))
            .ReadAsync<CountDto>();
        Assert.Equal((1, 150m), (count.ShortItems, count.ShortValue));
        var rollerLine = count.Lines.Single(l => l.ProductId == roller);
        Assert.Equal((4m, 3m, -1m), (rollerLine.Expected, rollerLine.Counted, rollerLine.Difference));

        // Left out of a count means not found: a sensor count alone shows the rollers all missing.
        var partial = await (await shop.PostJsonAsync($"/api/v1/godowns/{bag}/counts", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = sensor, counted = 2m } } })).ReadAsync<CountDto>();
        Assert.Equal(-4m, partial.Lines.Single(l => l.ProductId == roller).Difference);

        var after = Assert.Single(await shop.GetJsonAsync<List<GodownDto>>("/api/v1/godowns"));
        Assert.Equal(1, after.LastShortItems);
        Assert.NotNull(after.LastCountedAt);
        Assert.Equal(2, (await shop.GetJsonAsync<List<CountDto>>($"/api/v1/godowns/{bag}/counts")).Count);
    }
}
