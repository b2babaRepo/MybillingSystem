// Shapes of the API's JSON (camelCase, enums in snake_case). Keep in step with backend/src/GroceryKhata.Api.

export type ShopRole = 'owner' | 'staff' | 'accountant'
/** A platform admin's role: super (everything), approver (approve and block shops), support (notes, unlocking). */
export type AdminRole = 'super' | 'approver' | 'support' | 'billing' | 'agent_manager' | 'custom'

export type Unit = 'piece' | 'kg' | 'g' | 'litre' | 'ml' | 'packet' | 'pair' | 'dozen' | 'box' | 'jar' | 'bag' | 'tonne' | 'brass' | 'cft' | 'metre' | 'sq_ft' | 'running_ft' | 'quintal' | 'carton' | 'bottle' | 'set' | 'strip' | 'coil'
/** Card and cheque reach the bank, not the drawer. A cheque is for khata payments, and counts once cleared. */
export type PaymentMode = 'cash' | 'upi' | 'card' | 'bank' | 'cheque' | 'voucher' | 'finance'
export type LedgerEntryKind = 'credit' | 'payment' | 'reversal' | 'return' | 'opening' | 'tds'
export type KhataEntryType = 'credit' | 'payment' | 'tds'

export interface MembershipSummary {
  membershipId: string
  shopId: string
  shopName: string
  shopSlug: string
  role: ShopRole
}

export interface AuthResponse {
  accessToken: string
  accessTokenExpiresAt: string
  refreshToken: string
  refreshTokenExpiresAt: string
  /** phone and isPlatformAdmin: missing on sessions saved before they were added. */
  user: { id: string; fullName: string; preferredLanguage: string; phone?: string; isPlatformAdmin?: boolean; platformRole?: AdminRole | null }
  memberships: MembershipSummary[]
  shopId: string | null
  role: ShopRole | null
  /** Shops of this person that a platform admin blocked, and why. */
  blockedShops?: { shopName: string; reason: string }[] | null
}

export interface Customer {
  id: string
  /** Khata register totals from the list: all udhaar given, all jama received, and when the last entry was made. */
  totalCredit?: number | null
  totalPaid?: number | null
  lastEntryAt?: string | null
  name: string
  phone: string | null
  /** WhatsApp number when it isn't the mobile; messages and reminders go here. */
  whatsApp?: string | null
  email?: string | null
  balance: number
  /** The most they may owe: a bill that would cross it warns the shop. */
  creditLimit?: number | null
  /** A bill past the limit: "staff" stops helpers, "block" stops everyone, "warn" only warns. */
  creditLimitMode?: 'staff' | 'block' | 'warn'
  /** The most unpaid credit bills; one more goes the way the mode says. */
  creditLimitBills?: number | null
  /** Credit stops while udhaar this many days old is unpaid. */
  creditLimitDays?: number | null
  /** Birthday and wedding anniversary (yyyy-mm-dd); only the day and month are used. */
  birthday?: string | null
  anniversary?: string | null
  /** Days the customer has to pay what they take on credit. Null: no terms. */
  creditDays?: number | null
  /** Price group: a contractor or dealer pays the shop's percent off the list price; null is retail. */
  /** Contractor or dealer: a percent off the list. Rate B or C: the batch's own rate B or C (Marg). */
  priceGroup?: 'contractor' | 'dealer' | 'rate_b' | 'rate_c' | null
  /** This customer's own percent off the list on every bill, above their group's. */
  discountPercent?: number | null
  /** The route or beat the salesman covers. */
  route?: string | null
  /** A placeholder khata ("Name later 3") for udhaar to someone not named yet. */
  nameLater?: boolean
}

