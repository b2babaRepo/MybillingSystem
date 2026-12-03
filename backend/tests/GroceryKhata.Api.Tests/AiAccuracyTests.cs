using GroceryKhata.Api.Common;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;

namespace GroceryKhata.Api.Tests;

/// <summary>The golden-set scorer behind the AI accuracy check, and a rule-reader slip it found.</summary>
public sealed class AiAccuracyTests
{
    [Fact]
    public async Task A_brand_letter_is_not_read_as_a_unit()
    {
        var read = await new RuleOrderReader().ReadAsync(new OrderInput("2 Parle G", null, null), default);
        Assert.NotEqual(Catalogue.Unit.G, read[0].Unit);
        var grams = await new RuleOrderReader().ReadAsync(new OrderInput("500 gram chana dal", null, null), default);
        Assert.Equal((500m, Catalogue.Unit.G), (grams[0].Quantity, grams[0].Unit));
    }

    [Fact]
    public void A_list_scores_found_items_quantities_and_units_and_counts_made_up_lines()
    {
        var answer = new AiAccuracy.ListAnswer([new("aata atta", 2, "Kg"), new("cheeni sugar", 1, "Kg"), new("namak salt", 1)]);
        ReadLine[] read =
        [
            new("do kilo aata", 1, "Atta", 2, Catalogue.Unit.Kg, ReadConfidence.High, null),
            new("cheeni", 2, "Sugar", 2, Catalogue.Unit.Kg, ReadConfidence.High, null),
            new("kuch aur", null, "Something", 1, null, ReadConfidence.Low, null),
        ];
        var score = AiAccuracy.ScoreList("t", answer, read);
        Assert.Equal((5, 8, 1), (score.Right, score.Checks.Count, score.ExtraLines)); // sugar's quantity and all of salt wrong
        var byField = AiAccuracy.ByField([score]).ToDictionary(f => f.Field);
        Assert.Equal((2, 3), (byField["item"].Right, byField["item"].Of));
    }

    [Fact]
    public void A_bill_scores_header_and_line_fields_and_reads_expiry_in_any_form()
    {
        var answer = new AiAccuracy.BillAnswer([new("Dolo 650 Tablet", 10, 24.5m, 34m, 5, "DOBS 3975", "11/2027")], "Shree Pharma", "SP/1234", 257.25m, true);
        var read = new InvoiceGuess("SHREE PHARMA DISTRIBUTORS", "SP-1234", 257.25m,
            [new InvoiceLineGuess("DOLO-650 TAB 15'S", "DOBS3975", "NOV-27", 34m, 10, null, 24.5m, null, 12m)]);
        var score = AiAccuracy.ScoreBill("b", answer, read);
        var wrong = Assert.Single(score.Checks, c => !c.Right);
        Assert.Equal("Dolo 650 Tablet: gst", wrong.Field);
        Assert.Equal(0, score.ExtraLines);
    }
}
