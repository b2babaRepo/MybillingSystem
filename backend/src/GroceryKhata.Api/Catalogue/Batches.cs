using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// One batch of a medicine on the shelf: its batch number, expiry (good to the end of that month, as packs print MM/YYYY),
/// MRP and what it cost. Selling takes the batch that expires first; an expired batch is never sold.
/// </summary>
public sealed class ProductBatch : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid ProductId { get; set; }

    public required string BatchNo { get; set; }

    /// <summary>The last day of the expiry month.</summary>
    public DateOnly Expiry { get; set; }

    public decimal Mrp { get; set; }

    /// <summary>Cost of one unit, without GST, after free goods (10+1 makes it 10/11 of the rate).</summary>
    public decimal? CostPrice { get; set; }

    public decimal Quantity { get; set; }

    public DateTimeOffset ReceivedAt { get; set; }

    /// <summary>Marg's three sale rates for this batch (GST included): A for everyone, B and C for customers put on them. Null: the item's own price.</summary>
    public decimal? RateA { get; set; }

    public decimal? RateB { get; set; }

    public decimal? RateC { get; set; }
}

/// <summary>How much of a batch a bill took, so cancelling the bill puts it back on that batch.</summary>
public sealed class BatchSale : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid BillId { get; set; }

    public Guid BatchId { get; set; }

    public Guid ProductId { get; set; }

    public decimal Quantity { get; set; }
}

/// <summary><see cref="ExpiryMonth"/>: "2027-05" (the month printed on the pack).</summary>
public sealed record BatchRequest(Guid Id, string? BatchNo, string? ExpiryMonth, decimal Mrp, decimal? CostPrice, decimal Quantity, decimal FreeQuantity = 0, bool Opening = false);

public sealed record BatchDto(Guid Id, Guid ProductId, string BatchNo, DateOnly Expiry, decimal Mrp, decimal? CostPrice, decimal Quantity, bool Expired, int DaysLeft, decimal? RateA = null, decimal? RateB = null, decimal? RateC = null);

public sealed record ExpiringDto(Guid Id, Guid ProductId, string ProductName, string BatchNo, DateOnly Expiry, decimal Quantity, decimal Value, bool Expired, int DaysLeft);

