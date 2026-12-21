using GroceryKhata.Api.Shops;
using System.Security.Claims;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// Goods taken back on a bill: a numbered document (CN/2026-27/0001) that lowers the sale and its tax. The money goes
/// back on the customer's khata, or out of the drawer for a walk-in sale.
/// </summary>
public sealed class CreditNote : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid BillId { get; set; }

    public Guid? CustomerId { get; set; }

    public int Number { get; set; }

    public string FinancialYear { get; set; } = "";

    public string NoteNo => No(FinancialYear, Number, TaxFree);

    /// <summary>"CN/.." a GST credit note; "RN/.." a return note, for a bill without GST (no GSTIN, or a composition bill of supply).</summary>
    public static string No(string year, int number, bool taxFree) => $"{(taxFree ? "RN" : "CN")}/{year}/{number:D4}";

    /// <summary>The bill had no GST to take back: the note is a plain return note, not a tax credit note.</summary>
    public bool TaxFree { get; set; }

    /// <summary>An exchange slip's secret 4 digits, printed on it and in its QR: the number alone can't be used.</summary>
    public string? SlipCode { get; set; }

    /// <summary>The owner cancelled the exchange slip (lost, or given by mistake): what's left on it can't be used.</summary>
    public DateTimeOffset? SlipCancelledAt { get; set; }

    public required string Reason { get; set; }

    /// <summary>The reason picked from the list; expired and damaged goods are kept off the shelf. Null: older notes.</summary>
    public ReturnReason? ReasonKind { get; set; }

    public decimal Total { get; set; }

    /// <summary>The goods went back on the shelf (not damaged or missing).</summary>
    public bool Restocked { get; set; }

    /// <summary>Kept as credit for an exchange: no money goes back; the new bill (<see cref="ExchangeBillId"/>) uses it.</summary>
    public bool ForExchange { get; set; }

    /// <summary>How a walk-in's refund went back: cash, UPI, card or bank. Null for a khata customer or an exchange.</summary>
    public PaymentMode? RefundMode { get; set; }

    /// <summary>The cashier's shift it was made in: a cash refund comes out of that drawer (see <see cref="CashierShift"/>).</summary>
    public Guid? ShiftId { get; set; }

    /// <summary>The supervisor who approved it for a cashier.</summary>
    public Guid? ApprovedByUserId { get; set; }

    /// <summary>The last bill this exchange credit paid for.</summary>
    public Guid? ExchangeBillId { get; set; }

    /// <summary>How much of the exchange credit bills have used: the rest stays on the slip for another bill.</summary>
    public decimal Spent { get; set; }

    public DateTimeOffset OccurredAt { get; set; }

    public Guid CreatedByUserId { get; set; }

    public List<CreditNoteLine> Lines { get; set; } = [];
}

/// <summary>Part of one bill line taken back, with its share of the line's tax.</summary>
public sealed class CreditNoteLine : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid CreditNoteId { get; set; }

    public int BillLineNo { get; set; }

    public required string Name { get; set; }

    public decimal Quantity { get; set; }

    /// <summary>Free units (10 + 1) coming back: they go back on the shelf but carry no money.</summary>
    public decimal FreeQuantity { get; set; }

    public decimal Amount { get; set; }

    public decimal? GstRate { get; set; }

    public string? HsnCode { get; set; }

    public decimal TaxableValue { get; set; }

    public decimal Cgst { get; set; }

    public decimal Sgst { get; set; }

    public decimal Igst { get; set; }
}

/// <summary>
/// <see cref="Amount"/>: a value-only line (no goods back, <see cref="Quantity"/> 0): money taken off the line after the
/// sale, for a rate difference or a discount agreed later. It carries the line's GST rate, so the tax comes down too.
/// </summary>
public sealed record CreditNoteLineRequest(int LineNo, decimal Quantity, decimal FreeQuantity = 0, decimal Amount = 0);

/// <summary><see cref="Restock"/>: the goods go back on the shelf (not damaged).</summary>
/// <summary><see cref="RefundMode"/>: how a walk-in's money went back (cash, UPI, card or bank); default the bill's main mode.</summary>
/// <summary>
/// <see cref="OccurredAt"/>: when the goods came back, for a return saved offline and sent later (the phone's clock, put
/// right like a bill's). <see cref="ShiftId"/>: the cashier's shift whose drawer a cash refund came out of.
/// </summary>
public sealed record CreditNoteRequest(Guid Id, string? Reason, IReadOnlyList<CreditNoteLineRequest>? Lines, bool Restock = true, bool Exchange = false, IReadOnlyList<string>? Serials = null,
    PaymentMode? RefundMode = null, DateTimeOffset? OccurredAt = null, Guid? ShiftId = null, ReturnReason? ReasonKind = null);

