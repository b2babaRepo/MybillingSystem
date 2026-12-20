using System.Net;
using System.Net.Http.Headers;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>The government's subsidy list beside the shop's own follow-up: added twice without doubles, followed to the sale and its papers.</summary>
[Collection(ApiCollection.Name)]
public sealed class SubsidyFarmerTests(ApiFactory api)
{
    private const string Url = "/api/v1/subsidy-farmers";

    private static object Row(string no, string name, string? scheme = null, string reg = "2321000000001", string implement = "Rotavator", string panchayat = "RAMPUR") =>
        new { referenceNo = no, registrationId = reg, name, district = "Buxar", block = "BRAHMPUR", panchayat, village = "Rampur", implement, appliedOn = "2026-11-07", scheme, status = "VerifyByDDAE" };

    private static async Task<FarmerImportResult> AddAsync(HttpClient shop, params object[] rows) =>
        await (await shop.PostJsonAsync($"{Url}/import", new { importId = Guid.CreateVersion7(), rows })).ReadAsync<FarmerImportResult>();

    private static async Task<List<SubsidyFarmerDto>> ListAsync(HttpClient shop, string query = "") => [.. (await shop.GetJsonAsync<FarmerPage>($"{Url}?{query}")).Items];

    [Fact]
    public async Task The_same_list_twice_adds_nothing_and_a_farmer_selected_since_is_new()
    {
        var (shop, _) = await api.SignUpAsync("Kisan Yantra A");
        var first = await AddAsync(shop, Row("001703202600000001", "Sample One", "SMAM"), Row("001703202600000002", "Sample Two", reg: "2321000000002"));
        Assert.Equal((2, 0, 0), (first.Created, first.Updated, first.NewlySelected));

        var two = Assert.Single(await ListAsync(shop, "selection=waiting"));
        await shop.PutJsonAsync($"{Url}/{two.Id}", new { step = "visited", note = "Met at home" });

        var again = await AddAsync(shop, Row("001703202600000001", "Sample One", "SMAM"), Row("001703202600000002", "Sample Two", "SMAM", "2321000000002"),
            Row("001703202600000003", "Sample Three", "SMAM", "2321000000003"));
        Assert.Equal((1, 2, 2), (again.Created, again.Updated, again.NewlySelected));
        var all = await ListAsync(shop, "selection=new");
        Assert.Equal(2, all.Count);
        Assert.Equal(FarmerStage.Visited, all.Single(f => f.Id == two.Id).Stage); // the shop's follow-up stays

        // A place added for the first time is not news.
        Assert.Equal(0, (await AddAsync(shop, Row("001703202600000004", "Sample Four", "SMAM", "2321000000004", panchayat: "NIMEJ"))).NewlySelected);
        var summary = await shop.GetJsonAsync<FarmerSummary>($"{Url}/summary");
        Assert.Equal((4, 0, 2, 4), (summary.Selected, summary.Waiting, summary.New, Assert.Single(summary.Machines).Total));
        Assert.Equal(2, summary.Places.Count);
    }

    [Fact]
    public async Task Broken_application_numbers_are_reported_not_saved()
    {
        var (shop, _) = await api.SignUpAsync("Kisan Yantra B");
        var result = await AddAsync(shop, Row("1.7032E+15", "Sample One"), Row("001703202600000012", "Sample Two"));
        Assert.Equal((1, 1), (result.Created, result.Problems.Count));
    }