public static class Batches
{
    public static IEndpointRouteBuilder MapBatches(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Products").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/products/{productId:guid}/batches", ListAsync);
        group.MapPost("/products/{productId:guid}/batches", ReceiveAsync);
        group.MapGet("/batches/expiring", ExpiringAsync);
        return app;
    }

    private static DateOnly Today(TimeProvider clock) => DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(IndiaTime.Offset).DateTime);

    /// <summary>
    /// A grocery MRP lot: packs of an ordinary item that came at one MRP ("MRP 27"), kept apart from packs at another
    /// MRP so the older ones sell first at their own printed price (Marg's MRP-wise stock). It never expires. An item
    /// gets lots only once two MRPs are on its shelf at the same time; until then it is kept as one stock.
    /// </summary>
    public static readonly DateOnly MrpLotExpiry = DateOnly.MaxValue;

    public static string MrpLotNo(decimal mrp) => $"MRP {mrp:0.##}";

    public static bool IsMrpLot(ProductBatch b) => b.Expiry == MrpLotExpiry;

    /// <summary>Items kept by real batches (medicines with an expiry), which must name the batch to come in or go back. Items with only MRP lots aren't.</summary>
    public static async Task<HashSet<Guid>> KeptByBatchAsync(AppDbContext db, IEnumerable<Guid> productIds, CancellationToken ct)
    {
        var ids = productIds.Distinct().ToList();
        return (await db.ProductBatches.AsNoTracking().Where(b => ids.Contains(b.ProductId) && b.Expiry != MrpLotExpiry).Select(b => b.ProductId).Distinct().ToListAsync(ct)).ToHashSet();
    }

    /// <summary>Items kept in MRP lots (and no real batches).</summary>
    public static async Task<HashSet<Guid>> InMrpLotsAsync(AppDbContext db, IEnumerable<Guid>? productIds, CancellationToken ct)
    {
        var lots = db.ProductBatches.AsNoTracking().Where(b => b.Expiry == MrpLotExpiry);
        if (productIds is not null)
        {
            var ids = productIds.Distinct().ToList();
            lots = lots.Where(b => ids.Contains(b.ProductId));
        }

        return (await lots.Select(b => b.ProductId).Distinct().ToListAsync(ct)).ToHashSet();
    }

    /// <summary>
    /// A grocery pack coming in at <paramref name="mrp"/> (none: the item's MRP). While the item has one MRP it stays one
    /// stock and only its MRP and price follow. When a different MRP arrives with old packs still in hand, the packs in
    /// hand become the first lot (at the old MRP and cost) and the new ones a second. Once in lots, every arrival goes on
    /// its MRP's lot. The price follows as for medicines: a shop selling at MRP sells at the lowest MRP still on the
    /// shelf, and no price is left above it. Returns the lot the units went on (null when the item isn't in lots) and
    /// the highest price any pack on the shelf may sell at (the lowest lot's MRP).
    /// </summary>
    public static async Task<(ProductBatch? Lot, decimal? Ceiling)> ReceiveMrpLotAsync(AppDbContext db, Product product, decimal? mrp, decimal? cost, decimal units, decimal held, decimal? heldCost,
        DateTimeOffset now, CancellationToken ct)
    {
        var lots = db.ProductBatches.Local.Where(b => b.ProductId == product.Id && IsMrpLot(b)).ToList();
        foreach (var b in await db.ProductBatches.Where(b => b.ProductId == product.Id && b.Expiry == MrpLotExpiry).ToListAsync(ct))
        {
            if (!lots.Contains(b)) lots.Add(b);
        }

        var onShelf = lots.Where(b => b.Quantity > 0).ToList();
        var lowestBefore = onShelf.Count > 0 ? onShelf.Min(b => b.Mrp) : product.Mrp;
        // No MRP known before: the price is the shop's own, so it stays (it may sell under the MRP).
        var atMrp = product.SellingPrice <= 0 || product.SellingPrice >= lowestBefore;
        if (mrp is not { } packMrp)
        {
            if (lots.Count == 0 || product.Mrp is not { } itemMrp) return (null, null);
            packMrp = itemMrp;
        }

        if (lots.Count == 0)
        {
            if (product.Mrp is not { } oldMrp || oldMrp == packMrp || held <= 0)
            {
                // One MRP on the shelf: no lots, the item just takes the pack's MRP.
                product.Mrp = packMrp;
                product.SellingPrice = atMrp ? packMrp : Math.Min(product.SellingPrice, packMrp);
                return (null, packMrp);
            }

            // Two MRPs at once: the packs in hand are the first lot, a moment older than the new one.
            var first = new ProductBatch { ProductId = product.Id, BatchNo = MrpLotNo(oldMrp), Expiry = MrpLotExpiry, Mrp = oldMrp, CostPrice = heldCost, Quantity = held, ReceivedAt = now.AddSeconds(-1) };
            db.ProductBatches.Add(first);
            onShelf.Add(first);
        }

        var lot = await AddToBatchAsync(db, product.Id, MrpLotNo(packMrp), MrpLotExpiry, packMrp, cost, units, now, ct);
        if (!onShelf.Contains(lot)) onShelf.Add(lot);
        var lowest = onShelf.Min(b => b.Mrp);
        product.SellingPrice = atMrp ? lowest : Math.Min(product.SellingPrice, lowest);
        product.Mrp = onShelf.Max(b => b.Mrp);
        return (lot, lowest);
    }

    /// <summary>"Batch B123, exp 05/27": how a bill line names the batches it came from. An MRP lot is just "MRP 27".</summary>
    public static string Label(IEnumerable<(string BatchNo, DateOnly Expiry)> batches)
    {
        var label = string.Join("; ", batches.Select(b => b.Expiry == MrpLotExpiry ? b.BatchNo : $"{b.BatchNo} exp {b.Expiry:MM/yy}"));
        return label.Length <= 200 ? label : label[..199] + "…";
    }

    private static BatchDto ToDto(ProductBatch b, DateOnly today) =>
        new(b.Id, b.ProductId, b.BatchNo, b.Expiry, b.Mrp, b.CostPrice, b.Quantity, b.Expiry < today, b.Expiry.DayNumber - today.DayNumber, b.RateA, b.RateB, b.RateC);

    private static async Task<IResult> ListAsync(Guid productId, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = Today(clock);
        var list = await db.ProductBatches.AsNoTracking().Where(b => b.ProductId == productId && b.Quantity > 0).OrderBy(b => b.Expiry).ThenBy(b => b.ReceivedAt).ToListAsync(ct);
        return TypedResults.Ok(list.Select(b => ToDto(b, today)).ToList());
    }

    /// <summary>
    /// Stock received in a batch (paid plus free units). The item's stock goes up; if the batch is already on the shelf
    /// (same number and expiry) it is topped up. The item's MRP and cost follow the newest batch; its price, see <see cref="FollowMrpAsync"/>.
    /// </summary>
    private static async Task<IResult> ReceiveAsync(Guid productId, BatchRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var product = await db.Products.SingleOrDefaultAsync(p => p.Id == productId && p.IsActive, ct);
        if (product is null || product.IsService)
        {
            return TypedResults.NotFound();
        }

        if (await db.StockMovements.AnyAsync(m => m.Id == request.Id, ct))
        {
            return await ListAsync(productId, db, clock, ct);
        }

        var batchNo = request.BatchNo?.Trim().ToUpperInvariant();
        if (request.Id == Guid.Empty) return Invalid("Id", "The app must send an ID for every new record.");
        if (batchNo is not { Length: >= 1 and <= 30 }) return Invalid("BatchNo", "Enter the batch number printed on the pack.");
        if (!DateOnly.TryParseExact($"{request.ExpiryMonth}-01", "yyyy-MM-dd", out var first)) return Invalid("ExpiryMonth", "Enter the expiry month (MM/YYYY).");
        var expiry = first.AddMonths(1).AddDays(-1);
        var today = Today(clock);
        if (expiry < today) return Invalid("ExpiryMonth", "This batch has already expired.");
        if (expiry > today.AddYears(10)) return Invalid("ExpiryMonth", "Check the expiry month.");
        if (request.Mrp <= 0 || !Money.IsValidAmount(request.Mrp)) return Invalid("Mrp", "Enter the MRP printed on the pack.");
        if (request.CostPrice is { } c && (c < 0 || c > request.Mrp || decimal.Round(c, 2) != c)) return Invalid("CostPrice", "The cost must be between ₹0 and the MRP.");
        if (!Money.IsValidQuantity(request.Quantity) || request.FreeQuantity < 0 || (request.FreeQuantity > 0 && !Money.IsValidQuantity(request.FreeQuantity)))
        {
            return Invalid("Quantity", "Enter how many came, with at most three decimals.");
        }

        var units = request.Quantity + request.FreeQuantity;
        // Free goods lower the real cost of every unit: 10 paid + 1 free at ₹76 is ₹69.09 each.
        var cost = request.CostPrice is { } paid ? decimal.Round(paid * request.Quantity / units, 2, MidpointRounding.AwayFromZero) : (decimal?)null;
        var now = clock.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await FollowMrpAsync(db, product, request.Mrp, today, ct);
        var batch = await AddToBatchAsync(db, productId, batchNo, expiry, request.Mrp, cost, units, now, ct);
        db.StockMovements.Add(new StockMovement
        {
            // Opening stock entered batch by batch (the shelf on day one) is kept apart from goods bought.
            Id = request.Id, ProductId = productId, BatchId = batch.Id, Kind = request.Opening ? StockMovementKind.Opening : StockMovementKind.Purchase, Quantity = units, CostPrice = cost,
            Note = $"Batch {batchNo} exp {expiry:MM/yy}", OccurredAt = now, CreatedByUserId = user.UserId()!.Value,
        });
        product.CostPrice = cost ?? product.CostPrice;
        await db.SaveChangesAsync(ct);
        await db.Products.Where(p => p.Id == productId).ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + units), ct);
        await transaction.CommitAsync(ct);
        return await ListAsync(productId, db, clock, ct);
    }

    /// <summary>
    /// A new batch brings a new MRP. A shop selling at MRP follows it, but no higher than the lowest MRP still on the
    /// shelf, as those packs sell first; a price the shop set lower stays, unless the new MRP is below it.
    /// </summary>
    public static async Task FollowMrpAsync(AppDbContext db, Product product, decimal mrp, DateOnly today, CancellationToken ct)
    {
        // No MRP known before: the price is the shop's own, so it stays.
        var atMrp = product.SellingPrice <= 0 || product.SellingPrice >= product.Mrp;
        // Batches on the same distributor's bill aren't saved yet: they count too, or two batches of one medicine on one
        // bill would leave the price at the dearer MRP, and the older pack's sale would be refused.
        var mrps = (await db.ProductBatches.AsNoTracking().Where(b => b.ProductId == product.Id && b.Expiry >= today).Select(b => new { b.Id, b.Quantity, b.Mrp }).ToListAsync(ct))
            .ToDictionary(b => b.Id, b => (b.Quantity, b.Mrp));
        foreach (var b in db.ProductBatches.Local.Where(b => b.ProductId == product.Id && b.Expiry >= today))
        {
            mrps[b.Id] = (b.Quantity, b.Mrp);
        }

        var onShelf = mrps.Values.Where(b => b.Quantity > 0).Select(b => (decimal?)b.Mrp).Min();
        product.SellingPrice = atMrp ? Math.Min(mrp, onShelf ?? mrp) : Math.Min(product.SellingPrice, mrp);
        // The item's MRP is the ceiling for any pack of it: the highest MRP still printed on stock in hand, so older packs
        // at a higher MRP can still sell at it. Each batch is still held to its own MRP when sold.
        var highest = mrps.Values.Where(b => b.Quantity > 0).Select(b => (decimal?)b.Mrp).Max();
        product.Mrp = Math.Max(mrp, highest ?? mrp);
    }

    /// <summary>"2027-05" → 31 May 2027 (packs are good to the end of the month), or null when it isn't a month.</summary>
    public static DateOnly? ParseExpiry(string? month) =>
        DateOnly.TryParseExact($"{month}-01", "yyyy-MM-dd", out var first) ? first.AddMonths(1).AddDays(-1) : null;

    /// <summary>
    /// Adds units to a batch on the shelf (same number and expiry), or starts one. The caller moves the item's stock.
    /// With <paramref name="keepRates"/> (goods coming back, not bought) a batch already on the shelf keeps its own MRP and cost.
    /// </summary>
    public static async Task<ProductBatch> AddToBatchAsync(AppDbContext db, Guid productId, string batchNo, DateOnly expiry, decimal mrp, decimal? cost, decimal units, DateTimeOffset now, CancellationToken ct, bool keepRates = false)
    {
        var batch = db.ProductBatches.Local.SingleOrDefault(b => b.ProductId == productId && b.BatchNo == batchNo && b.Expiry == expiry)
            ?? await db.ProductBatches.SingleOrDefaultAsync(b => b.ProductId == productId && b.BatchNo == batchNo && b.Expiry == expiry, ct);
        if (batch is null)
        {
            batch = new ProductBatch { ProductId = productId, BatchNo = batchNo, Expiry = expiry, Mrp = mrp, CostPrice = cost, ReceivedAt = now };
            db.ProductBatches.Add(batch);
        }
        else if (!keepRates)
        {
            (batch.Mrp, batch.CostPrice) = (mrp, cost ?? batch.CostPrice);
        }

        batch.Quantity += units;
        return batch;
    }

    /// <summary>Batches expired or expiring within <paramref name="days"/> (90 by default), soonest first, with their value at cost: what to return to the distributor.</summary>
    private static async Task<IReadOnlyList<ExpiringDto>> ExpiringAsync(int? days, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = Today(clock);
        var until = today.AddDays(Math.Clamp(days ?? 90, 0, 365));
        var list = await (from b in db.ProductBatches.AsNoTracking()
                          join p in db.Products.AsNoTracking() on b.ProductId equals p.Id
                          where b.Quantity > 0 && b.Expiry <= until
                          orderby b.Expiry, p.Name
                          select new { b, p.Name }).Take(500).ToListAsync(ct);
        return list.Select(x => new ExpiringDto(x.b.Id, x.b.ProductId, x.Name, x.b.BatchNo, x.b.Expiry, x.b.Quantity, Money.LineAmount(x.b.Quantity, x.b.CostPrice ?? 0),
            x.b.Expiry < today, x.b.Expiry.DayNumber - today.DayNumber)).ToList();
    }

    /// <summary>
    /// Takes a bill's items from their batches, the one expiring first first, inside the bill's transaction. Items with no
    /// batches are left alone. Returns an error when the unexpired batches don't have enough (an expired pack can't be sold).
    /// Each line gets its batch numbers and expiry, and the cost of the batches it came from.
    /// </summary>
    public static async Task<string?> AllocateAsync(AppDbContext db, Guid billId, IReadOnlyList<BillLine> lines, IReadOnlyCollection<Guid> productIds, DateOnly today, CancellationToken ct,
        IReadOnlyDictionary<int, Guid>? chosen = null)
    {
        if (productIds.Count == 0)
        {
            return null;
        }

        var ids = productIds.ToArray();
        // Lock the batches so two counters can't sell the same strip.
        var batches = await db.ProductBatches.FromSql($"SELECT * FROM product_batches WHERE product_id = ANY({ids}) ORDER BY expiry, received_at FOR UPDATE").ToListAsync(ct);
        if (batches.Count == 0)
        {
            return null;
        }

        // Units sent to a godown are in the back room: the counter sells the shelf's batches first, the godown's last.
        var inGodowns = (await Godowns.HeldByBatchAsync(db, ids, ct)).GroupBy(h => h.Key.Batch).ToDictionary(g => g.Key, g => g.Sum(h => h.Value));
        decimal OnShelf(ProductBatch b) => b.Quantity - Math.Max(0, inGodowns.GetValueOrDefault(b.Id));
        var emptied = new List<ProductBatch>();
        foreach (var line in lines.Where(l => l.ProductId is { } id && batches.Any(b => b.ProductId == id)))
        {
            var left = line.Quantity + line.FreeQuantity;
            var taken = new List<(ProductBatch Batch, decimal Quantity)>();
            // The batch the counter picked goes first (the pack in hand), then the one expiring first.
            var picked = chosen?.GetValueOrDefault(line.LineNo);
            foreach (var batch in batches.Where(b => b.ProductId == line.ProductId && b.Expiry >= today && b.Quantity > 0)
                         .OrderBy(b => b.Id == picked ? 0 : 1).ThenBy(b => OnShelf(b) > 0 ? 0 : 1).ThenBy(b => b.Expiry).ThenBy(b => b.ReceivedAt))
            {
                var take = Math.Min(left, batch.Quantity);
                batch.Quantity -= take;
                left -= take;
                taken.Add((batch, take));
                if (left == 0)
                {
                    break;
                }
            }

            emptied.AddRange(taken.Where(t => t.Batch.Quantity == 0).Select(t => t.Batch));
            // A grocery item in MRP lots can have a few units outside them (counted in, or come on a goods receipt): they sell too.
            if (left > 0 && batches.Any(b => b.ProductId == line.ProductId && IsMrpLot(b)) && !batches.Any(b => b.ProductId == line.ProductId && !IsMrpLot(b)))
            {
                left = 0;
            }

            if (left > 0)
            {
                var good = taken.Sum(t => t.Quantity);
                return batches.Any(b => b.ProductId == line.ProductId && b.Expiry < today)
                    ? $"{line.Name}: only {good:0.###} in stock that hasn't expired. Expired packs can't be sold."
                    : $"{line.Name}: only {good:0.###} in stock. Receive a new batch first.";
            }

            // Each pack's own MRP is the limit, and an older one can be lower than the item's.
            if (taken.Select(t => t.Batch).FirstOrDefault(b => line.UnitPrice > b.Mrp) is { } lower)
            {
                if (IsMrpLot(lower)) return $"{line.Name}: the packs at MRP ₹{Money.Rs(lower.Mrp)} sell first, so the price can't be above ₹{Money.Rs(lower.Mrp)}.";
                return $"{line.Name}: batch {lower.BatchNo} has MRP ₹{Money.Rs(lower.Mrp)}, so the price can't be above it.";
            }

            line.Batch = Label(taken.Select(t => (t.Batch.BatchNo, t.Batch.Expiry)));
            // Free units' cost is spread over the paid ones, so the margin shows what the scheme really cost.
            if (taken.All(t => t.Batch.CostPrice is not null))
            {
                line.UnitCost = decimal.Round(taken.Sum(t => t.Quantity * t.Batch.CostPrice!.Value) / line.Quantity, 2, MidpointRounding.AwayFromZero);
            }

            db.BatchSales.AddRange(taken.Select(t => new BatchSale { BillId = billId, BatchId = t.Batch.Id, ProductId = t.Batch.ProductId, Quantity = t.Quantity }));
        }

        // The last pack at the lower MRP is gone: a shop that sold at that MRP now sells at the next lot's (or batch's).
        foreach (var gone in emptied.GroupBy(b => b.ProductId))
        {
            var rest = batches.Where(b => b.ProductId == gone.Key && b.Expiry >= today && b.Quantity > 0).ToList();
            if (rest.Count == 0 || await db.Products.FindAsync([gone.Key], ct) is not { } product) continue;
            var next = rest.Min(b => b.Mrp);
            if (gone.Any(b => b.Mrp == product.SellingPrice) && next > product.SellingPrice) product.SellingPrice = next;
            product.Mrp = rest.Max(b => b.Mrp);
        }

        await db.SaveChangesAsync(ct);
        return null;
    }

    /// <summary>Goods taken back on a credit note go on the batches this bill took them from.</summary>
    public static async Task ReturnAsync(AppDbContext db, Guid billId, Guid productId, decimal quantity, CancellationToken ct)
    {
        foreach (var sale in await db.BatchSales.Where(s => s.BillId == billId && s.ProductId == productId && s.Quantity > 0).ToListAsync(ct))
        {
            var back = Math.Min(sale.Quantity, quantity);
            sale.Quantity -= back;
            quantity -= back;
            await db.ProductBatches.Where(b => b.Id == sale.BatchId).ExecuteUpdateAsync(u => u.SetProperty(b => b.Quantity, b => b.Quantity + back), ct);
            // The older pack is on the shelf again: the item can't be priced above what is printed on it.
            if (await db.ProductBatches.AsNoTracking().Where(b => b.Id == sale.BatchId).Select(b => (decimal?)b.Mrp).SingleOrDefaultAsync(ct) is { } printed
                && await db.Products.FindAsync([productId], ct) is { } item && item.SellingPrice > printed)
            {
                item.SellingPrice = printed;
            }

            if (quantity == 0)
            {
                break;
            }
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>
    /// A stock correction, so the batches agree with the shelf: losses come off the oldest packs first, and a count
    /// that found more goes on the newest. In the caller's transaction. Items with no batches are left alone.
    /// </summary>
    public static async Task AdjustAsync(AppDbContext db, Guid productId, decimal quantity, CancellationToken ct)
    {
        var batches = await db.ProductBatches.FromSql($"SELECT * FROM product_batches WHERE product_id = {productId} ORDER BY expiry, received_at FOR UPDATE").ToListAsync(ct);
        if (batches.Count == 0)
        {
            return;
        }

        if (quantity > 0)
        {
            batches[^1].Quantity += quantity;
        }

        var left = -quantity;
        foreach (var batch in batches.Where(b => b.Quantity > 0))
        {
            if (left <= 0)
            {
                break;
            }

            var take = Math.Min(left, batch.Quantity);
            batch.Quantity -= take;
            left -= take;
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>A cancelled bill's units go back on the batches they came from.</summary>
    public static async Task RestoreAsync(AppDbContext db, Guid billId, CancellationToken ct)
    {
        var sales = await db.BatchSales.AsNoTracking().Where(s => s.BillId == billId).ToListAsync(ct);
        foreach (var s in sales)
        {
            await db.ProductBatches.Where(b => b.Id == s.BatchId).ExecuteUpdateAsync(u => u.SetProperty(b => b.Quantity, b => b.Quantity + s.Quantity), ct);
        }
    }
}
