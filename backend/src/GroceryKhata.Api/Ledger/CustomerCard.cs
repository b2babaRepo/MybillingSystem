using System.Text.RegularExpressions;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// The rest of a customer's card, as Marg and Busy keep it: GST, address and place, contact, and bank. Saving sends the
/// whole card; a blank field clears it. A registered customer's state and PAN come from the GSTIN.
/// </summary>
public sealed record CustomerCardRequest(string? Gstin = null, string? Address = null, string? State = null, string? ContactPerson = null, string? WhatsApp = null, string? Email = null,
    string? City = null, string? Pincode = null, string? Pan = null, string? BankName = null, string? BankAccount = null, string? BankIfsc = null,
    string? MessageLanguage = null);

public static partial class CustomerCard
{
    public static IEndpointRouteBuilder MapCustomerCard(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/customers/{id:guid}/details").WithTags("Khata");
        group.MapGet("", GetAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPut("", SaveAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        await db.Customers.AsNoTracking().Where(c => c.Id == id)
            .Select(c => new CustomerCardRequest(c.Gstin, c.Address, c.State, c.ContactPerson, c.WhatsApp, c.Email, c.City, c.Pincode, c.Pan, c.BankName, c.BankAccount, c.BankIfsc, c.MessageLanguage))
            .SingleOrDefaultAsync(ct) is { } card ? TypedResults.Ok(card) : TypedResults.NotFound();

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    /// <summary>What is wrong with a card, by field; empty when it can be saved.</summary>
    internal static Dictionary<string, string[]> Problems(CustomerCardRequest? request)
    {
        var problems = new Dictionary<string, string[]>();
        if (request is null)
        {
            return problems;
        }

        var gstin = Clean(request.Gstin)?.ToUpperInvariant();
        var pan = Clean(request.Pan)?.ToUpperInvariant();
        var ifsc = Clean(request.BankIfsc)?.ToUpperInvariant();
        void Check(bool bad, string field, string message) { if (bad) problems[field] = [message]; }

        Check(gstin is not null && !GstExport.IsValidGstin(gstin), "Gstin", "This GSTIN isn't valid: check each letter and digit (the last one is a check digit).");
        Check(request.Address?.Trim().Length > 200, "Address", "Keep the address under 200 letters.");
        Check(Clean(request.State) is { } s && !TwoDigits().IsMatch(s), "State", "Pick the customer's state.");
        Check(Clean(request.WhatsApp) is { } w && !Mobile().IsMatch(w), "WhatsApp", "Enter a 10-digit WhatsApp number.");
        Check(request.ContactPerson?.Trim().Length > 80, "ContactPerson", "Keep the contact name under 80 letters.");
        Check(Clean(request.MessageLanguage) is { } lang && !Planner.WhatsAppShopMessages.Languages.Contains(lang), "MessageLanguage", "Choose English, Hindi or Gujarati.");
        Check(Clean(request.Email) is { } e && (e.Length > 120 || !Email().IsMatch(e)), "Email", "Enter a valid email address.");
        Check(request.City?.Trim().Length > 60, "City", "Keep the city under 60 letters.");
        Check(Clean(request.Pincode) is { } p && !Pincode().IsMatch(p), "Pincode", "A PIN code has 6 digits.");
        Check(pan is not null && !Pan().IsMatch(pan), "Pan", "A PAN looks like ABCDE1234F.");
        Check(request.BankName?.Trim().Length > 80, "BankName", "Keep the bank name under 80 letters.");
        Check(Clean(request.BankAccount) is { } a && !Account().IsMatch(a), "BankAccount", "A bank account number has 6 to 18 digits.");
        Check(ifsc is not null && !Ifsc().IsMatch(ifsc), "BankIfsc", "An IFSC looks like SBIN0001234.");
        return problems;
    }

    private static async Task<IResult> SaveAsync(Guid id, CustomerCardRequest request, AppDbContext db, CancellationToken ct)
    {
        if (Problems(request) is { Count: > 0 } problems)
        {
            return TypedResults.ValidationProblem(problems);
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        Apply(customer, request);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>Writes a checked card onto the customer; a blank field clears it.</summary>
    internal static void Apply(Customer customer, CustomerCardRequest request)
    {
        var gstin = Clean(request.Gstin)?.ToUpperInvariant();
        customer.Gstin = gstin;
        customer.Address = Clean(request.Address);
        // A registered customer's state is the GSTIN's first two digits, and their PAN is inside it.
        customer.State = gstin?[..2] ?? Clean(request.State);
        customer.Pan = gstin?.Substring(2, 10) ?? Clean(request.Pan)?.ToUpperInvariant();
        customer.ContactPerson = Clean(request.ContactPerson);
        customer.WhatsApp = Clean(request.WhatsApp);
        customer.Email = Clean(request.Email);
        customer.MessageLanguage = Clean(request.MessageLanguage);
        customer.City = Clean(request.City);
        customer.Pincode = Clean(request.Pincode);
        customer.BankName = Clean(request.BankName);
        customer.BankAccount = Clean(request.BankAccount);
        customer.BankIfsc = Clean(request.BankIfsc)?.ToUpperInvariant();
    }

    [GeneratedRegex(@"^[6-9]\d{9}$")] private static partial Regex Mobile();
    [GeneratedRegex(@"^\d{2}$")] private static partial Regex TwoDigits();
    [GeneratedRegex(@"^[^@\s]+@[^@\s]+\.[^@\s]+$")] private static partial Regex Email();
    [GeneratedRegex(@"^[1-9]\d{5}$")] private static partial Regex Pincode();
    [GeneratedRegex(@"^[A-Z]{5}\d{4}[A-Z]$")] private static partial Regex Pan();
    [GeneratedRegex(@"^\d{6,18}$")] private static partial Regex Account();
    [GeneratedRegex(@"^[A-Z]{4}0[A-Z0-9]{6}$")] private static partial Regex Ifsc();
}
