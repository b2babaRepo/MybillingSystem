using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;

namespace GroceryKhata.Api.Tests;

/// <summary>What a chemist met on the live app: brands without their schedule, two batches at two MRPs, prescription medicines in the online store.</summary>
[Collection(ApiCollection.Name)]
public sealed class MedicalShopTests(ApiFactory api)
{
    private async Task<(HttpClient Shop, string Slug)> ShopAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Verma Medical", fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type = "medical" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return (client, auth.Memberships.Single().ShopSlug);
    }

    private static string Month(int add) => IndiaClock.Today.AddMonths(add).ToString("yyyy-MM");

    [Theory]
    [InlineData("Alprax 0.25 Tablet", "Brain & nerves", DrugSchedule.H1)]
    [InlineData("Zifi 200 Tablet", "Antibiotics & infections", DrugSchedule.H1)]
    [InlineData("Ultracet Tablet", "Fever & pain", DrugSchedule.H1)]
    [InlineData("Moxicip / Vigamox Eye Drops", "Eye, ear & mouth", DrugSchedule.H1)]
    [InlineData("Mifepristone/Misoprostol kit (MTP Kit)", "Women's health", DrugSchedule.H)]
    [InlineData("Montair-LC Tablet", "Cold, cough & allergy", DrugSchedule.H)]
    [InlineData("Augmentin 625 Duo Tablet", "Antibiotics & infections", DrugSchedule.H)]
    [InlineData("Pan 40 Tablet", "Stomach & digestion", DrugSchedule.H)]
    [InlineData("Insulin syringe 1ml (40U/100U)", "Diabetes", null)]
    [InlineData("Candid Dusting Powder 100 g", "Antibiotics & infections", null)]
    [InlineData("Dolo 650 Tablet", "Fever & pain", null)]
    [InlineData("Digene Tablet", "Stomach & digestion", null)]
    public void A_brand_gets_the_schedule_of_its_medicine(string name, string category, DrugSchedule? expected) =>
        Assert.Equal(expected, MasterItems.ScheduleFor(name, category));

    [Fact]
    public async Task Two_batches_on_one_bill_sell_at_the_older_mrp_until_it_is_gone_then_at_the_new_one()
    {
        var (shop, _) = await ShopAsync();
        (await shop.PostJsonAsync("/api/v1/products/starter", new { })).EnsureSuccessStatusCode();
        var med = (await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products")).Single(p => p.Name == "Paracetamol 500 mg (strip of 10)").Id;
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Shree Pharma" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m,
            lines = new[]
            {
                new { productId = med, quantity = 2m, unitCost = 60m, batchNo = "OLD", expiryMonth = Month(2), mrp = 100m },
                new { productId = med, quantity = 5m, unitCost = 62m, batchNo = "NEW", expiryMonth = Month(18), mrp = 105m },
            },
        })).EnsureSuccessStatusCode();
        async Task<decimal> Price() => (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{med}")).SellingPrice;
        Assert.Equal(100m, await Price());

        var billId = Guid.CreateVersion7();
        var sold = await shop.PostJsonAsync("/api/v1/bills", new { id = billId, paidAmount = 200m, paymentMode = "cash", lines = new[] { new { productId = med, quantity = 2m, unitPrice = 100m } } });
        Assert.True(sold.IsSuccessStatusCode, await sold.Content.ReadAsStringAsync());
        Assert.Equal(105m, await Price());

        // An old strip comes back to the shelf: it sells first again, at what is printed on it.
        (await shop.PostJsonAsync($"/api/v1/bills/{billId}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Not needed", restock = true, lines = new[] { new { lineNo = 1, quantity = 1m } } })).EnsureSuccessStatusCode();
        Assert.Equal(100m, await Price());
    }

    [Fact]
    public async Task The_online_store_hides_schedule_x_and_takes_no_order_for_prescription_medicines()
    {
        var (shop, slug) = await ShopAsync();
        async Task<Guid> Item(string name, string? schedule, bool narcotic = false)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "strip", sellingPrice = 50m, schedule, narcotic })).EnsureSuccessStatusCode();
            (await shop.PostJsonAsync($"/api/v1/products/{id}/batches", new { id = Guid.CreateVersion7(), batchNo = "B1", expiryMonth = Month(12), mrp = 50m, quantity = 5m })).EnsureSuccessStatusCode();
            return id;
        }

        var plain = await Item("Plain tablet", null);
        var h1 = await Item("H1 tablet", "h1");
        var x = await Item("X tablet", "x");
        await Item("Narcotic tablet", "h", narcotic: true);
        var store = await api.CreateClient().GetJsonAsync<StoreDto>($"/api/v1/store/{slug}");
        Assert.Equal([("H1 tablet", true), ("Plain tablet", false)], store.Items.OrderBy(i => i.Name).Select(i => (i.Name, i.NeedsPrescription)));

        Task<HttpResponseMessage> Order(Guid id) => api.CreateClient().PostJsonAsync($"/api/v1/store/{slug}/orders",
            new { id = Guid.CreateVersion7(), name = "Neha", phone = ApiFactory.NewPhone(), fulfilment = "pickup", lines = new[] { new { productId = id, quantity = 1m } } });
        Assert.Equal(HttpStatusCode.BadRequest, (await Order(h1)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Order(x)).StatusCode);
        (await Order(plain)).EnsureSuccessStatusCode();
    }
}