export interface Product {
  id: string
  name: string
  category: string | null
  /** The shop group it sits in (names can repeat under different parents). */
  categoryId?: string | null
  /** Filled in on the phone: the names of the groups its group sits inside, so an offer on a group covers its sub-groups. */
  above?: string[]
  unit: Unit
  /** GST % on this item (prices include it); null when not set. */
  gstRate?: number | null
  hsnCode?: string | null
  /** 0 = price not set yet. */
  sellingPrice: number
  costPrice: number | null
  stock: number
  reorderLevel: number | null
  /** Average sold a day over the last 30 days; stock over it is the days of stock left. */
  dailySales?: number | null
  /** Kept in bags of this much of its unit (50 = a 50 kg bag); bags is the sealed bags on hand. */
  bagSize?: number | null
  /** What bagSize counts when buying (carton, strip); null: a bag. */
  purchaseUnit?: Unit | null
  /** Kilograms in one unit, for load weight and freight by weight. */
  weightKg?: number | null
  /** The item's English and Hindi names from the master list or common catalogue (see lib/itemName). */
  nameEn?: string | null
  nameHi?: string | null
  bags?: number
  /** Promised on open sale orders, not yet delivered. */
  promised?: number
  /** Out of stock, or at/below the reorder level. */
  isLow: boolean
  /** The shop doesn't count this item: never out or low. */
  uncounted?: boolean
  /** The shop bills what it orders in (farm machines, Diversey): never "out", and low only at a level it set itself. */
  noShelf?: boolean
  /** "2026-11-07": the day the shop marked it sold out. */
  outOn?: string | null
  /** A service (haircut): sold without stock. */
  isService?: boolean
  durationMinutes?: number | null
  /** Medicines: the drug schedule; H, H1 and X need a prescription. Null: over the counter. */
  schedule?: DrugSchedule | null
  /** Medicines: tablets in a strip; a loose sale is that fraction of a strip. */
  unitsPerPack?: number | null
  /** Medicines: salt and strength ("Paracetamol 500 mg"), maker, rack in the shop, and price to retailer. */
  salt?: string | null
  manufacturer?: string | null
  rack?: string | null
  ptr?: number | null
  /** The most to keep: a reorder fills up to it. */
  maxStock?: number | null
  /** The least to keep on the shelf; the bill warns when a sale goes below it. */
  minStock?: number | null
  /** The most a helper may take off this item, in percent (null: the shop's limit). */
  maxDiscountPercent?: number | null
  /** The least margin over cost a helper's price must keep, in percent of the price. */
  minMarginPercent?: number | null
  /** Kept out of shop-wide and category offers and the bill offer (Marg's "no scheme"). */
  noOffers?: boolean
  /** Extra loyalty points each piece earns on a customer's bill. */
  bonusPoints?: number | null
  /** Narcotic or psychotropic (NDPS): kept on the NDPS register. */
  narcotic?: boolean
  /** Grocery: packs at two MRPs on the shelf, kept as lots; the old MRP sells first. */
  mrpLots?: boolean
  /** Sales & service: each unit has a serial number, picked on the bill. */
  tracksSerials?: boolean
  /** What prints under its name on a bill, a line each: see lib/itemDetails. */
  billDetails?: string | null
  warrantyMonths?: number | null
  /** Free services after sale, one every freeServiceEveryDays days from the sale. */
  freeServices?: number | null
  freeServiceEveryDays?: number | null
  mrp?: number | null
  /** From wholesaleMinQty on a bill, the price per unit is wholesalePrice. */
  wholesalePrice?: number | null
  wholesaleMinQty?: number | null
  /** The price of one whole sealed bag (bagSize of the unit); none: the loose rate times the bag. */
  bagPrice?: number | null
  /** Sold loose: its own weight and rupee buttons on the bill, "50,100|5,10" (grams or ml, then rupees); null: the usual ones. */
  looseButtons?: string | null
  /** A longer write-up shown on the online store. */
  description?: string | null
  /** The online store shows "Price on request" instead of the price. */
  priceOnRequest?: boolean
  /** Printed on the customer's bill instead of the name ("Innerwear"); see lib/billNames.ts. */
  billName?: string | null
  /** Clothes: the design this item is one size/colour of ("पुरुष जींस"); see lib/styles.ts. */
  styleName?: string | null
  size?: string | null
  colour?: string | null
  /** What its style calls size and colour ("Pack Weight", "Grade"); none: Size and Colour. See typeNames in lib/styles.ts. */
  sizeLabel?: string | null
  colourLabel?: string | null
  barcode?: string | null
  /** More codes that scan as this item (a new pack design, a carton). */
  extraBarcodes?: string[] | null
  imageCredit?: string | null
  photoReports?: number
  photoReportNote?: string | null
  /** Held for online orders not yet delivered. */
  reserved?: number
  /** The common-list item this is (for its picture, and so households find it). */
  catalogueItemId?: number | null
  /** What one pack holds, for an option sold by the pack (5 kg bag). */
  packSize?: number | null
  packUnit?: Unit | null
  /** Given when a household leaves the choice to the shop. */
  isDefaultOption?: boolean
  /** When the shop added its photo; none: the app draws a picture. */
  imageAt?: string | null
  /** More photos beyond the main one, oldest first. */
  extraPhotos?: string[] | null
  /** Has stock changes on this phone not yet on the server. */
  pending?: boolean
}

export type StockMovementKind = 'opening' | 'purchase' | 'sale' | 'adjustment'
export type StockReason = 'damage' | 'wastage' | 'count_correction' | 'return' | 'other' | 'lost' | 'stolen' | 'destroyed' | 'written_off' | 'gift' | 'free_sample' | 'weight_loss'

export interface StockMovement {
  id: string
  productId: string
  kind: StockMovementKind
  quantity: number
  reason: StockReason | null
  billId: string | null
  costPrice: number | null
  note: string | null
  occurredAt: string
}

