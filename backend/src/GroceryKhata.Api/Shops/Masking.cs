namespace GroceryKhata.Api.Shops;

/// <summary>
/// Admin screens show people's numbers and emails hidden (report: Accountable platform admin controls, step 6):
/// "XXXXXX1234" and "r•••@gmail.com". The whole value comes only from <c>POST /platform/users/{id}/reveal</c>, which
/// needs a reason, is logged, and is limited per hour. Searching by number still works on the server.
/// </summary>
public static class Masking
{
    public const string Dot = "•••";

    public static string? Phone(string? phone)
    {
        if (string.IsNullOrEmpty(phone))
        {
            return phone;
        }

        var digits = new string(phone.Where(char.IsDigit).ToArray());
        return digits.Length <= 4 ? "XXXX" : "XXXXXX" + digits[^4..];
    }

    public static string? Email(string? email)
    {
        if (string.IsNullOrEmpty(email))
        {
            return email;
        }

        var at = email.IndexOf('@');
        return at <= 0 ? Dot : email[0] + Dot + email[at..];
    }

    /// <summary>True when an admin sent back the hidden form unchanged (a form saved without touching the email).</summary>
    public static bool IsMasked(string? value) => value is not null && (value.Contains(Dot, StringComparison.Ordinal) || value.StartsWith("XXXX", StringComparison.Ordinal));
}
