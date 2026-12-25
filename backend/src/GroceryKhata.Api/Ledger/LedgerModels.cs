using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Ledger;

/// <summary><see cref="Id"/> is made by the app, so a retried or synced-again request finds the same customer.</summary>
/// <see cref="Details"/> and the rest: what else the counter wrote down about a new customer, saved with them in one go.
/// Credit terms are the owner's to give.
public sealed record CustomerRequest(Guid Id, string? Name, string? Phone, bool NameLater = false,
    CustomerCardRequest? Details = null, DateOnly? Birthday = null, DateOnly? Anniversary = null, decimal? CreditLimit = null, int? CreditDays = null);

/// <summary>Puts a paid walk-in bill on a customer's khata after the fact; older than a week needs the owner and a reason.</summary>
public sealed record AttachCustomerRequest(Guid CustomerId, string? Reason);

public sealed record CustomerDto(Guid Id, string Name, string? Phone, decimal Balance, decimal? CreditLimit = null, bool NameLater = false, int? CreditDays = null, string? PriceGroup = null, string CreditLimitMode = "staff", decimal? DiscountPercent = null, string? Route = null,
    int? CreditLimitBills = null, int? CreditLimitDays = null, DateOnly? Birthday = null, DateOnly? Anniversary = null,
    string? WhatsApp = null, string? Email = null,
    decimal? TotalCredit = null, decimal? TotalPaid = null, DateTimeOffset? LastEntryAt = null);

/// <summary>
/// The fast path: "Ramesh, ₹340, udhaar" with no items. <see cref="Amount"/> is always positive;
/// <see cref="Type"/> says which way it goes.
/// </summary>
public sealed record KhataEntryRequest(
    Guid Id,
    Guid CustomerId,
    KhataEntryType? Type,
    decimal Amount,
    PaymentMode? PaymentMode,
    string? Note,
    DateTimeOffset? OccurredAt,
    string? UpiRef = null,
    string? ChequeNo = null,
    string? ChequeBank = null,
    DateOnly? ChequeDate = null,
    // A payment for bills the customer chose: each part pays that bill first (the rest clears the oldest udhaar).
    IReadOnlyList<BillShareRequest>? Bills = null,
    // The bill this money was handed over for, made in the same sale: it pays that bill first. Refused if that bill isn't there.
    Guid? ForBillId = null);

public sealed record BillShareRequest(Guid BillId, decimal Amount);

public enum KhataEntryType
{
    /// <summary>Udhaar: the customer took goods and owes more.</summary>
    Credit,

    /// <summary>Jama: the customer paid.</summary>
    Payment,

    /// <summary>The customer kept back income tax (TDS) and paid it to the government for the shop: owner only.</summary>
    Tds,
}

public sealed record ReverseRequest(Guid Id, string? Note);

/// <summary><see cref="OfferId"/>: the planned offer the counter applied to this line, if any.</summary>
/// <summary><see cref="BatchId"/>: the batch the counter picked (medicines); it is taken first, then the batch expiring first. None: expiring first only.</summary>
public sealed record BillLineRequest(Guid? ProductId, string? Name, decimal Quantity, Unit? Unit, decimal UnitPrice, Guid? SalespersonId = null, Guid? OfferId = null, decimal? Bags = null, Guid? BatchId = null, decimal FreeQuantity = 0,
    // Sold by measure in pieces of a size (3 sheets of 8×4 = 96 sq ft): Quantity must be the pieces times one piece.
    Catalogue.LineSize? Size = null,
    // Whole packs (Bags) at the pack's own price: the line comes to exactly this times the packs (Money.PackAmount).
    decimal? PackPrice = null,
    // More about the item (model, engine no., colour), printed under its name. Cut to BillTexts.Max, never refused.
    string? Description = null);