    [Fact]
    public async Task A_phone_needs_permission_and_do_not_contact_covers_all_the_farmers_machines()
    {
        var (shop, _) = await api.SignUpAsync("Kisan Yantra C");
        await AddAsync(shop, Row("001703202600000021", "Sample One", "SMAM"), Row("001703202600000022", "Sample One", implement: "Thresher"));
        var one = (await ListAsync(shop, "machine=Rotavator")).Single();
        var phone = ApiFactory.NewPhone();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"{Url}/{one.Id}", new { phone })).StatusCode);

        var saved = await (await shop.PutJsonAsync($"{Url}/{one.Id}", new { phone, permissionHow = "signed_slip" })).ReadAsync<SubsidyFarmerDto>();
        Assert.Equal(($"+91{phone}", FarmerStage.Contact, "Thresher"), (saved.Phone, saved.Stage, Assert.Single(saved.OtherMachines!)));
        Assert.All(await ListAsync(shop), f => Assert.Equal($"+91{phone}", f.Phone));

        await shop.PutJsonAsync($"{Url}/{one.Id}", new { doNotContact = true });
        Assert.All(await ListAsync(shop), f => Assert.Equal((null, true), (f.Phone, f.DoNotContact)));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"{Url}/{one.Id}", new { phone, permissionHow = "in_shop" })).StatusCode);
        // A third machine on a later list is the same person.
        await AddAsync(shop, Row("001703202600000023", "Sample One", "SMAM", implement: "Cultivator"));
        Assert.True((await ListAsync(shop, "machine=Cultivator")).Single().DoNotContact);
    }

    [Fact]
    public async Task The_permit_and_next_visit_are_followed_and_the_bill_brings_in_its_papers()
    {
        var (shop, _) = await api.SignUpAsync("Kisan Yantra D");
        await AddAsync(shop, Row("001703202600000031", "Sample One", "SMAM"), Row("001703202600000032", "Sample Two", "SMAM", "2321000000002"));
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var one = (await ListAsync(shop, "q=00000031")).Single();
        var permit = await (await shop.PutJsonAsync($"{Url}/{one.Id}", new { permitExpiresOn = today.AddDays(2), nextOn = today })).ReadAsync<SubsidyFarmerDto>();
        Assert.Equal(FarmerStage.Permit, permit.Stage);
        var summary = await shop.GetJsonAsync<FarmerSummary>($"{Url}/summary");
        Assert.Equal((1, 1, 0), (summary.DueToday, summary.PermitsEnding, summary.Sold));
        Assert.Equal(one.Id, Assert.Single(await ListAsync(shop, "due=true")).Id);

        var item = await (await shop.PostJsonAsync("/api/v1/products", new { id = Guid.CreateVersion7(), name = "Rotavator 6 ft", unit = "piece", sellingPrice = 90000m, openingStock = 3m })).ReadAsync<ProductDto>();
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), paidAmount = 90000m, paymentMode = "Cash", lines = new[] { new { productId = item.Id, name = "Rotavator 6 ft", quantity = 1m, unit = "piece", unitPrice = 90000m } },
        })).ReadAsync<BillDto>();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{Url}/{one.Id}/bill", new { billNo = "9999" })).StatusCode);
        var sold = await (await shop.PostJsonAsync($"{Url}/{one.Id}/bill", new { billNo = bill.BillNo })).ReadAsync<SubsidyFarmerDto>();
        Assert.Equal((FarmerStage.Sold, bill.BillNo), (sold.Stage, sold.BillNo));
        Assert.Empty(await ListAsync(shop, "due=true"));

        // One bill, one application.
        var two = (await ListAsync(shop, "q=00000032")).Single();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"{Url}/{two.Id}/bill", new { billNo = bill.BillNo })).StatusCode);

        await shop.PutJsonAsync($"/api/v1/bills/{bill.Id}/subsidy", new { scheme = "SMAM", applicationNo = one.ReferenceNo, status = "paid" });
        Assert.Equal(one.Id, Assert.Single(await ListAsync(shop, "stage=paid")).Id);
        Assert.Equal(two.Id, Assert.Single(await ListAsync(shop, "stage=on_list")).Id);
    }

    [Fact]
    public async Task An_erased_farmer_does_not_come_back_and_shops_do_not_share()
    {
        var (shop, _) = await api.SignUpAsync("Kisan Yantra E");
        var (other, _) = await api.SignUpAsync("Kisan Yantra F");
        await AddAsync(shop, Row("001703202600000041", "Sample One", "SMAM"));
        var one = (await ListAsync(shop)).Single();
        Assert.Empty(await ListAsync(other));
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"{Url}/{one.Id}")).StatusCode);

        await shop.PutJsonAsync($"{Url}/{one.Id}", new { note = "Asked to be removed" });
        Assert.Equal(HttpStatusCode.NoContent, (await shop.DeleteAsync($"{Url}/{one.Id}")).StatusCode);
        // The same application, and another of the same farmer.
        var again = await AddAsync(shop, Row("001703202600000041", "Sample One", "SMAM"), Row("001703202600000042", "Sample One", "SMAM", implement: "Thresher"));
        Assert.Equal((0, 2), (again.Created, again.Erased));
        Assert.Empty(await ListAsync(shop));
        Assert.Equal(1, (await AddAsync(other, Row("001703202600000041", "Sample One", "SMAM"))).Created);
    }

    [Fact]
    public async Task One_platform_upload_gives_each_farm_shop_only_its_own_area()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Farmer List Admin", phone);
        await using var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata");
        await db.OpenAsync();
        async Task RunAsync(string sql) => await new NpgsqlCommand(sql, db).ExecuteNonQueryAsync();
        await RunAsync($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'support', now(), now())");
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);

        var (buxar, buxarAuth) = await api.SignUpAsync("Kisan Buxar");
        var (gaya, gayaAuth) = await api.SignUpAsync("Kisan Gaya");
        var (kirana, kiranaAuth) = await api.SignUpAsync("Kirana Buxar");
        await RunAsync($"UPDATE shops SET extra_types = ARRAY['agri_equipment'], district = 'Buxar District' WHERE id = '{buxarAuth.ShopId}'");
        await RunAsync($"UPDATE shops SET extra_types = ARRAY['agri_equipment'], district = 'Gaya' WHERE id = '{gayaAuth.ShopId}'");
        await RunAsync($"UPDATE shops SET district = 'Buxar' WHERE id = '{kiranaAuth.ShopId}'");
        const string list = "/api/v1/platform/subsidy-list";
        object[] rows = [Row("001703202600000051", "Unloggable Farmer"), Row("001703202600000052", "Second Farmer", "SMAM", "2321000000052")];
        Task<HttpResponseMessage> UploadAsync(HttpClient who, params object[] r) => who.PostJsonAsync(list, new { importId = Guid.CreateVersion7(), rows = r });

        Assert.Equal(HttpStatusCode.Forbidden, (await UploadAsync(buxar, rows)).StatusCode);
        var first = await (await UploadAsync(admin, rows)).ReadAsync<PortalImportResult>();
        Assert.Equal(2, first.Created);
        Assert.Equal((buxarAuth.ShopId!.Value, 2), (first.Shops.Single(s => s.Name == "Kisan Buxar").Id, first.Shops.Single(s => s.Name == "Kisan Buxar").Created));
        Assert.Empty(await ListAsync(gaya));
        Assert.Empty(await ListAsync(kirana));

        // The shop's follow-up stays its own through the next upload, which marks the newly selected one.
        var one = (await ListAsync(buxar)).Single(f => f.Scheme is null);
        await buxar.PutJsonAsync($"{Url}/{one.Id}", new { step = "visited" });
        var next = await (await UploadAsync(admin, Row("001703202600000051", "Unloggable Farmer", "SMAM"))).ReadAsync<PortalImportResult>();
        Assert.Equal((0, 1, 1), (next.Created, next.Updated, next.NewlySelected));
        var now = (await ListAsync(buxar)).Single(f => f.Id == one.Id);
        Assert.Equal((FarmerStage.Visited, true), (now.Stage, now.NewlySelected));

        // A shop given a block later gets what is already on the list, without another upload.
        var areas = $"/api/v1/platform/shops/{gayaAuth.ShopId}/farmer-areas";
        Assert.Equal(0, (await (await admin.PutJsonAsync(areas, new { areas = new[] { "BUXAR|NAWANAGAR" } })).ReadAsync<PortalShopShare>()).Created);
        Assert.Equal(2, (await (await admin.PutJsonAsync(areas, new { areas = new[] { "Buxar|Brahmpur" } })).ReadAsync<PortalShopShare>()).Created);
        Assert.All(await ListAsync(gaya), f => Assert.Equal(FarmerStage.OnList, f.Stage));
        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PutJsonAsync($"/api/v1/platform/shops/{kiranaAuth.ShopId}/farmer-areas", new { areas = new[] { "BUXAR" } })).StatusCode);
        Assert.Contains((await admin.GetJsonAsync<PortalOverview>(list)).Places, p => p.Key == "BUXAR|BRAHMPUR" && p.Total >= 2);

        // The log says how many, never who.
        var logged = (string)(await new NpgsqlCommand($"SELECT string_agg(detail::text, ' ') FROM platform_activities WHERE admin_user_id = '{auth.User.Id}'", db).ExecuteScalarAsync())!;
        Assert.Contains("farmers", logged);
        Assert.DoesNotContain("Unloggable", logged);
        Assert.DoesNotContain("001703202600000051", logged);
    }
}
