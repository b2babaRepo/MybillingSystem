using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A running order at a restaurant, cafe or dhaba: a table (or a parcel, a delivery, a Swiggy or Zomato order) kept
/// open while the kitchen gets one KOT after another, then settled into one bill. Nothing here touches stock or money
/// until the bill is made; a line struck off after its KOT went to the kitchen stays on record with the reason, so the
/// owner sees every cancelled dish at day end (Marg's and Petpooja's "KOT cancel" report).
/// </summary>
public sealed class TableOrder : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public int Number { get; set; }

    /// <summary>"T4", "Garden 2", "Parcel 17": what the staff call it.</summary>
    public required string Table { get; set; }

    public TableOrderKind Kind { get; set; }

    public int Covers { get; set; }

    /// <summary>The captain or waiter who took the order, for waiter-wise sales.</summary>
    public string? Waiter { get; set; }

    /// <summary>A khata customer (a regular, a company, or the Swiggy/Zomato party whose payout comes later).</summary>
    public Guid? CustomerId { get; set; }

    public TableOrderStatus Status { get; set; }

    public DateTimeOffset OpenedAt { get; set; }

    public DateTimeOffset? ClosedAt { get; set; }

    public Guid? BillId { get; set; }

    public string? CancelReason { get; set; }

    public List<Kot> Kots { get; set; } = [];
}

/// <summary>A kitchen order ticket: the dishes sent to the kitchen at one time, numbered through the shop.</summary>
public sealed class Kot : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public int Number { get; set; }

    public Guid TableOrderId { get; set; }

    public DateTimeOffset SentAt { get; set; }

    public Guid SentByUserId { get; set; }

    /// <summary>Printed again after the first time: a leak when it grows (a second plate made off one ticket).</summary>
    public int Reprints { get; set; }

    public List<KotLine> Lines { get; set; } = [];
}

public sealed class KotLine : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid KotId { get; set; }

    public Guid? ProductId { get; set; }

    public required string Name { get; set; }

    public decimal Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    /// <summary>"Less spicy", "no onion": printed on the KOT for the cook.</summary>
    public string? Note { get; set; }

    /// <summary>How much of the line was struck off after it went to the kitchen (all of it, or part).</summary>
    public decimal VoidQuantity { get; set; }

    public string? VoidReason { get; set; }

    public Guid? VoidedByUserId { get; set; }

    public DateTimeOffset? VoidedAt { get; set; }
}

public enum TableOrderKind
{
    DineIn,
    Parcel,
    Delivery,
    Swiggy,
    Zomato,
    OtherApp,
}

public enum TableOrderStatus
{
    Open,
    Billed,
    Cancelled,
}

public sealed record OpenTableRequest(Guid Id, string? Table, TableOrderKind? Kind, int Covers, string? Waiter, Guid? CustomerId);

public sealed record KotLineRequest(Guid? ProductId, string? Name, decimal Quantity, decimal? UnitPrice, string? Note);

public sealed record KotRequest(Guid Id, IReadOnlyList<KotLineRequest>? Lines);

public sealed record VoidLineRequest(string? Reason, decimal? Quantity);

public sealed record MoveTableRequest(string? Table, Guid? IntoOrderId);

public sealed record SettleTableRequest(Guid BillId, decimal PaidAmount, PaymentMode? Mode, Guid? CustomerId, IReadOnlyList<BillPaymentRequest>? Payments = null, string? OperatorGstin = null, decimal? ServiceChargePercent = null);

public sealed record CancelTableRequest(string? Reason);

public sealed record KotLineDto(Guid Id, Guid? ProductId, string Name, decimal Quantity, decimal UnitPrice, string? Note, decimal VoidQuantity, string? VoidReason, decimal Amount);

public sealed record KotDto(Guid Id, int Number, DateTimeOffset SentAt, int Reprints, IReadOnlyList<KotLineDto> Lines);

public sealed record TableOrderDto(
    Guid Id, int Number, string Table, TableOrderKind Kind, int Covers, string? Waiter, Guid? CustomerId, string? CustomerName, TableOrderStatus Status,
    DateTimeOffset OpenedAt, DateTimeOffset? ClosedAt, Guid? BillId, string? CancelReason, decimal Total, IReadOnlyList<KotDto> Kots);

