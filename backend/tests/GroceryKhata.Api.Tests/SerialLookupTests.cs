using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

/// <summary>Finding a unit by serial when staff type only the last digits, or mix up O/0 and I/1.</summary>
[Collection(ApiCollection.Name)]
public sealed class SerialLookupTests(ApiFactory api)
{
    [Fact]
    public async Task Serial_search_matches_exact_then_last_digits_then_lookalikes_in_one_shop_only()
    {
        var (shop, _) = await api.SignUpAsync("Serial Search Agri");
        var pump = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = pump, name = "Pump", unit = "piece", sellingPrice = 9000m, openingStock = 3m, tracksSerials = true })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/serials/receive", new { productId = pump, serials = new[] { "KS-2024-00781", "MX10O5", "AB9999" } })).EnsureSuccessStatusCode();

        var exact = await shop.GetJsonAsync<SerialSearchDto>("/api/v1/serials/lookup?serial=ks%20202400781&search=true");
        Assert.True(exact.Exact);
        Assert.Equal("KS-2024-00781", Assert.Single(exact.Items).SerialNo);

        var tail = await shop.GetJsonAsync<SerialSearchDto>("/api/v1/serials/lookup?serial=0781&search=true");
        Assert.False(tail.Exact);
        Assert.Equal("KS-2024-00781", Assert.Single(tail.Items).SerialNo);

        // Typed with a zero and an L where the label has an O and a 1.
        var look = await shop.GetJsonAsync<SerialSearchDto>("/api/v1/serials/lookup?serial=MXL005&search=true");
        Assert.Equal("MX10O5", Assert.Single(look.Items).SerialNo);

        Assert.Empty((await shop.GetJsonAsync<SerialSearchDto>("/api/v1/serials/lookup?serial=999&search=true")).Items); // under 4: exact only

        var (other, _) = await api.SignUpAsync("Other Serial Shop");
        Assert.Empty((await other.GetJsonAsync<SerialSearchDto>("/api/v1/serials/lookup?serial=0781&search=true")).Items);
    }
}
