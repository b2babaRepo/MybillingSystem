using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A customer's business details (GST, address, contact, bank, WhatsApp, message language), as Marg and Busy keep them.</summary>
[Collection(ApiCollection.Name)]
public sealed class CustomerDetailsTests(ApiFactory api)
{
    [Fact]
    public async Task Details_save_check_every_field_and_take_state_and_PAN_from_the_GSTIN()
    {
        var (shop, _) = await api.SignUpAsync("Details Store");
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Mehta Traders", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        var url = $"/api/v1/customers/{customer}/details";

        // Every bad field is named, and nothing is saved.
        var bad = await shop.PutAsJsonAsync(url, new { gstin = "27AAPFU0939F1ZX", email = "not-an-email", pincode = "4000", pan = "ABC", bankIfsc = "SBIN123", bankAccount = "12", whatsApp = "12345", messageLanguage = "fr" });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        var problems = await bad.Content.ReadAsStringAsync();
        foreach (var field in new[] { "Gstin", "Email", "Pincode", "BankIfsc", "BankAccount", "WhatsApp", "MessageLanguage" })
        {
            Assert.Contains(field, problems);
        }

        // A registered customer: the state and PAN come from the GSTIN, whatever was typed.
        (await shop.PutAsJsonAsync(url, new
        {
            gstin = "27aapfu0939f1zv", state = "24", pan = "ZZZZZ9999Z", address = "12 Market Road", city = "Pune", pincode = "411001", contactPerson = "Rakesh Mehta",
            whatsApp = "9876501234", email = "accounts@mehta.example", bankName = "State Bank of India", bankAccount = "123456789012", bankIfsc = "sbin0001234", messageLanguage = "hi",
        })).EnsureSuccessStatusCode();
        var saved = await shop.GetJsonAsync<CustomerCardRequest>(url);
        Assert.Equal("27AAPFU0939F1ZV", saved.Gstin);
        Assert.Equal("27", saved.State);
        Assert.Equal("AAPFU0939F", saved.Pan);
        Assert.Equal("SBIN0001234", saved.BankIfsc);
        Assert.Equal("9876501234", saved.WhatsApp);
        Assert.Equal("hi", saved.MessageLanguage);

        // The list shows the WhatsApp number and email, so reminders and email go to the right place.
        var listed = (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == customer);
        Assert.Equal("9876501234", listed.WhatsApp);
        Assert.Equal("accounts@mehta.example", listed.Email);

        // A blank field clears it.
        (await shop.PutAsJsonAsync(url, new { address = "12 Market Road" })).EnsureSuccessStatusCode();
        saved = await shop.GetJsonAsync<CustomerCardRequest>(url);
        Assert.Null(saved.Gstin);
        Assert.Null(saved.WhatsApp);
        Assert.Null(saved.MessageLanguage);
        Assert.Equal("12 Market Road", saved.Address);
    }

    [Fact]
    public async Task Details_and_the_salon_client_card_live_at_different_addresses()
    {
        var (shop, _) = await api.SignUpAsync("Two Cards Store");
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Neha", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.OK, (await shop.GetAsync($"/api/v1/customers/{customer}/details")).StatusCode);
        Assert.NotEqual(HttpStatusCode.InternalServerError, (await shop.GetAsync($"/api/v1/customers/{customer}/card")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/customers/{Guid.NewGuid()}/details")).StatusCode);
    }
}
