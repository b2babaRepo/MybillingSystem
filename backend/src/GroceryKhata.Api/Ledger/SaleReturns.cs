using System.Security.Claims;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// Why goods came back. Expired and damaged goods never go back on the shelf: they wait apart, to go back to the
/// distributor or be written off (Marg's "Brk/Exp").
/// </summary>
public enum ReturnReason
{
    WrongItem,
    NotNeeded,
    DoctorChanged,
    Expired,
    Damaged,
    Other,

    /// <summary>Clothes and shoes: too big or too small.</summary>
    SizeFit,
}

/// <summary>
/// Goods a customer brought back without the bill (a chemist's everyday return). A return note, not a GST credit note:
/// GST credit notes need the original invoice. The money goes back from the drawer, or off the customer's khata.
/// </summary>
public sealed class SaleReturn : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public int Number { get; set; }

    public string FinancialYear { get; set; } = "";

    public string NoteNo => $"RW/{FinancialYear}/{Number:D4}";

    public Guid? CustomerId { get; set; }

    public ReturnReason Reason { get; set; }

    public string? Note { get; set; }

    public decimal Total { get; set; }

    /// <summary>The goods went back on the shelf. False for expired or damaged goods.</summary>
    public bool Restocked { get; set; }

    /// <summary>How a walk-in's money went back; null when it came off the khata.</summary>
    public PaymentMode? RefundMode { get; set; }

    public DateTimeOffset OccurredAt { get; set; }

    public Guid CreatedByUserId { get; set; }

    /// <summary>
    /// Goods taken in first, money later (BUSY's sale return challan): the khata doesn't move until a credit note picks
    /// this return up. <see cref="CreditId"/>: the credit that did; null while it waits.
    /// </summary>
    public bool CreditLater { get; set; }

    public Guid? CreditId { get; set; }

    public DateTimeOffset? CreditedAt { get; set; }

    public List<SaleReturnLine> Lines { get; set; } = [];
}

public sealed class SaleReturnLine : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid SaleReturnId { get; set; }

    public Guid ProductId { get; set; }

    public required string Name { get; set; }

    public decimal Quantity { get; set; }

    /// <summary>What the shop gives back for one unit.</summary>
    public decimal Rate { get; set; }

    public string? BatchNo { get; set; }
}

public sealed record SaleReturnLineRequest(Guid ProductId, decimal Quantity, decimal Rate, string? BatchNo = null, string? ExpiryMonth = null);

public sealed record SaleReturnRequest(Guid Id, ReturnReason Reason, IReadOnlyList<SaleReturnLineRequest>? Lines, Guid? CustomerId = null, PaymentMode? RefundMode = null, string? Note = null,
    bool CreditLater = false);

/// <summary>One credit for several returns taken in earlier: the khata comes down by their total.</summary>
public sealed record ReturnCreditNoteRequest(Guid Id, IReadOnlyList<Guid>? ReturnIds);

public sealed record SaleReturnDto(Guid Id, string NoteNo, ReturnReason Reason, decimal Total, bool Restocked, DateTimeOffset OccurredAt, string? CustomerName, IReadOnlyList<string> Items,
    Guid? CustomerId = null, bool AwaitingCredit = false);

/// <summary>One lot of expired or damaged goods a customer gave back, waiting apart from saleable stock.</summary>
public sealed record NonSaleableDto(DateTimeOffset At, string NoteNo, string Name, decimal Quantity, decimal Value, ReturnReason Reason, string? BatchNo);

public static class SaleReturns
{
    public static IEndpointRouteBuilder MapSaleReturns(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/returns").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapPost("", AddAsync).RequireOwnerOrSupervisor().RequireBillPasscode();
        group.MapGet("/non-saleable", NonSaleableAsync);
        group.MapPost("/credit-note", CreditNoteAsync).RequireOwnerOrSupervisor();
        return app;
    }

    public static bool KeepsOffShelf(ReturnReason? reason) => reason is ReturnReason.Expired or ReturnReason.Damaged;

