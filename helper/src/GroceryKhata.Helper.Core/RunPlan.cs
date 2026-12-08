using System.Globalization;

namespace GroceryKhata.Helper.Core;

/// <summary>What one run will do, as the dealer confirms it before anything is typed into the portal.</summary>
public static class RunPlan
{
    /// <summary>"Report 14 bills for Nov 2026 to Diversey India?"</summary>
    public static string Question(int bills, DateOnly month, string company) =>
        $"Report {bills} {(bills == 1 ? "bill" : "bills")} for {month.ToString("MMM yyyy", CultureInfo.InvariantCulture)} to {company}?";

    /// <summary>The month's first day and last day, the last no later than today.</summary>
    public static (DateOnly From, DateOnly To) Month(DateOnly month, DateOnly today)
    {
        var from = new DateOnly(month.Year, month.Month, 1);
        var to = from.AddMonths(1).AddDays(-1);
        return (from, to < today ? to : today);
    }
}