public sealed record BillRequest(
    Guid Id,
    Guid? CustomerId,
    IReadOnlyList<BillLineRequest>? Lines,
    decimal PaidAmount,
    PaymentMode? PaymentMode,
    DateTimeOffset? OccurredAt,
    string? Site = null,
    string? VehicleNumber = null,
    Guid? PainterId = null,
    PrescriptionRequest? Prescription = null,
    IReadOnlyList<Catalogue.BillSerialRequest>? Serials = null,
    Guid? ExchangeNoteId = null,
    string? PlaceOfSupply = null,
    int? EntrySeconds = null,
    // Wholesale "rate + GST": each line's price is before GST and the GST is added on top (retail prices include it).
    bool TaxExclusive = false,
    // The shop chose a bill without GST (goods with no GST, or a sale the shop doesn't bill under its GSTIN): no tax
    // invoice, no GST worked out, and it stays out of the GST return.
    bool WithoutGst = false,
    // Paid more than one way: each part's mode and amount. They add up to PaidAmount; none: one way, by PaymentMode.
    IReadOnlyList<BillPaymentRequest>? Payments = null,
    // The counter (device) it was made on, as named on that device.
    string? Counter = null,
    // The cashier's open shift on that counter: the bill's cash goes in that drawer's count.
    Guid? ShiftId = null,
    // The whole-bill promotion taken (its money off is spread into the line prices, as a bill discount is).
    Guid? BillOfferId = null,
    // The registered till it was made on (Shops.Terminal); its name becomes the bill's counter.
    Guid? TerminalId = null,
    // Loyalty points spent on this bill (their money off is spread into the line prices), with the code the customer got by SMS.
    int? LoyaltyPoints = null,
    string? LoyaltyCode = null,
    // Handed out from this godown rather than the shop shelf: the goods move out of the godown with the bill.
    Guid? GodownId = null,
    // The shop's own extra bill fields as filled in (PO no., doctor…).
    IReadOnlyList<BillFieldValue>? Fields = null,
    // When the khata part is to be paid (harvest-time credit): not before the bill, at most 400 days ahead.
    DateOnly? DueOn = null,
    // Why the price was cut (old stock, a regular customer…): kept on the bill when it carries a discount.
    string? DiscountReason = null,
    // The owner's reason for billing on credit past the customer's limit (rupees, bills or days): kept in the audit log.
    string? CreditReason = null,
    // Freight, packing, loading and the like added to the bill: each becomes a line (no item, no stock) taxed as the goods.
    IReadOnlyList<BillChargeRequest>? Charges = null,
    // Round to the rupee: what the app added (−0.50 to +0.50) so the total is whole. Checked, never trusted blindly.
    decimal? RoundOff = null,
    // A comment on the bill, and whether only the shop sees it. Cut to BillTexts.Max, never refused.
    string? Comment = null,
    bool CommentPrivate = false);

/// <summary>A charge on a sale bill: its kind names it ("Freight"), or <see cref="Name"/> for "other". GST-inclusive, or before GST on a "rate + GST" bill.</summary>
public sealed record BillChargeRequest(BillChargeKind Kind, decimal Amount, string? Name = null);

public enum BillChargeKind
{
    Freight,
    Packing,
    Loading,
    Other,
}

/// <summary>For Schedule H, H1 and X medicines: who prescribed them and for whom, as the drug rules ask.</summary>
public sealed record PrescriptionRequest(string? DoctorName, string? DoctorAddress, string? DoctorRegNo, string? PatientName, string? PatientAddress, DateOnly? PrescribedOn);

public sealed record LedgerEntryDto(
    Guid Id,
    Guid CustomerId,
    LedgerEntryKind Kind,
    decimal Amount,
    PaymentMode? PaymentMode,
    Guid? BillId,
    Guid? ReversesEntryId,
    string? Note,
    DateTimeOffset OccurredAt)
{
    public static LedgerEntryDto From(LedgerEntry e) =>
        new(e.Id, e.CustomerId, e.Kind, e.Amount, e.PaymentMode, e.BillId, e.ReversesEntryId, e.Note, e.OccurredAt);
}

/// <summary>The entry and the customer's balance after it.</summary>
public sealed record KhataEntryResponse(LedgerEntryDto Entry, decimal CustomerBalance);

public sealed record BillLineDto(Guid? ProductId, string Name, decimal Quantity, Unit Unit, decimal UnitPrice, decimal Amount, decimal? GstRate = null, string? HsnCode = null,
    decimal? TaxableValue = null, decimal? Cgst = null, decimal? Sgst = null, decimal? Igst = null, string? Batch = null, decimal? ListPrice = null, string? PrintName = null, decimal? Bags = null, decimal FreeQuantity = 0,
    string? Size = null, decimal? Pieces = null, int? UnitsPerPack = null, string? Description = null,
    // What a whole pack is called on the bill (a box of strips); none: the usual word for its unit.
    Unit? PackUnit = null);

public sealed record BillDto(
    Guid Id,
    Guid? CustomerId,
    decimal Total,
    decimal PaidAmount,
    decimal OnKhata,
    PaymentMode? PaymentMode,
    DateTimeOffset OccurredAt,
    IReadOnlyList<BillLineDto> Lines,
    decimal? CustomerBalance,
    string? Site = null,
    string? VehicleNumber = null,
    Guid? PainterId = null,
    string? BillNo = null,
    string? Gstin = null,
    DateTimeOffset? CancelledAt = null,
    string? CancelReason = null,
    string? BuyerGstin = null,
    bool BillOfSupply = false,
    PrescriptionRequest? Prescription = null,
    decimal ExchangeCredit = 0,
    string? ExchangeNoteNo = null,
    string? PlaceOfSupply = null,
    string? ShopAddress = null,
    string? BuyerAddress = null,
    IReadOnlyList<BillPaymentPart>? Payments = null,
    string? Counter = null,
    Shops.BillPrintDto? Print = null,
    // The khata part of the bill is due on this day (the customer's credit days after the bill). Null: no terms.
    DateOnly? DueOn = null,
    // The shop's own extra fields as filled on this bill.
    IReadOnlyList<BillFieldValue>? Fields = null,
    string? DiscountReason = null,
    // Old gold/silver taken in on a jewellery bill: booked inside OldMetalMode's payment, shown on the bill as its own part.
    decimal OldMetalValue = 0,
    PaymentMode? OldMetalMode = null,
    // A medical shop's drug licence numbers and pharmacist, printed under the GSTIN (Drugs Rules: on every retail memo).
    string? DrugLicence = null,
    decimal RoundOff = 0,
    // Swiggy, Zomato or another app that pays this bill's GST under section 9(5), and its GSTIN.
    string? EcoOperator = null,
    string? EcoGstin = null,
    // Cheques handed over for this bill, newest last, with where each one stands at the bank.
    IReadOnlyList<BillChequeDto>? Cheques = null,
    string? Comment = null,
    bool CommentPrivate = false);

