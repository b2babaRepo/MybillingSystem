using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// Pieces taken back on a jewellery bill. <see cref="LineNos"/>: the bill's lines (one per piece) coming back.
/// <see cref="DeductionPercent"/>: what the shop keeps of their value (0: all of it goes back). <see cref="RefundMode"/>:
/// how a walk-in's money goes back; a khata customer's comes off their khata.
/// </summary>
public sealed record JewelleryReturnRequest(Guid Id, IReadOnlyList<int>? LineNos, string? Reason, decimal? DeductionPercent = null, PaymentMode? RefundMode = null);

public sealed record JewelleryReturnDto(Guid Id, string NoteNo, Guid BillId, decimal Value, decimal Deduction, decimal Refund, IReadOnlyList<int> Tags, bool ToKhata);

/// <summary>
/// A sold piece coming back: its tag goes back into stock under the same number, and a credit note (the same CN/ series
/// as any return) takes the sale and its 3% GST back. A deduction the shop keeps stays as sale: the note is only for
/// what goes back, so GST is still paid on the part kept. Old metal taken on the bill is not touched.
/// </summary>
public static class JewelleryReturnEndpoints
{
    public static void Map(RouteGroupBuilder group)
    {
        group.MapPost("/bills/{billId:guid}/returns", ReturnAsync).RequireOwnerOrSupervisor().RequireBillPasscode();
        group.MapGet("/returns/find", FindAsync);
    }

    /// <summary>The bill a sold tag went out on, for the counter to open when the customer brings it back.</summary>
    private static async Task<IResult> FindAsync(int tag, AppDbContext db, CancellationToken ct)
    {
        var billId = await db.JewelleryPieces.AsNoTracking().Where(p => p.TagNo == tag && p.SoldBillId != null).Select(p => p.SoldBillId).SingleOrDefaultAsync(ct);
        return billId is { } id ? TypedResults.Ok(new { billId = id }) : TypedResults.NotFound();
    }