export interface StatementLine {
  id: string
  kind: LedgerEntryKind
  amount: number
  paymentMode: PaymentMode | null
  billId: string | null
  reversesEntryId: string | null
  note: string | null
  occurredAt: string
  runningBalance: number
  isReversed: boolean
  /** The items behind a bill's udhaar. */
  bill?: BillSummary | null
  /** Who wrote the line; on a removal, who removed it. */
  recordedBy?: string | null
  /** The bank reference of a UPI payment: removing it needs a reason, and frees the money to be matched again. */
  upiRef?: string | null
  chequeNo?: string | null
  chequeStatus?: 'pending' | 'cleared' | 'bounced' | null
  /** The day the cheque was paid in at the bank; null while it is still in hand. */
  chequeDepositedOn?: string | null
  chequeSettledAt?: string | null
  /** The latest dispute the customer raised on this line. */
  dispute?: DisputeView | null
  /** Written more than a day after the date it carries. */
  enteredLate?: boolean
  /** When it was actually written down. */
  recordedAt?: string | null
  /** A room advance already taken off its stay's bill: removing it would put the money back on the guest. */
  onBill?: boolean
}

export interface DisputeView {
  id: string
  message: string
  raisedAt: string
  resolution: string | null
  resolvedAt: string | null
  items: DisputeItemView[]
}

export type ItemProblem = 'not_received' | 'short' | 'wrong'
export type ItemOutcome = 'handed_over' | 'refunded' | 'disagreed'

/** One bill item the customer questioned, and what the shop did. */
export interface DisputeItemView {
  id: string
  billLineId: string
  name: string
  quantity: number
  unit: Unit
  unitPrice: number
  problem: ItemProblem
  receivedQuantity: number | null
  disputedAmount: number
  outcome: ItemOutcome | null
  outcomeNote: string | null
  resolvedAt: string | null
}

export interface BillSummary {
  total: number
  paid: number
  items: { id: string; name: string; quantity: number; unit: Unit; unitPrice: number; amount: number }[]
  /** The bill's printed number, e.g. 2026-27/0001. */
  billNo?: string | null
}

export interface Statement {
  customer: Customer
  entries: StatementLine[]
  /** Owed before the month (previous dues carried forward); 0 for the whole khata. */
  openingBalance: number
  closingBalance: number
  /** "2026-10", or null for everything. */
  month: string | null
  /** The customer's latest confirmation of their balance, from their own app. */
  confirmed?: { balance: number; at: string } | null
}

export interface CashBookLine {
  occurredAt: string
  source: 'bill' | 'khata_payment' | 'reversal' | 'expense' | 'technician' | 'bill_cancelled' | 'cash_added' | 'cash_removed' | 'to_bank' | 'from_bank'
  who: string
  mode: PaymentMode
  amount: number
  billId: string | null
  /** A cheque counted the day it came in, not yet cleared at the bank. */
  chequePending?: boolean
}

export interface CashBook {
  date: string
  cash: number
  upi: number
  total: number
  salesTotal: number
  udhaarGiven: number
  lines: CashBookLine[]
  spentCash?: number
  spentUpi?: number
  netCash?: number
}

export interface BillLineView {
  /** Tablets in a strip, so a part strip reads as tablets. */
  unitsPerPack?: number | null
  /** More about the item, a line each ("Engine no.: 123"), printed under its name: see lib/itemDetails. */
  description?: string | null
  /** Medicines: the batches it came from, "B123 exp 05/27". */
  batch?: string | null
  productId: string | null
  name: string
  quantity: number
  unit: Unit
  unitPrice: number
  amount: number
  gstRate?: number | null
  hsnCode?: string | null
  taxableValue?: number | null
  cgst?: number | null
  sgst?: number | null
  igst?: number | null
  /** The item's regular price when the line was sold below it (a discount). */
  listPrice?: number | null
  /** What the customer's bill shows instead of the name ("Innerwear"). */
  printName?: string | null
  /** Whole bags sold on this line. */
  bags?: number | null
  /** What whole packs of it are called: a box of strips, a carton. */ packUnit?: Unit | null
  /** Sold by size: each piece's size ("8×4") and how many pieces. */
  size?: string | null
  pieces?: number | null
  /** Units given free under a scheme. */
  freeQuantity?: number | null
}

export type DrugSchedule = 'g' | 'h' | 'h1' | 'x'

export interface Prescription { doctorName: string; doctorAddress: string | null; doctorRegNo: string | null; patientName: string; patientAddress: string | null; prescribedOn: string | null }

export type PrintTheme = 'classic' | 'modern' | 'compact'

export type BillFormat = 'simple' | 'tally' | 'billbook' | 'modern' | 'bold' | 'elegant' | 'company'
export const billFormats: BillFormat[] = ['simple', 'company', 'billbook', 'tally', 'modern', 'bold', 'elegant']

