namespace GroceryKhata.Api.Tests;

/// <summary>
/// "Today" and "now" in India, where the shop is. The API files entries under the India date, so tests must ask for
/// that day too: CI runs on UTC, and from 18:30 to midnight UTC the machine's own date is a day behind India's.
/// </summary>
internal static class IndiaClock
{
    public static DateTime Now => DateTime.UtcNow.AddHours(5.5);

    public static DateTime Today => Now.Date;
}
