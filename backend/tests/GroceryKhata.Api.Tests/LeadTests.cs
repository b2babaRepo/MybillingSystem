using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;

namespace GroceryKhata.Api.Tests;

/// <summary>Customer enquiries: added at the counter or from the online store, followed up with notes, won or lost.</summary>
[Collection(ApiCollection.Name)]
public sealed class LeadTests(ApiFactory api)
{
    [Fact]
    public async Task A_lead_is_followed_up_and_won()
    {
        var (shop, _) = await api.SignUpAsync("Kisan Machinery");
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var id = Guid.CreateVersion7();
        var phone = ApiFactory.NewPhone();
        var lead = await (await shop.PostJsonAsync("/api/v1/leads", new { id, name = "Ramesh", phone, interest = "Rotavator 6 ft", source = "Mela", nextFollowUpOn = today, note = "Met at Kisan mela" })).ReadAsync<LeadDto>();
        Assert.Equal((LeadStatus.New, $"+91{phone}", 1), (lead.Status, lead.Phone, lead.NotesCount));
        // Sent again (a retry): the same lead.
        Assert.Equal(lead.Number, (await (await shop.PostJsonAsync("/api/v1/leads", new { id, name = "Ramesh", phone })).ReadAsync<LeadDto>()).Number);

        var due = await shop.GetJsonAsync<List<LeadDto>>("/api/v1/leads?due=true");
        Assert.Equal(id, Assert.Single(due).Id);
        Assert.Equal(1, (await shop.GetJsonAsync<LeadSummaryDto>("/api/v1/leads/summary")).DueToday);

        var noted = await (await shop.PostJsonAsync($"/api/v1/leads/{id}/notes", new { text = "Called, wants a demo next week", nextFollowUpOn = today.AddDays(7) })).ReadAsync<LeadDto>();
        Assert.Equal((LeadStatus.FollowUp, today.AddDays(7), 2), (noted.Status, noted.NextFollowUpOn, noted.Notes!.Count));
        Assert.Empty(await shop.GetJsonAsync<List<LeadDto>>("/api/v1/leads?due=true"));
        Assert.Single(await shop.GetJsonAsync<List<LeadDto>>("/api/v1/leads?q=rotav"));

        var won = await (await shop.PutJsonAsync($"/api/v1/leads/{id}", new { status = "Won" })).ReadAsync<LeadDto>();
        Assert.Equal(LeadStatus.Won, won.Status);
        Assert.Null(won.NextFollowUpOn);
        var summary = await shop.GetJsonAsync<LeadSummaryDto>("/api/v1/leads/summary");
        Assert.Equal((0, 0, 1), (summary.DueToday, summary.Open, summary.WonThisMonth));
    }

    [Fact]
    public async Task A_store_enquiry_becomes_a_lead_and_a_hidden_price_stays_hidden()
    {
        var (shop, auth) = await api.SignUpAsync("Tractor Point");
        var slug = auth.Memberships.Single().ShopSlug;
        var tractor = await (await shop.PostJsonAsync("/api/v1/products", new
        {
            id = Guid.CreateVersion7(), name = "Tractor 45 HP", unit = "piece", sellingPrice = 650000m, openingStock = 2m,
            description = "Power steering, 8+2 gears", priceOnRequest = true,
        })).ReadAsync<ProductDto>();

        var guest = api.CreateClient();
        var item = (await guest.GetJsonAsync<StoreDto>($"/api/v1/store/{slug}")).Items.Single(i => i.Id == tractor.Id);
        Assert.True(item.PriceOnRequest);
        Assert.Equal(0m, item.Price);
        Assert.Equal("Power steering, 8+2 gears", item.Description);

        var sent = await guest.PostJsonAsync($"/api/v1/store/{slug}/enquiries", new { name = "Suresh", phone = ApiFactory.NewPhone(), productId = tractor.Id, message = "EMI available?", wantsDemo = true });
        Assert.Equal(HttpStatusCode.Accepted, sent.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await guest.PostJsonAsync($"/api/v1/store/{slug}/enquiries", new { name = "S", phone = "12" })).StatusCode);

        var lead = Assert.Single(await shop.GetJsonAsync<List<LeadDto>>("/api/v1/leads"));
        Assert.Equal((LeadSource.Store, "Tractor 45 HP — demo wanted", "EMI available?", tractor.Id), (lead.Source, lead.Interest, lead.LastNote, lead.ProductId));
    }

    [Fact]
    public async Task A_shop_enquiry_without_an_item_is_a_lead_bots_are_dropped_and_a_repeat_is_one_lead()
    {
        var (shop, auth) = await api.SignUpAsync("Kisan Yantra Point");
        var slug = auth.Memberships.Single().ShopSlug;
        var guest = api.CreateClient();
        var phone = ApiFactory.NewPhone();

        // The hidden field filled: accepted, but nothing kept.
        Assert.Equal(HttpStatusCode.Accepted, (await guest.PostJsonAsync($"/api/v1/store/{slug}/enquiries", new { name = "Bot", phone = ApiFactory.NewPhone(), message = "x", website = "http://spam" })).StatusCode);
        Assert.Empty(await shop.GetJsonAsync<List<LeadDto>>("/api/v1/leads"));

        var enquiry = new { name = "Kishan", phone, message = "Need a 5 ft rotavator", place = "Rampur", wantsDemo = false };
        Assert.Equal(HttpStatusCode.Accepted, (await guest.PostJsonAsync($"/api/v1/store/{slug}/enquiries", enquiry)).StatusCode);
        Assert.Equal(HttpStatusCode.Accepted, (await guest.PostJsonAsync($"/api/v1/store/{slug}/enquiries", enquiry)).StatusCode); // a double tap

        var lead = Assert.Single(await shop.GetJsonAsync<List<LeadDto>>("/api/v1/leads"));
        Assert.Equal((LeadSource.Store, (Guid?)null), (lead.Source, lead.ProductId));
        Assert.Contains("Rampur", lead.LastNote);
    }

    [Fact]
    public async Task Another_shop_cannot_see_a_lead()
    {
        var (shopA, _) = await api.SignUpAsync("Shop A Agri");
        var (shopB, _) = await api.SignUpAsync("Shop B Agri");
        var id = Guid.CreateVersion7();
        (await shopA.PostJsonAsync("/api/v1/leads", new { id, name = "Mohan", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();

        Assert.Empty(await shopB.GetJsonAsync<List<LeadDto>>("/api/v1/leads"));
        Assert.Equal(HttpStatusCode.NotFound, (await shopB.GetAsync($"/api/v1/leads/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shopB.PostJsonAsync($"/api/v1/leads/{id}/notes", new { text = "x" })).StatusCode);
    }
}