/// <summary>A cheque given for a bill: <see cref="Amount"/> is the part of it that pays this bill.</summary>
public sealed record BillChequeDto(string? ChequeNo, string? Bank, decimal Amount, ChequeStatus Status, DateOnly? DepositedOn, DateTimeOffset? SettledAt);

public sealed record CancelBillRequest(string? Reason);

public sealed record StatementLine(
    Guid Id,
    LedgerEntryKind Kind,
    decimal Amount,
    PaymentMode? PaymentMode,
    Guid? BillId,
    Guid? ReversesEntryId,
    string? Note,
    DateTimeOffset OccurredAt,
    decimal RunningBalance,
    bool IsReversed,
    BillSummary? Bill = null,
    string? RecordedBy = null,
    string? UpiRef = null,
    DisputeView? Dispute = null,
    bool EnteredLate = false,
    DateTimeOffset? RecordedAt = null,
    string? ChequeNo = null,
    ChequeStatus? ChequeStatus = null,
    bool OnBill = false,
    DateOnly? ChequeDepositedOn = null,
    DateTimeOffset? ChequeSettledAt = null);

/// <summary>The latest dispute on an entry, as both sides see it.</summary>
public sealed record DisputeView(
    Guid Id, string Message, DateTimeOffset RaisedAt, string? Resolution, DateTimeOffset? ResolvedAt, IReadOnlyList<DisputeItemView> Items);

/// <summary>One bill item the customer questioned, and what the shop did about it.</summary>
public sealed record DisputeItemView(
    Guid Id,
    Guid BillLineId,
    string Name,
    decimal Quantity,
    Catalogue.Unit Unit,
    decimal UnitPrice,
    ItemProblem Problem,
    decimal? ReceivedQuantity,
    decimal DisputedAmount,
    ItemOutcome? Outcome,
    string? OutcomeNote,
    DateTimeOffset? ResolvedAt);

/// <summary>What was bought on a bill, so the khata shows the items behind each udhaar, not just an amount.</summary>
public sealed record BillSummary(decimal Total, decimal Paid, IReadOnlyList<BillItem> Items, string? Site = null, string? BillNo = null);

public sealed record BillItem(Guid Id, string Name, decimal Quantity, Catalogue.Unit Unit, decimal UnitPrice, decimal Amount);

/// <summary>
/// <see cref="OpeningBalance"/>: owed before the period (previous dues carried forward); 0 for the whole khata.
/// <see cref="ClosingBalance"/>: owed at its end. <see cref="Month"/>: "2026-10", or null for everything.
/// </summary>
public sealed record StatementDto(CustomerDto Customer, IReadOnlyList<StatementLine> Entries, decimal OpeningBalance, decimal ClosingBalance, string? Month, BalanceConfirmedDto? Confirmed = null);

/// <summary>A bill as printed or shared: its lines, and the customer it was for.</summary>
public sealed record BillView(BillDto Bill, CustomerDto? Customer);

public sealed record BalanceMismatch(Guid CustomerId, string Name, decimal StoredBalance, decimal SumOfEntries);

/// <summary>
/// The outcome of a write. <see cref="Replayed"/> means the ID was already saved, so nothing new was
/// written: the normal result of an offline queue sending the same request twice.
/// </summary>
/// <summary>An item whose stock, stock ledger and batches disagree.</summary>
public sealed record StockMismatch(Guid ProductId, string Name, decimal Stock, decimal Ledger, decimal? Batches);

public sealed record LedgerResult<T>(T? Value, bool Replayed, Dictionary<string, string[]>? Errors, bool NotFound, string? Conflict)
    where T : class
{
    public static LedgerResult<T> Created(T value) => new(value, false, null, false, null);

    public static LedgerResult<T> Replay(T value) => new(value, true, null, false, null);

    public static LedgerResult<T> Invalid(string field, string message) => new(null, false, new() { [field] = [message] }, false, null);

    public static LedgerResult<T> Invalid(Dictionary<string, string[]> errors) => new(null, false, errors, false, null);

    public static LedgerResult<T> Missing() => new(null, false, null, true, null);

    public static LedgerResult<T> Conflicted(string message) => new(null, false, null, false, message);

    public IResult ToHttp(string location) => this switch
    {
        { Value: { } value, Replayed: true } => TypedResults.Ok(value),
        { Value: { } value } => TypedResults.Created(location, value),
        { Errors: { } errors } => TypedResults.ValidationProblem(errors),
        { NotFound: true } => TypedResults.NotFound(),
        _ => TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: Conflict),
    };
}
