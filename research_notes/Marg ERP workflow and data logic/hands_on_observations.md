# Hands-on observations in local Marg ERP AI+ trial (6 Dec 2026)
Source: direct use of Marg ERP AI+ Silver, Ver 12-11-2026, trial licence, company OWBUSY (Pharmacy, Secondary working style).

## Company creation
Fields: name, address, phone, branch code, GSTIN, VAT, DL No, Mfg Lic, LST, Service tax, Food Lic (each with expiry), jurisdiction, Business Type (drives layouts), Working Style (Primary vs Secondary Batch/MRP/Size/Serial), Tax Structure (Product Wise), Valuation (Last Purchase default), Company (Registered), FY, data directory. App auto-generated a 4-digit company password. Company menu: Gateway, Files Maintenance, Backup FY, Restore, New FY, Delete FY, Error Checking & Rewriting.

## Default ledgers auto-created (Ledger Accounts list)
Bank Charges, Brk/Exp/Repl A/c, Cash, Cash [MargPay Pending], Central Purchase 0%/Exempted, Central Sales 0%/Exempted, CGST Purchase Tax 2.5/6/9/14%, CGST Sales Tax 2.5/6/9/14%, SGST Sales Tax 2.5/6/9%, CST Payable, Custom Department, Depreciation, Export Deemed/Local/Sales, Freight, GST Central Purchase 5/12/18/28%, GST Central Sales 5/12/18/28%, GST Local Purchase 5/12/18/28%, GST Local Sales 5/12/18/28%, GST Charges/Deposit on Advance (CESS/CGST/IGST/SGST), GST Deposit on Export, GST Expenses on Import, GST Payable (CESS/CGST/IGST/SGST), GST Reversal (CESS/CGST/IGST), Short & Excess, Stock Receive, Stock T/F, Stock-in-Hand (Closing), Tax Paid on Purchase, VAT Payable.
=> Insight: Marg posts sales/purchase to rate-wise and local/central-wise ledgers, and tax to separate CGST/SGST/IGST ledgers per rate. Stock-in-Hand is a single closing ledger.

## Account groups seen (Under Group picker, partial, bottom of list)
Sundry Creditors (Field Staff / Manufacturers / Suppliers), Sundry Debtors, Sundry Debtors (E-Commerce / Field Staff), Suspense Account, Tangible Assets, Tax - CGST / IGST / SGST, Unsecured Loans.

## Ledger (party) master — Create Ledger form
Ledger Name, Station, Account Group, Balancing method (Bill by Bill), Opening + Dr/Cr, Mail to, Address x3, Pin, Hold Payment (Yes/No + % "if GSTR1 not upload"), E-mail, Website, Contact person, Designation, Phone Off/Res, Mobile, Fax, Freeze Upto (date lock), Narco/Sch-H Item Billing (Allow All), D.L.No + Exp, GST heading (Local/Central) + GSTIN No + Dt, VAT, S.T., Food Licence, Extra heading, IT PAN, Ledger Date, Bill Import/Export (GSTN) + Pas, ERP to ERP code, Patient Mobile [F2], Dr. [F1], Ledger Category, Colour, State, Country, Ledger Type (Registered), Hide.
- On save with blank GSTIN Marg showed "Ledger Shifted to Un-Registered" automatically.
- After save, a detail menu: Ledger Detail, Other Detail, SMS/Email & Geo, Bank Detail, UPI ID, Company Discount, Special Rates (for All / Selected Company / Salt / Category), Copy Dealings, Excise Detail, Biodata, Active Online Purchase, Auto Credit Limit ("Refresh Credit Limit?"), Join for Last Deals, Notes, Attach Documents, GSTN Verification, Find Customer.
- Right panel "Customer Status": limit/primary/balance for amount, bills, days; turnover ratio; avg sale PM/PW/PD; avg collection day; last sale/payment date & days.
- Ledger Master submenu: Ledger (New/Modify/Delete), Sale, Purchase, Budget, Targets, List of Account, Ledger Export, Ledger Import, Party GST No./State, Party GEO Location.

## Item master — New Product form
Status (Continue), Type (Normal), Hide, Item, Packing, Ask Dose, Unit 1st (TAB) / Unit 2nd (STRI), Decimal, Fast Search, Colour Type, Store, Item Type (1 Normal), Company/Salt/Category/HSN flags, ERP to ERP, Local/Central taxability, SGST/CGST/IGST %, CSR, MRP, P.Rate, Cost, Rate-A/B/C, Conv.Stri, Conv.Cas, Negative (stock allowed), More Options. F4 item code, F5 item mapping. Item list bottom panel: PurRate, Cost, Margin%, W/o Deal, PurDeal, PurDisc, MRP, Rate-A, Tax, F.Rate, Deal, Scheme, P.Sch, Company, Salt, Category, Mfr, HSN, Conv, Strip, ERP2ERP, Strength. Default item "General Item" PCS.

## Transaction screens (opened empty)
Sale Entry (pharmacy): Bill No, Date, Patient F2, Doctor F1, Address, Reg No; grid Product/Pack/Batch/Strip/Tab/MRP-S/Amount; footer item, batch, expiry, stock, challan; totals value of goods, discount, GST.
Purchase Entry: Name, Entry No, Party bill No, Dt, Type; grid Product/Pack/Batch/Qty/Free/P.Rate/Disc1%/Amount; footer expiry, stock, MRP, SRate, challan.
Online Orders hub: tabs Online Orders / Online Purchase Import / MargPay Receipt / Salesman Collection; filters party, area, route, MR, source, priority, transport; Generate Bill, Excel, Delete, Download Data; lower grid order lines Item/Batch/Qty/Free/Rate/Disc/Remark.
Stock & Sales Analysis options: From/To, Detailed/Summary/Value, Report generate on (Calculate from Closing [Fast]), Store, Purchase/Debit notes, Reorder formula sale X, Avg/Mst rate batch wise, Ignore sales of rate, Transaction only, Company total, Grand total, With effect %, Separate printing, Save/Email XLS to C:\MARGERP\export\.
Re-order entry starts with company (manufacturer) multi-select with +/-/*// keys.

## Menus (full map captured) — see reports/Marg ERP feature review.md

## Limitation
Automated data entry stalled: Marg drops keystrokes under automation (~30 Enter presses advanced ~12 fields), menus toggle on click. Supplier SHARMA TRADERS saved (unregistered, other state); customer and bills not entered.

## Update: bills entered (see report addendum)
Purchase P000001 (Sharma Traders, Tata Salt B001 50+5 @22) and Sale A000001 (cash, 10 @ MRP 28) entered successfully; ledgers and GP report verified.