    private static IResult Invalid(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    private static async Task<IReadOnlyList<SaleReturnDto>> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.SaleReturns.AsNoTracking().Include(r => r.Lines).OrderByDescending(r => r.OccurredAt).Take(200).ToListAsync(ct);
        var ids = rows.Where(r => r.CustomerId != null).Select(r => r.CustomerId!.Value).Distinct().ToList();
        var names = await db.Customers.AsNoTracking().Where(c => ids.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        return rows.Select(r => new SaleReturnDto(r.Id, r.NoteNo, r.Reason, r.Total, r.Restocked, r.OccurredAt, r.CustomerId is { } c ? names.GetValueOrDefault(c) : null,
            r.Lines.Select(l => $"{l.Name} × {l.Quantity:0.###}").ToList(), r.CustomerId, r.CreditLater && r.CreditId == null)).ToList();
    }

    /// <summary>
    /// BUSY case 5: one credit note made by picking returns this customer sent earlier; only now does their khata come down.
    /// Sent again with the same id: already done.
    /// </summary>
    private static async Task<IResult> CreditNoteAsync(ReturnCreditNoteRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.SaleReturns.AnyAsync(r => r.CreditId == request.Id, ct))
        {
            return TypedResults.Ok(new { request.Id });
        }

        var ids = (request.ReturnIds ?? []).Distinct().ToList();
        if (request.Id == Guid.Empty || ids.Count is 0 or > 50)
        {
            return Invalid("ReturnIds", "Pick the returns this credit note is for.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var picked = await db.SaleReturns.FromSql($"SELECT * FROM sale_returns WHERE id = ANY({ids.ToArray()}) FOR UPDATE").ToListAsync(ct);
        if (picked.Count != ids.Count || picked.Any(r => !r.CreditLater || r.CreditId != null) || picked.Select(r => r.CustomerId).Distinct().Count() != 1)
        {
            return Invalid("ReturnIds", "Pick returns of one customer that are still waiting for their credit.");
        }

        var (now, userId, customerId) = (clock.GetUtcNow(), user.UserId()!.Value, picked[0].CustomerId!.Value);
        var total = picked.Sum(r => r.Total);
        foreach (var r in picked)
        {
            r.CreditId = request.Id;
            r.CreditedAt = now;
        }

        db.LedgerEntries.Add(new LedgerEntry
        {
            Id = request.Id, CustomerId = customerId, Kind = LedgerEntryKind.Return, Amount = -total, OccurredAt = now, CreatedByUserId = userId,
            Note = "Credit for " + string.Join(", ", picked.OrderBy(r => r.Number).Select(r => r.NoteNo)),
        });
        await db.SaveChangesAsync(ct);
        await db.Customers.Where(c => c.Id == customerId).ExecuteUpdateAsync(s => s.SetProperty(c => c.Balance, c => c.Balance - total), ct);
        await transaction.CommitAsync(ct);
        return TypedResults.Ok(new { request.Id, Total = total });
    }

    private static async Task<IResult> AddAsync(SaleReturnRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.SaleReturns.AsNoTracking().Include(r => r.Lines).SingleOrDefaultAsync(r => r.Id == request.Id, ct) is { } done)
        {
            return TypedResults.Ok(new SaleReturnDto(done.Id, done.NoteNo, done.Reason, done.Total, done.Restocked, done.OccurredAt, null, done.Lines.Select(l => $"{l.Name} × {l.Quantity:0.###}").ToList()));
        }

        var asked = (request.Lines ?? []).Where(l => l.Quantity > 0).ToList();
        if (request.Id == Guid.Empty) return Invalid("Id", "The app must send an ID for every new record.");
        if (asked.Count is 0 or > 50) return Invalid("Lines", "Add the items coming back.");
        if (!Enum.IsDefined(request.Reason)) return Invalid("Reason", "Choose why the goods came back.");
        if (request.Note?.Trim().Length > 200) return Invalid("Note", "Keep the note under 200 letters.");
        var products = await db.Products.Where(p => asked.Select(a => a.ProductId).Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        if (asked.Any(a => !products.ContainsKey(a.ProductId) || !Money.IsValidQuantity(a.Quantity) || a.Rate < 0 || a.Rate > Money.MaxAmount || decimal.Round(a.Rate, 2) != a.Rate))
        {
            return Invalid("Lines", "Check the items, quantities and rates.");
        }

        // Never more back than the item sells for: the refund can't beat the shelf price (or the MRP).
        if (asked.FirstOrDefault(a => a.Rate > Math.Max(products[a.ProductId].SellingPrice, products[a.ProductId].Mrp ?? 0)) is { } high)
        {
            return Invalid("Lines", $"{products[high.ProductId].Name}: the refund rate is above its selling price.");
        }

        if (request.CustomerId is { } cid && !await db.Customers.AnyAsync(c => c.Id == cid, ct))
        {
            return Invalid("CustomerId", "Choose a customer from the list.");
        }

        var restock = !KeepsOffShelf(request.Reason);
        var today = IndiaTime.Today(clock);
        // An item kept by batch goes back into its batch, so the batch must be named and not expired.
        var batched = await Batches.KeptByBatchAsync(db, products.Keys, ct);
        // A grocery item in MRP lots goes back on its newest lot, with no batch to name.
        var inLots = await Batches.InMrpLotsAsync(db, products.Keys, ct);
        foreach (var a in asked.Where(a => restock && (batched.Contains(a.ProductId) || !string.IsNullOrWhiteSpace(a.BatchNo))))
        {
            if (string.IsNullOrWhiteSpace(a.BatchNo) || Batches.ParseExpiry(a.ExpiryMonth) is not { } exp)
            {
                return Invalid("Lines", $"{products[a.ProductId].Name}: enter the batch and expiry printed on the pack.");
            }

            if (exp < today)
            {
                return Invalid("Lines", $"{products[a.ProductId].Name}: this pack has expired. Choose the reason \"Expired\".");
            }
        }

        var now = clock.GetUtcNow();
        var userId = user.UserId()!.Value;
        var india = now.ToOffset(IndiaTime.Offset);
        var startYear = india.Month >= 4 ? india.Year : india.Year - 1;
        var year = $"{startYear}-{(startYear + 1) % 100:D2}";
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var record = new SaleReturn
        {
            Id = request.Id, FinancialYear = year, Number = await db.NextNumberAsync<SaleReturn>(ct, year), CustomerId = request.CustomerId, Reason = request.Reason,
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim(), Restocked = restock, OccurredAt = now, CreatedByUserId = userId,
            RefundMode = request.CustomerId is null ? request.RefundMode is PaymentMode.Upi or PaymentMode.Card or PaymentMode.Bank ? request.RefundMode : PaymentMode.Cash : null,
        };
        foreach (var a in asked)
        {
            var product = products[a.ProductId];
            var batchNo = string.IsNullOrWhiteSpace(a.BatchNo) ? null : a.BatchNo.Trim().ToUpperInvariant();
            record.Lines.Add(new SaleReturnLine { ProductId = a.ProductId, Name = product.Name, Quantity = a.Quantity, Rate = a.Rate, BatchNo = batchNo });
            if (!restock) continue;
            ProductBatch? batch = null;
            if (batchNo is not null && Batches.ParseExpiry(a.ExpiryMonth) is { } expiry)
            {
                batch = await Batches.AddToBatchAsync(db, a.ProductId, batchNo, expiry, product.Mrp ?? a.Rate, product.CostPrice, a.Quantity, now, ct, keepRates: true);
            }
            else if (inLots.Contains(a.ProductId))
            {
                await Batches.AdjustAsync(db, a.ProductId, a.Quantity, ct);
            }

            db.StockMovements.Add(new StockMovement
            {
                RefType = "sale_return", RefId = record.Id, ProductId = a.ProductId, BatchId = batch?.Id, Kind = StockMovementKind.Adjustment, Reason = StockReason.Return,
                Quantity = a.Quantity, OccurredAt = now, CreatedByUserId = userId, Note = record.NoteNo,
            });
        }

        record.Total = record.Lines.Sum(l => Money.LineAmount(l.Quantity, l.Rate, products[l.ProductId].Unit));
        db.SaleReturns.Add(record);
        record.CreditLater = request.CreditLater && request.CustomerId is not null;
        if (record.CreditLater)
        {
            // Credit later: the goods are in; neither the khata nor the drawer moves until the credit note.
        }
        else if (request.CustomerId is { } customerId)
        {
            db.LedgerEntries.Add(new LedgerEntry { CustomerId = customerId, Kind = LedgerEntryKind.Return, Amount = -record.Total, Note = record.NoteNo, OccurredAt = now, CreatedByUserId = userId });
        }
        else if (record.Total > 0)
        {
            db.Expenses.Add(new Expense { Amount = record.Total, Category = ExpenseCategory.Other, Mode = record.RefundMode!.Value, Note = $"Refund {record.NoteNo}", OccurredAt = now, CreatedByUserId = userId });
        }

        await db.SaveChangesAsync(ct);
        if (request.CustomerId is { } owing && !record.CreditLater)
        {
            await db.Customers.Where(c => c.Id == owing).ExecuteUpdateAsync(s => s.SetProperty(c => c.Balance, c => c.Balance - record.Total), ct);
        }

        if (restock)
        {
            foreach (var g in asked.GroupBy(a => a.ProductId))
            {
                var quantity = g.Sum(a => a.Quantity);
                await db.Products.Where(p => p.Id == g.Key).ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + quantity), ct);
            }
        }

        await transaction.CommitAsync(ct);
        return TypedResults.Ok(new SaleReturnDto(record.Id, record.NoteNo, record.Reason, record.Total, record.Restocked, record.OccurredAt, null, record.Lines.Select(l => $"{l.Name} × {l.Quantity:0.###}").ToList()));
    }

