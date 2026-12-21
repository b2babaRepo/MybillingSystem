using GroceryKhata.Api.Common;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// Old gold and metal deposits on a jewellery bill are booked as paid in the bill's main mode and as stock bought in the
/// same mode, so the cash book nets out. Anything that says how much cash or UPI came in must take them off: they are metal, not money.
/// </summary>
public static class JewelleryMoney
{
    /// <summary>The cash really handed over on a jewellery bill. <paramref name="goods"/>: old metal and deposit used, held in the main mode's part.</summary>
    public static decimal CashOn(PaymentMode mode, decimal moneyPaid, string? payments, decimal goods) =>
        string.IsNullOrEmpty(payments) ? (mode == PaymentMode.Cash ? moneyPaid : 0)
        : Math.Max(0, BillPayments.PaidBy(mode, moneyPaid, payments, PaymentMode.Cash) - (mode == PaymentMode.Cash ? goods : 0));

    /// <summary>One bill's metal, and the mode it was booked in.</summary>
    public sealed record GoodsOnBill(Guid BillId, Guid? CustomerId, DateTimeOffset OccurredAt, PaymentMode Mode, decimal Value);

    /// <summary>The metal taken as payment on standing bills made in a period.</summary>
    public static async Task<IReadOnlyList<GoodsOnBill>> GoodsAsync(AppDbContext db, DateTimeOffset start, DateTimeOffset end, CancellationToken ct) =>
        await (from j in db.JewelleryBills.AsNoTracking()
               join b in db.Bills.AsNoTracking() on j.BillId equals b.Id
               where b.CancelledAt == null && b.OccurredAt >= start && b.OccurredAt < end && j.OldMetalValue + j.DepositValue > 0
               select new GoodsOnBill(b.Id, b.CustomerId, b.OccurredAt, j.Mode, j.OldMetalValue + j.DepositValue)).ToListAsync(ct);

    /// <summary>
    /// A cancelled jewellery bill, inside the cancel's transaction: its tags go back on the shelf, the old metal goes back
    /// to the customer (its "stock bought" entry goes with it), and a deposit, scheme, estimate, approval or repair the bill
    /// used up is as it was before.
    /// </summary>
    public static async Task CancelledAsync(AppDbContext db, Guid billId, Guid userId, DateTimeOffset now, CancellationToken ct)
    {
        foreach (var order in await db.JewelleryOrders.Where(o => o.BillId == billId).ToListAsync(ct))
        {
            (order.Status, order.BillId) = ("ready", null);
        }

        if (await db.JewelleryBills.AsNoTracking().SingleOrDefaultAsync(j => j.BillId == billId, ct) is not { } jewellery)
        {
            await db.SaveChangesAsync(ct);
            return;
        }

        foreach (var piece in await db.JewelleryPieces.Where(p => p.SoldBillId == billId).ToListAsync(ct))
        {
            (piece.SoldBillId, piece.SoldAt) = (null, null);
        }

        var items = await db.ApprovalItems.Where(i => i.SoldBillId == billId).ToListAsync(ct);
        var memos = items.Select(i => i.MemoId).Distinct().ToList();
        foreach (var item in items) item.SoldBillId = null;
        foreach (var memo in await db.ApprovalMemos.Where(m => memos.Contains(m.Id)).ToListAsync(ct)) memo.ClosedOn = null;
        foreach (var member in await db.SchemeMembers.Where(m => m.RedeemedBillId == billId).ToListAsync(ct)) (member.RedeemedBillId, member.ClosedOn) = (null, null);
        foreach (var estimate in await db.JewelleryEstimates.Where(e => e.BillId == billId).ToListAsync(ct)) estimate.BillId = null;

        // The metal's "stock bought" entries. Struck when the cancel is on the same day; on a later day that day's book is
        // left as it was and the entry is reversed today, as the bill's own money is.
        var made = jewellery.CreatedAt;
        var spent = await db.Expenses.Where(e => e.StruckAt == null && (e.Id == jewellery.OldMetalExpenseId
            || (jewellery.DepositValue > 0 && e.Note != null && e.Note.StartsWith("Metal deposit used on a bill") && e.Amount == jewellery.DepositValue && e.Mode == jewellery.Mode
                && e.OccurredAt >= made.AddMinutes(-2) && e.OccurredAt <= made.AddMinutes(2)))).ToListAsync(ct);
        foreach (var e in spent)
        {
            if (IndiaTime.DayOf(e.OccurredAt) == IndiaTime.DayOf(now))
            {
                (e.StruckAt, e.StruckByUserId) = (now, userId);
            }
            else
            {
                db.Expenses.Add(new Expense { Amount = -e.Amount, Category = e.Category, Mode = e.Mode, Note = "Bill cancelled, metal given back", OccurredAt = now, CreatedByUserId = userId });
            }
        }

        foreach (var move in await db.MetalMoves.AsNoTracking().Where(m => m.BillId == billId && m.Kind == "on_bill").ToListAsync(ct))
        {
            db.MetalMoves.Add(new MetalMove
            {
                Number = await db.NextNumberAsync<MetalMove>(ct), PartyId = move.PartyId, Kind = "on_bill", Metal = move.Metal, Fine = move.Fine, RatePerGram = move.RatePerGram,
                BalanceEffect = -move.BalanceEffect, LooseEffect = -move.LooseEffect, BillId = billId, Note = "Bill cancelled: deposit back", At = now, ByUserId = userId,
            });
            await db.SaveChangesAsync(ct);
        }

        await db.SaveChangesAsync(ct);
    }
}