/** Parts a shop may leave off its bills (what the law asks for is not among them). */
export type BillPart = 'logo' | 'address' | 'contact' | 'ids' | 'buyer' | 'words' | 'terms' | 'signature' | 'customerSign' | 'thanks'
export const billParts: BillPart[] = ['logo', 'address', 'contact', 'ids', 'buyer', 'words', 'terms', 'signature', 'customerSign', 'thanks']
/** Bill colours to pick from (null: each format's own). */
export const billAccents = ['#0f766e', '#1d4ed8', '#6b1423', '#7c5a1e', '#be123c', '#6d28d9', '#111827']

export interface BillPrint { logo: string | null; signature: string | null; theme: PrintTheme; terms: string | null; format?: BillFormat; upiQr?: boolean; stamp?: boolean; upiId?: string | null; pan?: string | null; bisNo?: string | null; fssaiNo?: string | null; billLanguage?: 'en' | 'hi' | 'gu' | null; hide?: BillPart[]; accent?: string | null; phone?: string | null; email?: string | null; bankName?: string | null; bankAccount?: string | null; bankIfsc?: string | null; /** The shop's whole address and GSTIN, as saved in Settings. */ address?: string | null; gstin?: string | null }

export interface BillView {
  bill: {
    id: string
    customerId: string | null
    total: number
    /** Added to make the total a whole rupee (the shop's "round bills" setting). */
    roundOff?: number
    paidAmount: number
    onKhata: number
    paymentMode: PaymentMode | null
    payments?: { mode: PaymentMode; amount: number; reference?: string | null }[] | null
    occurredAt: string
    lines: BillLineView[]
    customerBalance: number | null
    site?: string | null
    vehicleNumber?: string | null
    painterId?: string | null
    /** "2026-27/0457": the bill's serial number in its financial year. */
    billNo?: string | null
    gstin?: string | null
    cancelledAt?: string | null
    cancelReason?: string | null
    buyerGstin?: string | null
    billOfSupply?: boolean
    placeOfSupply?: string | null
    shopAddress?: string | null
    buyerAddress?: string | null
    prescription?: Prescription | null
    /** An exchange: what the returned goods (credit note exchangeNoteNo) paid of this bill. */
    exchangeCredit?: number
    exchangeNoteNo?: string | null
    /** The counter (device) it was made on. */
    counter?: string | null
    /** How the shop prints its bills: logo and signature (data URLs), style and terms. */
    print?: BillPrint | null
    /** Old gold/silver taken in on a jewellery bill, booked inside the oldMetalMode payment. */
    oldMetalValue?: number
    oldMetalMode?: PaymentMode | null
    /** A medical shop's drug licence numbers and pharmacist, printed under the GSTIN. */
    drugLicence?: string | null
    /** Swiggy, Zomato or another app that pays this bill's GST under section 9(5), and its GSTIN. */
    ecoOperator?: string | null
    ecoGstin?: string | null
    /** Cheques given for this bill, and where each stands at the bank. */
    cheques?: { chequeNo: string | null; bank: string | null; amount: number; status: 'pending' | 'cleared' | 'bounced'; depositedOn: string | null; settledAt: string | null }[] | null
    /** The khata part is due on this day ("2026-12-01"). */
    dueOn?: string | null
    /** The shop's own extra fields as filled on this bill. */
    fields?: { label: string; value: string }[] | null
    /** Written at the counter; commentPrivate: only the shop sees it. */
    comment?: string | null
    commentPrivate?: boolean
  }
  customer: Customer | null
}

export interface ProblemDetails {
  /** What kind of problem: "bill-passcode" when an action needs the shop's bill passcode. */
  type?: string
  /** A stable name for the problem ("email-taken"): the app shows its own translated sentence for it. */
  code?: string
  title?: string
  detail?: string
  errors?: Record<string, string[]>
}

export interface Today {
  date: string
  sales: number
  bills: number
  cash: number
  upi: number
  udhaar: number
  outstanding: number
  customersOwing: number
  topDues: Customer[]
  /** Khata money received today. */
  collected?: number
  /** Bank transfers (NEFT, RTGS, IMPS) taken on bills. */
  bank?: number
  card?: number
  /** Cheques received today, cleared or not. */
  cheque?: number
  /** Cheques still waiting on the bank, shop-wide. */
  chequesPending?: number
  chequesPendingCount?: number
  /** Of those: still in the shop, and paid in at the bank. */
  chequesInHand?: number
  chequesInHandAmount?: number
  chequesAtBank?: number
  /** Udhaar to people not named yet. */
  nameLaterDue?: number
  nameLaterCount?: number
  /** Old gold taken as payment on today's bills: part of the sale, neither cash nor UPI. */
  oldGold?: number
}