    /// <summary>Expired and damaged goods customers gave back, with or without the bill: kept apart, never sold.</summary>
    private static async Task<IReadOnlyList<NonSaleableDto>> NonSaleableAsync(AppDbContext db, CancellationToken ct)
    {
        var walkIn = await db.SaleReturns.AsNoTracking().Include(r => r.Lines).Where(r => r.Reason == ReturnReason.Expired || r.Reason == ReturnReason.Damaged)
            .OrderByDescending(r => r.OccurredAt).Take(500).ToListAsync(ct);
        var notes = await db.CreditNotes.AsNoTracking().Include(n => n.Lines).Where(n => n.ReasonKind == ReturnReason.Expired || n.ReasonKind == ReturnReason.Damaged)
            .OrderByDescending(n => n.OccurredAt).Take(500).ToListAsync(ct);
        return walkIn.SelectMany(r => r.Lines.Select(l => new NonSaleableDto(r.OccurredAt, r.NoteNo, l.Name, l.Quantity, Money.LineAmount(l.Quantity, l.Rate), r.Reason, l.BatchNo)))
            .Concat(notes.SelectMany(n => n.Lines.Select(l => new NonSaleableDto(n.OccurredAt, n.NoteNo, l.Name, l.Quantity, l.Amount, n.ReasonKind!.Value, null))))
            .OrderByDescending(x => x.At).ToList();
    }
}