public sealed record CreditNoteLineDto(int BillLineNo, string Name, decimal Quantity, decimal Amount, decimal TaxableValue, decimal Cgst, decimal Sgst, decimal Igst, decimal FreeQuantity = 0);

public sealed record CreditNoteDto(Guid Id, string NoteNo, Guid BillId, string Reason, decimal Total, DateTimeOffset OccurredAt, IReadOnlyList<CreditNoteLineDto> Lines);

public static class CreditNotes
{
    public static IEndpointRouteBuilder MapCreditNotes(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/bills/{billId:guid}/credit-notes").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        // The owner, or a cashier with a supervisor's PIN.
        group.MapPost("", AddAsync).RequireOwnerOrSupervisor().RequireBillPasscode();
        return app;
    }

    public static CreditNoteDto ToDto(CreditNote n) => new(n.Id, n.NoteNo, n.BillId, n.Reason, n.Total, n.OccurredAt,
        n.Lines.OrderBy(l => l.BillLineNo).Select(l => new CreditNoteLineDto(l.BillLineNo, l.Name, l.Quantity, l.Amount, l.TaxableValue, l.Cgst, l.Sgst, l.Igst, l.FreeQuantity)).ToList());

    private static async Task<IReadOnlyList<CreditNoteDto>> ListAsync(Guid billId, AppDbContext db, CancellationToken ct) =>
        (await db.CreditNotes.AsNoTracking().Include(n => n.Lines).Where(n => n.BillId == billId).OrderBy(n => n.OccurredAt).ToListAsync(ct)).Select(ToDto).ToList();

    /// <summary>
    /// The time the app gave (corrected by how far the phone's clock is off, from X-Client-Time), kept between the sale
    /// and now; none given: now.
    /// </summary>
    private static DateTimeOffset When(DateTimeOffset? requested, HttpContext http, TimeProvider clock, DateTimeOffset sold)
    {
        var now = clock.GetUtcNow();
        if (requested is not { } at)
        {
            return now;
        }

        if (http.Request.Headers["X-Client-Time"].ToString() is { Length: > 0 } header
            && DateTimeOffset.TryParse(header, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeUniversal, out var phoneNow)
            && (now - phoneNow).Duration() > LedgerService.ClockTolerance)
        {
            at += now - phoneNow;
        }

        at = at.ToUniversalTime();
        return at > now ? now : at < sold ? sold : at;
    }

    private static async Task<IResult> AddAsync(Guid billId, CreditNoteRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, HttpContext http, CancellationToken ct)
    {
        if (await db.CreditNotes.AsNoTracking().Include(n => n.Lines).SingleOrDefaultAsync(n => n.Id == request.Id, ct) is { } saved)
        {
            return TypedResults.Ok(ToDto(saved));
        }

        var bill = await db.Bills.AsNoTracking().Include(b => b.Lines).SingleOrDefaultAsync(b => b.Id == billId, ct);
        if (bill is null)
        {
            return TypedResults.NotFound();
        }

        if (bill.CancelledAt is not null)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This bill is cancelled: nothing to take back.");
        }