public sealed record VoidedLineDto(int Kot, string Table, string Name, decimal Quantity, decimal Amount, string Reason, DateTimeOffset At, string? By);

public sealed record KindSalesDto(TableOrderKind Kind, int Orders, decimal Amount);

public sealed record WaiterSalesDto(string Waiter, int Orders, int Covers, decimal Amount);

/// <summary>A day of tables: what was billed by order type and by waiter, and the leaks (struck-off dishes, cancelled tables, KOT reprints).</summary>
public sealed record TableDaySummaryDto(
    DateOnly Date, int Billed, int Covers, decimal Sales, IReadOnlyList<KindSalesDto> ByKind, IReadOnlyList<WaiterSalesDto> ByWaiter, IReadOnlyList<VoidedLineDto> Voids,
    decimal VoidAmount, IReadOnlyList<TableOrderDto> Cancelled, int Reprints, int StillOpen);

public static class TableOrders
{
    public static IEndpointRouteBuilder MapTableOrders(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/table-orders").WithTags("Tables").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", OpenListAsync);
        group.MapGet("/day", DayAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/{id:guid}", GetAsync);
        group.MapPost("", OpenAsync);
        group.MapPost("/{id:guid}/kot", KotAsync);
        group.MapPost("/{id:guid}/kots/{kotId:guid}/reprint", ReprintAsync);
        group.MapPost("/{id:guid}/lines/{lineId:guid}/void", VoidAsync);
        group.MapPost("/{id:guid}/move", MoveAsync);
        group.MapPost("/{id:guid}/settle", SettleAsync);
        group.MapPost("/{id:guid}/cancel", CancelAsync);
        return app;
    }

    /// <summary>SAC for restaurant service, used on an app order's line when the dish has no HSN of its own.</summary>
    public const string RestaurantSac = "996331";

    /// <summary>The app that pays GST on an order under section 9(5); null for dine-in, parcel and the shop's own delivery.</summary>
    public static string? EcoOperatorOf(TableOrderKind kind) => kind switch
    {
        TableOrderKind.Swiggy => "Swiggy",
        TableOrderKind.Zomato => "Zomato",
        TableOrderKind.OtherApp => "Other app",
        _ => null,
    };

    private static bool IsOwner(ClaimsPrincipal user) => user.HasClaim(AppClaims.Role, RoleNames.ToName(ShopRole.Owner));

    private static string? Clean(string? s, int max) => string.IsNullOrWhiteSpace(s) ? null : s.Trim()[..Math.Min(s.Trim().Length, max)];

    private static IQueryable<TableOrder> Full(AppDbContext db) => db.TableOrders.Include(o => o.Kots).ThenInclude(k => k.Lines);

    private static decimal Live(KotLine l) => l.Quantity - l.VoidQuantity;

    internal static decimal TotalOf(TableOrder o) => o.Kots.SelectMany(k => k.Lines).Sum(l => decimal.Round(Live(l) * l.UnitPrice, 2));

    private static TableOrderDto ToDto(TableOrder o, string? customer) => new(
        o.Id, o.Number, o.Table, o.Kind, o.Covers, o.Waiter, o.CustomerId, customer, o.Status, o.OpenedAt, o.ClosedAt, o.BillId, o.CancelReason, TotalOf(o),
        o.Kots.OrderBy(k => k.Number).Select(k => new KotDto(k.Id, k.Number, k.SentAt, k.Reprints,
            k.Lines.OrderBy(l => l.CreatedAt).ThenBy(l => l.Id).Select(l => new KotLineDto(l.Id, l.ProductId, l.Name, l.Quantity, l.UnitPrice, l.Note, l.VoidQuantity, l.VoidReason,
                decimal.Round(Live(l) * l.UnitPrice, 2))).ToList())).ToList());

    private static async Task<TableOrderDto> DtoAsync(AppDbContext db, TableOrder o, CancellationToken ct) =>
        ToDto(o, o.CustomerId is { } c ? await db.Customers.AsNoTracking().Where(x => x.Id == c).Select(x => x.Name).SingleOrDefaultAsync(ct) : null);

