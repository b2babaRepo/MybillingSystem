using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;

namespace GroceryKhata.Api.Tests;

/// <summary>Changing a saved supplier's contact, place and bank details; order-update words in each message language.</summary>
[Collection(ApiCollection.Name)]
public sealed class PartyEditTests(ApiFactory api)
{
    [Fact]
    public async Task Editing_a_supplier_changes_contact_and_bank_and_an_edit_without_them_keeps_them()
    {
        var (shop, _) = await api.SignUpAsync("Supplier Edit Store");
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new
        {
            id, name = "Gupta Wholesale", phone = ApiFactory.NewPhone(),
            contact = new { contactPerson = "Anil Gupta", email = "anil@gupta.example", city = "Indore", bankName = "HDFC Bank", bankAccount = "50100123456789", bankIfsc = "HDFC0001234" },
        })).EnsureSuccessStatusCode();
        async Task<SupplierContact> Contact() => (await shop.GetJsonAsync<SupplierDetail>($"/api/v1/suppliers/{id}")).Supplier.Contact!;
        Assert.Equal("Anil Gupta", (await Contact()).ContactPerson);

        // The older edit (name, days...) sends no contact: nothing of it is lost.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{id}", new { id, name = "Gupta Wholesale & Sons", paymentDays = 15 })).EnsureSuccessStatusCode();
        var kept = await Contact();
        Assert.Equal("anil@gupta.example", kept.Email);
        Assert.Equal("HDFC0001234", kept.BankIfsc);

        // The edit drawer sends all of it: changed, added and cleared.
        (await shop.PutAsJsonAsync($"/api/v1/suppliers/{id}", new
        {
            id, name = "Gupta Wholesale & Sons",
            contact = new { contactPerson = "Sunil Gupta", whatsApp = "9876512345", email = (string?)null, city = "Bhopal", pincode = "462001", stateCode = "23", pan = "AAPFG1234K", bankName = "SBI", bankAccount = "30012345678", bankIfsc = "SBIN0004567" },
        })).EnsureSuccessStatusCode();
        var changed = await Contact();
        Assert.Equal("Sunil Gupta", changed.ContactPerson);
        Assert.Equal("9876512345", changed.WhatsApp);
        Assert.Null(changed.Email);
        Assert.Equal("462001", changed.Pincode);
        Assert.Equal("SBIN0004567", changed.BankIfsc);

        // A bad value is refused and nothing changes.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/suppliers/{id}", new { id, name = "Gupta Wholesale & Sons", contact = new { bankIfsc = "SBIN45" } })).StatusCode);
        Assert.Equal("SBIN0004567", (await Contact()).BankIfsc);
    }

    [Theory]
    [InlineData("accepted")]
    [InlineData("updated")]
    [InlineData("packed")]
    [InlineData("ready")]
    [InlineData("out")]
    [InlineData("delivered")]
    [InlineData("cancelled")]
    public void Order_steps_have_their_own_words_in_Hindi_and_Gujarati(string kind)
    {
        var english = OrderUpdates.WhatsAppStep(kind, "en");
        var hindi = OrderUpdates.WhatsAppStep(kind, "hi");
        var gujarati = OrderUpdates.WhatsAppStep(kind, "gu");
        Assert.False(string.IsNullOrWhiteSpace(english));
        Assert.NotEqual(english, hindi);
        Assert.NotEqual(english, gujarati);
        Assert.NotEqual(hindi, gujarati);
        Assert.Equal(english, OrderUpdates.WhatsAppStep(kind, "hn"));
    }
}