        // What each line still has to give back after earlier credit notes.
        var returned = (await db.CreditNoteLines.AsNoTracking().Where(l => db.CreditNotes.Any(n => n.Id == l.CreditNoteId && n.BillId == billId)).ToListAsync(ct))
            .GroupBy(l => l.BillLineNo).ToDictionary(g => g.Key, g => (Paid: g.Sum(l => l.Quantity), Free: g.Sum(l => l.FreeQuantity), Money: g.Sum(l => l.Amount)));
        // A reason picked from the list stands for itself; expired or damaged goods never go back on the shelf.
        var reason = string.IsNullOrWhiteSpace(request.Reason) && request.ReasonKind is { } picked ? picked.ToString() : request.Reason?.Trim();
        if (SaleReturns.KeepsOffShelf(request.ReasonKind)) request = request with { Restock = false };
        var asked = (request.Lines ?? []).Where(l => l.Quantity > 0 || l.FreeQuantity > 0 || l.Amount > 0).ToList();
        // A value-only note (price cut, no goods back) is all money lines: never mixed with goods, never restocked.
        var valueOnly = asked.Count > 0 && asked.All(a => a.Quantity == 0 && a.FreeQuantity == 0);
        if (valueOnly) request = request with { Restock = false, Exchange = false };
        if (asked.Any(a => a.Amount != 0 && (a.Quantity != 0 || a.FreeQuantity != 0 || !valueOnly)) || asked.Any(a => a.Amount < 0 || (a.Amount > 0 && !Money.IsValidAmount(a.Amount))))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["A price cut is money only: make it on its own, not with goods coming back."] });
        }

        // A price cut never takes off more than the line has left after earlier notes.
        if (valueOnly && asked.Any(a => bill.Lines.SingleOrDefault(l => l.LineNo == a.LineNo) is { } line && returned.GetValueOrDefault(a.LineNo).Money + a.Amount > line.Amount))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["That is more than is left on the line after earlier credit notes."] });
        }

        if (request.Id == Guid.Empty || reason is not { Length: >= 3 and <= 200 } || asked.Count == 0
            || asked.Any(a => bill.Lines.SingleOrDefault(l => l.LineNo == a.LineNo) is not { } line || a.Quantity < 0 || a.FreeQuantity < 0
                || (a.Quantity > 0 && !Money.IsValidQuantity(a.Quantity)) || (a.FreeQuantity > 0 && !Money.IsValidQuantity(a.FreeQuantity))
                || a.Quantity > line.Quantity - returned.GetValueOrDefault(a.LineNo).Paid
                || a.FreeQuantity > line.FreeQuantity - returned.GetValueOrDefault(a.LineNo).Free))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["Say why, and take back no more than was sold (less what was already returned)."] });
        }

        // Units sold by serial come back by serial: when only some of them return, the shop says which.
        var comingBack = new List<ProductSerial>();
        {
            var onBill = await db.ProductSerials.Where(s => s.BillId == billId && s.Status == SerialStatus.Sold).ToListAsync(ct);
            var named = (request.Serials ?? []).Select(Serials.Clean).ToHashSet();
            foreach (var group in asked.GroupBy(a => bill.Lines.Single(l => l.LineNo == a.LineNo).ProductId))
            {
                var units = onBill.Where(s => s.ProductId == group.Key).ToList();
                var quantity = group.Sum(a => a.Quantity + a.FreeQuantity);
                var chosen = quantity >= units.Count ? units : units.Where(s => named.Contains(s.SerialNo)).ToList();
                if (chosen.Count != Math.Min(quantity, units.Count))
                {
                    return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Serials"] = [$"Enter the {quantity:0.###} serial number(s) coming back: {string.Join(", ", units.Select(s => s.SerialNo))}."] });
                }

                comingBack.AddRange(chosen);
            }
        }

        var userId = user.UserId()!.Value;
        // When it happened: the phone's time for a return made offline, never before the sale nor in the future.
        var now = When(request.OccurredAt, http, clock, bill.OccurredAt);
        var lines = asked.Select(a =>
        {
            var line = bill.Lines.Single(l => l.LineNo == a.LineNo);
            // Goods back after a price cut: never more money than the line has left (the cut already went back).
            var amount = valueOnly ? a.Amount : Math.Min(decimal.Round(line.Amount * (a.Quantity / line.Quantity), 2), Math.Max(0, line.Amount - returned.GetValueOrDefault(a.LineNo).Money));
            var share = line.Amount == 0 ? 0 : amount / line.Amount;
            // Tax in the same share as the bill line had; a line with no stored tax is worked out from its rate.
            // A bill of supply collected none, so there is none to give back.
            var taxable = line.TaxableValue is { } t ? decimal.Round(t * share, 2) : bill.Gstin is not null && !bill.BillOfSupply && line.GstRate is { } r ? decimal.Round(amount / (1 + (r / 100)), 2) : amount;
            var igst = line.Igst is > 0 ? amount - taxable : 0;
            var cgst = igst == 0 ? decimal.Round((amount - taxable) / 2, 2) : 0;
            return new CreditNoteLine
            {
                BillLineNo = line.LineNo, Name = line.Name, Quantity = a.Quantity, FreeQuantity = a.FreeQuantity, Amount = amount, GstRate = line.GstRate, HsnCode = line.HsnCode,
                TaxableValue = taxable, Igst = igst, Cgst = cgst, Sgst = igst == 0 ? amount - taxable - cgst : 0,
            };
        }).ToList();
        var total = lines.Sum(l => l.Amount);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var india = now.ToOffset(IndiaTime.Offset);
        var startYear = india.Month >= 4 ? india.Year : india.Year - 1;
        var year = $"{startYear}-{(startYear + 1) % 100:D2}";
        var number = await db.NextNumberAsync<CreditNote>(ct, year);
        // How the money went back to a walk-in: as asked, else the way the bill was mostly paid.
        var refundMode = request.RefundMode is PaymentMode.Cash or PaymentMode.Upi or PaymentMode.Card or PaymentMode.Bank ? request.RefundMode.Value : bill.PaymentMode ?? PaymentMode.Cash;
        var note = new CreditNote
        {
            Id = request.Id, BillId = billId, CustomerId = bill.CustomerId, FinancialYear = year, Number = number, Reason = reason!, ReasonKind = request.ReasonKind,
            Total = total, Restocked = request.Restock, OccurredAt = now, CreatedByUserId = userId, Lines = lines, ForExchange = request.Exchange,
            RefundMode = request.Exchange || bill.CustomerId is not null ? null : refundMode,
            ApprovedByUserId = await Shops.Supervisor.ApproverAsync(http),
            ShiftId = request.ShiftId is { } shiftId && await db.CashierShifts.AnyAsync(s => s.Id == shiftId, ct) ? shiftId : null,
            TaxFree = bill.Gstin is null || bill.BillOfSupply,
            SlipCode = request.Exchange ? ExchangeSlips.NewCode() : null,
        };
        db.CreditNotes.Add(note);
        if (request.Exchange)
        {
            // An exchange: the value stays as credit for the new bill, so neither the khata nor the drawer moves now.
        }
        else if (bill.CustomerId is { } customerId)
        {
            db.LedgerEntries.Add(new LedgerEntry
            {
                CustomerId = customerId, Kind = LedgerEntryKind.Return, Amount = -total, BillId = billId, Note = note.NoteNo, OccurredAt = now, CreatedByUserId = userId,
            });
        }
        else
        {
            // A walk-in sale was paid at the counter: the money goes back out of the drawer.
            db.Expenses.Add(new Expense { Amount = total, Category = ExpenseCategory.Other, Mode = refundMode, Note = $"Refund {note.NoteNo}", OccurredAt = now, CreatedByUserId = userId });
        }

        if (request.Restock)
        {
            foreach (var (line, ask) in asked.Select(a => (bill.Lines.Single(l => l.LineNo == a.LineNo), a)).Where(x => x.Item1.ProductId != null && x.a.Quantity + x.a.FreeQuantity > 0))
            {
                db.StockMovements.Add(new StockMovement
                {
                    RefType = "credit_note", RefId = note.Id, ProductId = line.ProductId!.Value, Kind = StockMovementKind.Adjustment, Reason = StockReason.Return, Quantity = ask.Quantity + ask.FreeQuantity, BillId = billId,
                    OccurredAt = now, CreatedByUserId = userId, Note = note.NoteNo,
                });
            }
        }

        foreach (var unit in comingBack)
        {
            if (request.Restock)
            {
                (unit.Status, unit.BillId, unit.CustomerId, unit.SoldOn, unit.WarrantyUntil, unit.WarrantyRegistered) = (SerialStatus.InStock, null, null, null, null, false);
            }
            else
            {
                // Came back faulty: it is with the shop, can't be sold, and is no longer this customer's. The sale and
                // warranty dates stay, for the claim on the company.
                (unit.Status, unit.CustomerId) = (SerialStatus.Defective, null);
            }
        }

        await db.SaveChangesAsync(ct);
        // An exchange moves the khata when its credit is used, on the new bill.
        if (!request.Exchange && bill.CustomerId is { } owing)
        {
            await db.Customers.Where(c => c.Id == owing).ExecuteUpdateAsync(s => s.SetProperty(c => c.Balance, c => c.Balance - total), ct);
        }

        if (request.Restock)
        {
            foreach (var group in asked.Select(a => (bill.Lines.Single(l => l.LineNo == a.LineNo), a)).Where(x => x.Item1.ProductId != null).GroupBy(x => x.Item1.ProductId!.Value))
            {
                var quantity = group.Sum(x => x.a.Quantity + x.a.FreeQuantity);
                await db.Products.Where(p => p.Id == group.Key).ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + quantity), ct);
                await Batches.ReturnAsync(db, billId, group.Key, quantity, ct);
            }
        }

        await transaction.CommitAsync(ct);
        return TypedResults.Ok(ToDto(note));
    }
}