    /// <summary>Every open table, parcel and app order, oldest first.</summary>
    private static async Task<List<TableOrderDto>> OpenListAsync(AppDbContext db, CancellationToken ct)
    {
        var orders = await Full(db).AsNoTracking().AsSplitQuery().Where(o => o.Status == TableOrderStatus.Open).OrderBy(o => o.OpenedAt).ToListAsync(ct);
        var ids = orders.Where(o => o.CustomerId != null).Select(o => o.CustomerId!.Value).Distinct().ToList();
        var names = await db.Customers.AsNoTracking().Where(c => ids.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        return orders.Select(o => ToDto(o, o.CustomerId is { } c ? names.GetValueOrDefault(c) : null)).ToList();
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        await Full(db).AsNoTracking().AsSplitQuery().SingleOrDefaultAsync(o => o.Id == id, ct) is { } o ? TypedResults.Ok(await DtoAsync(db, o, ct)) : TypedResults.NotFound();

    /// <summary>Opens a table (or a parcel or app order). One open order per dine-in table: a second is refused, so two captains don't run one table twice.</summary>
    private static async Task<IResult> OpenAsync(OpenTableRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await Full(db).AsNoTracking().AsSplitQuery().SingleOrDefaultAsync(o => o.Id == request.Id, ct) is { } existing)
        {
            return TypedResults.Ok(await DtoAsync(db, existing, ct));
        }

        var errors = new Dictionary<string, string[]>();
        if (request.Id == Guid.Empty) errors["Id"] = ["The app must send an ID for every new record."];
        var kind = request.Kind ?? TableOrderKind.DineIn;
        if (!Enum.IsDefined(kind)) errors["Kind"] = ["Choose dine-in, parcel, delivery or an app."];
        var number = await db.NextNumberAsync<TableOrder>(ct);
        var table = Clean(request.Table, 30) ?? (kind == TableOrderKind.DineIn ? null : $"{kind} {number}");
        if (table is null) errors["Table"] = ["Which table?"];
        if (request.Covers is < 0 or > 200) errors["Covers"] = ["How many people?"];
        if (request.CustomerId is { } customer && !await db.Customers.AnyAsync(c => c.Id == customer, ct)) errors["CustomerId"] = ["Customer not found."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        if (kind == TableOrderKind.DineIn && await TableBusyAsync(db, table!, null, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: $"{table} already has an open order. Add to it, or move it first.");
        }

        var order = new TableOrder
        {
            Id = request.Id, Number = number, Table = table!, Kind = kind, Covers = request.Covers, Waiter = Clean(request.Waiter, 40), CustomerId = request.CustomerId,
            Status = TableOrderStatus.Open, OpenedAt = clock.GetUtcNow(),
        };
        db.TableOrders.Add(order);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await DtoAsync(db, order, ct));
    }

    private static Task<bool> TableBusyAsync(AppDbContext db, string table, Guid? except, CancellationToken ct)
    {
        var key = table.ToLower();
        return db.TableOrders.AnyAsync(o => o.Status == TableOrderStatus.Open && o.Kind == TableOrderKind.DineIn && o.Table.ToLower() == key && o.Id != except, ct);
    }

    /// <summary>
    /// Sends dishes to the kitchen: one KOT, numbered through the shop. A menu item takes its menu price unless the
    /// owner gives another; a helper can't change the price (the bill would refuse it later anyway).
    /// </summary>
    private static async Task<IResult> KotAsync(Guid id, KotRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var order = await Full(db).AsSplitQuery().SingleOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        if (order.Kots.FirstOrDefault(k => k.Id == request.Id) is not null)
        {
            return TypedResults.Ok(await DtoAsync(db, order, ct));
        }

        if (order.Status != TableOrderStatus.Open)
        {
            return Invalid("Status", "This order is closed.");
        }

        if (request.Id == Guid.Empty || request.Lines is not { Count: > 0 and <= 60 })
        {
            return Invalid("Lines", "Add between 1 and 60 dishes.");
        }

        var ids = request.Lines.Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var products = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        var owner = IsOwner(user);
        var kot = new Kot { Id = request.Id, Number = await db.NextNumberAsync<Kot>(ct), TableOrderId = order.Id, SentAt = clock.GetUtcNow(), SentByUserId = user.UserId()!.Value };
        foreach (var (l, i) in request.Lines.Select((l, i) => (l, i)))
        {
            var product = l.ProductId is { } pid ? products.GetValueOrDefault(pid) : null;
            if (l.ProductId is not null && product is null) return Invalid($"Lines[{i}]", "That item is not on the menu.");
            var name = product?.Name ?? Clean(l.Name, 80);
            if (name is null) return Invalid($"Lines[{i}]", "Name the dish.");
            if (l.Quantity is <= 0 or > 999) return Invalid($"Lines[{i}]", "How many?");
            var price = product is not null && (!owner || l.UnitPrice is null) ? product.SellingPrice : l.UnitPrice ?? 0m;
            if (price is < 0 or > 1_000_000) return Invalid($"Lines[{i}]", "Check the price.");
            if (product is null && !owner && price == 0) return Invalid($"Lines[{i}]", "Give the price of an item not on the menu.");
            kot.Lines.Add(new KotLine { Name = name, ProductId = product?.Id, Quantity = l.Quantity, UnitPrice = price, Note = Clean(l.Note, 80) });
        }

        db.Kots.Add(kot);
        await db.SaveChangesAsync(ct);
        order = await Full(db).AsNoTracking().AsSplitQuery().SingleAsync(o => o.Id == id, ct);
        return TypedResults.Ok(await DtoAsync(db, order, ct));
    }

    private static async Task<IResult> ReprintAsync(Guid id, Guid kotId, AppDbContext db, CancellationToken ct)
    {
        var kot = await db.Kots.SingleOrDefaultAsync(k => k.Id == kotId && k.TableOrderId == id, ct);
        if (kot is null)
        {
            return TypedResults.NotFound();
        }

        kot.Reprints++;
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, db, ct);
    }

