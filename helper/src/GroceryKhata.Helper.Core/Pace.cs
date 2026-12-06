namespace GroceryKhata.Helper.Core;

/// <summary>
/// Human speed: a short pause between fields (0.3–0.9 s) and a longer one between invoices (5–15 s), so the portal
/// sees a person's pace. Tests use <see cref="None"/>.
/// </summary>
public class Pace(Random random)
{
    public static readonly Pace Human = new(Random.Shared);
    public static readonly Pace None = new NoPace();

    public virtual TimeSpan BetweenFields() => TimeSpan.FromMilliseconds(random.Next(300, 901));

    public virtual TimeSpan BetweenInvoices() => TimeSpan.FromMilliseconds(random.Next(5_000, 15_001));

    private sealed class NoPace() : Pace(Random.Shared)
    {
        public override TimeSpan BetweenFields() => TimeSpan.Zero;

        public override TimeSpan BetweenInvoices() => TimeSpan.Zero;
    }
}