    private static IResult Invalid(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    private static async Task<IResult> ReturnAsync(Guid billId, JewelleryReturnRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (await db.CreditNotes.AsNoTracking().Include(n => n.Lines).SingleOrDefaultAsync(n => n.Id == request.Id, ct) is { } saved)
        {
            var tags = await db.JewelleryBillLines.AsNoTracking().Where(l => l.BillId == saved.BillId && saved.Lines.Select(x => x.BillLineNo).Contains(l.LineNo) && l.TagNo != null).Select(l => l.TagNo!.Value).ToListAsync(ct);
            var was = await db.Bills.AsNoTracking().Where(b => b.Id == saved.BillId).SelectMany(b => b.Lines).Where(l => saved.Lines.Select(x => x.BillLineNo).Contains(l.LineNo)).SumAsync(l => l.Amount, ct);
            return TypedResults.Ok(new JewelleryReturnDto(saved.Id, saved.NoteNo, saved.BillId, was, was - saved.Total, saved.Total, tags, saved.CustomerId is not null));
        }

        if (!await db.JewelleryBills.AsNoTracking().AnyAsync(b => b.BillId == billId, ct)) return TypedResults.NotFound();
        var bill = await db.Bills.AsNoTracking().Include(b => b.Lines).SingleAsync(b => b.Id == billId, ct);
        if (bill.CancelledAt is not null) return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This bill is cancelled: nothing to take back.");

        var lineNos = (request.LineNos ?? []).Distinct().ToList();
        if (request.Id == Guid.Empty || lineNos.Count == 0) return Invalid("LineNos", "Choose the pieces coming back.");
        var reason = string.IsNullOrWhiteSpace(request.Reason) ? "Piece returned" : request.Reason.Trim();
        if (reason.Length is < 3 or > 200) return Invalid("Reason", "Say why in 3 to 200 letters.");
        var deduction = request.DeductionPercent ?? 0;
        if (deduction is < 0 or >= 100 || decimal.Round(deduction, 2) != deduction) return Invalid("DeductionPercent", "Enter a deduction from 0 to 99.99%.");

        var jLines = await db.JewelleryBillLines.AsNoTracking().Where(l => l.BillId == billId && lineNos.Contains(l.LineNo)).ToListAsync(ct);
        if (jLines.Count != lineNos.Count) return Invalid("LineNos", "That piece is not on this bill.");
        var back = await db.CreditNoteLines.AsNoTracking().Where(l => lineNos.Contains(l.BillLineNo) && db.CreditNotes.Any(n => n.Id == l.CreditNoteId && n.BillId == billId)).Select(l => l.BillLineNo).ToListAsync(ct);
        if (back.Count > 0) return Invalid("LineNos", $"{Name(jLines.First(l => back.Contains(l.LineNo)))} has already come back on this bill.");
        if (jLines.FirstOrDefault(l => l.PieceId is null) is { } loose) return Invalid("LineNos", $"{loose.Name} was sold without a tag: take it back as old metal instead.");

        var pieceIds = jLines.Select(l => l.PieceId!.Value).ToList();
        var pieces = await db.JewelleryPieces.Where(p => pieceIds.Contains(p.Id)).ToListAsync(ct);
        if (pieces.FirstOrDefault(p => p.SoldBillId != billId) is { } elsewhere) return Invalid("LineNos", $"J-{elsewhere.TagNo} is no longer on this bill.");

        // Each piece's share of the bill at its GST-inclusive value; the shop's deduction comes off before the tax split.
        var keep = 1 - (deduction / 100);
        var lines = jLines.OrderBy(l => l.LineNo).Select(j =>
        {
            var line = bill.Lines.Single(l => l.LineNo == j.LineNo);
            var amount = decimal.Round(line.Amount * keep, 2);
            var taxable = line.TaxableValue is { } t ? decimal.Round(t * keep, 2) : bill.Gstin is not null && !bill.BillOfSupply && line.GstRate is { } r ? decimal.Round(amount / (1 + (r / 100)), 2) : amount;
            var igst = line.Igst is > 0 ? amount - taxable : 0;
            var cgst = igst == 0 ? decimal.Round((amount - taxable) / 2, 2) : 0;
            return new CreditNoteLine
            {
                BillLineNo = line.LineNo, Name = line.Name, Quantity = 1, Amount = amount, GstRate = line.GstRate, HsnCode = line.HsnCode,
                TaxableValue = taxable, Igst = igst, Cgst = cgst, Sgst = igst == 0 ? amount - taxable - cgst : 0,
            };
        }).ToList();
        var value = jLines.Sum(j => bill.Lines.Single(l => l.LineNo == j.LineNo).Amount);
        var total = lines.Sum(l => l.Amount);

        // Cash of ₹2 lakh or more to one person in a day breaks s.269ST for them: a big refund goes by UPI, card or bank.
        var refundMode = request.RefundMode is PaymentMode.Cash or PaymentMode.Upi or PaymentMode.Card or PaymentMode.Bank ? request.RefundMode.Value : bill.PaymentMode ?? PaymentMode.Cash;
        if (bill.CustomerId is null && refundMode == PaymentMode.Cash && total >= CashLimits.PerPersonPerDay)
            return Invalid("RefundMode", $"A refund of ₹{Money.Inr(total)} can't be paid in cash (₹2 lakh or more to one person in a day): pay by UPI, card or bank.");

        var userId = user.UserId()!.Value;
        var now = clock.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var india = now.ToOffset(IndiaTime.Offset);
        var startYear = india.Month >= 4 ? india.Year : india.Year - 1;
        var year = $"{startYear}-{(startYear + 1) % 100:D2}";
        var note = new CreditNote
        {
            Id = request.Id, BillId = billId, CustomerId = bill.CustomerId, FinancialYear = year, Number = await db.NextNumberAsync<CreditNote>(ct, year),
            Reason = deduction > 0 ? $"{reason} ({deduction:0.##}% kept)" : reason, Total = total, Restocked = true, OccurredAt = now, CreatedByUserId = userId, Lines = lines,
            RefundMode = bill.CustomerId is null ? refundMode : null, ApprovedByUserId = await Supervisor.ApproverAsync(http), TaxFree = bill.Gstin is null || bill.BillOfSupply,
        };
        db.CreditNotes.Add(note);
        if (bill.CustomerId is { } customerId)
        {
            db.LedgerEntries.Add(new LedgerEntry { CustomerId = customerId, Kind = LedgerEntryKind.Return, Amount = -total, BillId = billId, Note = note.NoteNo, OccurredAt = now, CreatedByUserId = userId });
        }
        else
        {
            db.Expenses.Add(new Expense { Amount = total, Category = ExpenseCategory.Other, Mode = refundMode, Note = $"Refund {note.NoteNo}", OccurredAt = now, CreatedByUserId = userId });
        }

        // The tags go back on the shelf under their own numbers, ready to sell again.
        foreach (var p in pieces) (p.SoldBillId, p.SoldAt) = (null, null);
        await db.SaveChangesAsync(ct);
        if (bill.CustomerId is { } owing)
        {
            await db.Customers.Where(c => c.Id == owing).ExecuteUpdateAsync(s => s.SetProperty(c => c.Balance, c => c.Balance - total), ct);
        }

        await transaction.CommitAsync(ct);
        return TypedResults.Ok(new JewelleryReturnDto(note.Id, note.NoteNo, billId, value, value - total, total, jLines.Where(l => l.TagNo != null).Select(l => l.TagNo!.Value).ToList(), bill.CustomerId is not null));
    }

    private static string Name(JewelleryBillLine l) => l.TagNo is { } t ? $"J-{t}" : l.Name;
}