    /// <summary>Strikes a dish (or part of it) off after the KOT: the reason is required and kept for the day's leakage list.</summary>
    private static async Task<IResult> VoidAsync(Guid id, Guid lineId, VoidLineRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var order = await Full(db).AsSplitQuery().SingleOrDefaultAsync(o => o.Id == id, ct);
        var line = order?.Kots.SelectMany(k => k.Lines).SingleOrDefault(l => l.Id == lineId);
        if (order is null || line is null)
        {
            return TypedResults.NotFound();
        }

        if (order.Status != TableOrderStatus.Open)
        {
            return Invalid("Status", "This order is closed.");
        }

        var reason = Clean(request.Reason, 100);
        if (reason is not { Length: >= 3 })
        {
            return Invalid("Reason", "Say why the dish is struck off (guest changed mind, wrong order, spilt…).");
        }

        var quantity = request.Quantity ?? Live(line);
        if (quantity <= 0 || quantity > Live(line))
        {
            return Invalid("Quantity", $"Up to {Live(line):0.##} can be struck off.");
        }

        line.VoidQuantity += quantity;
        line.VoidReason = line.VoidReason is null ? reason : $"{line.VoidReason}; {reason}"[..Math.Min(200, line.VoidReason.Length + reason.Length + 2)];
        line.VoidedByUserId = user.UserId();
        line.VoidedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await DtoAsync(db, order, ct));
    }

    /// <summary>The guests move to another table, or two tables are joined (the other's KOTs come over, it closes).</summary>
    private static async Task<IResult> MoveAsync(Guid id, MoveTableRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var order = await Full(db).AsSplitQuery().SingleOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        if (order.Status != TableOrderStatus.Open)
        {
            return Invalid("Status", "This order is closed.");
        }

        if (request.IntoOrderId is { } into)
        {
            var target = await db.TableOrders.SingleOrDefaultAsync(o => o.Id == into && o.Status == TableOrderStatus.Open, ct);
            if (target is null || target.Id == order.Id)
            {
                return Invalid("IntoOrderId", "Choose another open table to join.");
            }

            foreach (var kot in order.Kots)
            {
                kot.TableOrderId = target.Id;
            }

            target.Covers += order.Covers;
            order.Status = TableOrderStatus.Cancelled;
            order.CancelReason = $"Joined with {target.Table}";
            order.ClosedAt = clock.GetUtcNow();
            await db.SaveChangesAsync(ct);
            return await GetAsync(target.Id, db, ct);
        }

        var table = Clean(request.Table, 30);
        if (table is null)
        {
            return Invalid("Table", "Which table?");
        }

        if (order.Kind == TableOrderKind.DineIn && await TableBusyAsync(db, table, order.Id, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: $"{table} already has an open order: join them instead.");
        }

        order.Table = table;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await DtoAsync(db, order, ct));
    }

    /// <summary>
    /// Settles the table into one bill: every dish still on the KOTs, the same dish at the same price on one line. The
    /// bill takes over from there (GST from the menu items, stock for counted items, khata, split payments, discounts).
    /// </summary>
    private static async Task<IResult> SettleAsync(Guid id, SettleTableRequest request, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, TimeProvider clock, CancellationToken ct)
    {
        var order = await Full(db).AsSplitQuery().SingleOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        if (order.Status == TableOrderStatus.Billed)
        {
            return TypedResults.Ok(await DtoAsync(db, order, ct));
        }

        if (order.Status != TableOrderStatus.Open)
        {
            return Invalid("Status", "This order is closed.");
        }

        var lines = order.Kots.OrderBy(k => k.Number).SelectMany(k => k.Lines.OrderBy(l => l.CreatedAt).ThenBy(l => l.Id)).Where(l => Live(l) > 0)
            .GroupBy(l => (l.ProductId, Name: l.ProductId is null ? l.Name : null, l.UnitPrice))
            .Select(g => new BillLineRequest(g.Key.ProductId, g.First().Name, g.Sum(Live), null, g.Key.UnitPrice)).ToList();
        if (lines.Count == 0)
        {
            return Invalid("Lines", "Nothing to bill: send a KOT, or cancel the table.");
        }

        // Swiggy, Zomato and other apps pay the GST on food ordered through them (section 9(5)): the bill carries none,
        // keeps the item's HSN, and is marked with the app so the GST file reports it apart.
        var operatorName = EcoOperatorOf(order.Kind);
        var operatorGstin = request.OperatorGstin?.Trim().ToUpperInvariant() is { Length: > 0 } g ? g : null;
        if (operatorName is null && operatorGstin is not null) return Invalid("OperatorGstin", "Only an app order has an app GSTIN.");
        if (operatorGstin is not null && !GstExport.IsValidGstin(operatorGstin)) return Invalid("OperatorGstin", "Check the app's GSTIN: 15 characters, like 27AAFCB7707D1ZU.");
        // A service charge is the guest's choice (CCPA guidelines, Delhi HC 2025): only when asked for at settling, never
        // on an app order, named "voluntary" on the bill, and taxed like the food it is charged on.
        var charge = request.ServiceChargePercent ?? 0;
        if (charge is < 0 or > 20) return Invalid("ServiceChargePercent", "A service charge is between 0 and 20%.");
        if (charge > 0 && operatorName is not null) return Invalid("ServiceChargePercent", "No service charge on an app order.");
        var pids = lines.Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var dishes = await db.Products.AsNoTracking().Where(p => pids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => new { p.HsnCode, p.GstRate }, ct);
        List<(decimal? GstRate, string? HsnCode)>? tax = null;
        if (operatorName is not null)
        {
            tax = lines.Select(l => ((decimal?)null, (string?)((l.ProductId is { } p ? dishes.GetValueOrDefault(p)?.HsnCode : null) ?? RestaurantSac))).ToList();
        }
        else if (charge > 0)
        {
            var food = lines.Sum(l => decimal.Round(l.Quantity * l.UnitPrice, 2));
            var amount = decimal.Round(food * charge / 100, 2);
            tax = lines.Select(l => l.ProductId is { } p && dishes.GetValueOrDefault(p) is { } d ? (d.GstRate, d.HsnCode) : ((decimal?)null, (string?)null)).ToList();
            var foodRate = tax.Where(t => t.GstRate != null).Select(t => t.GstRate).DefaultIfEmpty(null).Max();
            lines.Add(new BillLineRequest(null, $"Service charge {charge:0.##}% (voluntary)", 1, null, amount));
            tax.Add((foodRate, RestaurantSac));
        }

        var customer = request.CustomerId ?? order.CustomerId;
        var result = await ledger.CreateBillAsync(
            new BillRequest(request.BillId, customer, lines, request.PaidAmount, request.Mode, null, Payments: request.Payments, Counter: order.Table),
            user.UserId()!.Value, ct, isOwner: IsOwner(user), taxSnapshot: tax);
        if (result.Value is not { } bill)
        {
            return result.ToHttp("");
        }

        if (operatorName is not null && await db.Bills.SingleOrDefaultAsync(b => b.Id == bill.Id, ct) is { } saved)
        {
            (saved.EcoOperator, saved.EcoGstin) = (operatorName, operatorGstin);
        }

        (order.Status, order.BillId, order.CustomerId, order.ClosedAt) = (TableOrderStatus.Billed, bill.Id, customer, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await DtoAsync(db, order, ct));
    }

    /// <summary>A table closed without a bill. Once dishes went to the kitchen only the owner may do it, and the reason shows at day end.</summary>
    private static async Task<IResult> CancelAsync(Guid id, CancelTableRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var order = await Full(db).AsSplitQuery().SingleOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        if (order.Status != TableOrderStatus.Open)
        {
            return Invalid("Status", "This order is closed.");
        }

        if (TotalOf(order) > 0 && !IsOwner(user))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Dishes went to the kitchen: only the owner can cancel this table.");
        }

        var reason = Clean(request.Reason, 100);
        if (TotalOf(order) > 0 && reason is not { Length: >= 3 })
        {
            return Invalid("Reason", "Say why the table is cancelled.");
        }

        (order.Status, order.CancelReason, order.ClosedAt) = (TableOrderStatus.Cancelled, reason ?? "Opened by mistake", clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await DtoAsync(db, order, ct));
    }

    /// <summary>The day's tables for the owner: sales by order type and by waiter, then every leak.</summary>
    private static async Task<TableDaySummaryDto> DayAsync(DateOnly? date, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var day = date ?? DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(IndiaTime.Offset).DateTime);
        var from = new DateTimeOffset(day.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        var to = from.AddDays(1);
        var orders = await Full(db).AsNoTracking().AsSplitQuery()
            .Where(o => (o.ClosedAt >= from && o.ClosedAt < to) || (o.OpenedAt >= from && o.OpenedAt < to) || o.Status == TableOrderStatus.Open).ToListAsync(ct);
        var billed = orders.Where(o => o.Status == TableOrderStatus.Billed && o.ClosedAt >= from && o.ClosedAt < to).ToList();
        var userIds = orders.SelectMany(o => o.Kots).SelectMany(k => k.Lines).Where(l => l.VoidedByUserId != null).Select(l => l.VoidedByUserId!.Value).Distinct().ToList();
        var people = await db.Users.AsNoTracking().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        var voids = orders.SelectMany(o => o.Kots.SelectMany(k => k.Lines.Where(l => l.VoidQuantity > 0 && l.VoidedAt >= from && l.VoidedAt < to)
                .Select(l => new VoidedLineDto(k.Number, o.Table, l.Name, l.VoidQuantity, decimal.Round(l.VoidQuantity * l.UnitPrice, 2), l.VoidReason ?? "", l.VoidedAt!.Value,
                    l.VoidedByUserId is { } u ? people.GetValueOrDefault(u) : null))))
            .OrderBy(v => v.At).ToList();
        var cancelled = orders.Where(o => o.Status == TableOrderStatus.Cancelled && o.ClosedAt >= from && o.ClosedAt < to && !(o.CancelReason ?? "").StartsWith("Joined with"))
            .Select(o => ToDto(o, null)).ToList();
        return new TableDaySummaryDto(
            day, billed.Count, billed.Sum(o => o.Covers), billed.Sum(TotalOf),
            billed.GroupBy(o => o.Kind).Select(g => new KindSalesDto(g.Key, g.Count(), g.Sum(TotalOf))).OrderByDescending(k => k.Amount).ToList(),
            billed.GroupBy(o => o.Waiter ?? "—").Select(g => new WaiterSalesDto(g.Key, g.Count(), g.Sum(o => o.Covers), g.Sum(TotalOf))).OrderByDescending(w => w.Amount).ToList(),
            voids, voids.Sum(v => v.Amount), cancelled,
            orders.Where(o => o.OpenedAt >= from && o.OpenedAt < to).SelectMany(o => o.Kots).Sum(k => k.Reprints),
            orders.Count(o => o.Status == TableOrderStatus.Open));
    }
}
