# Marg ERP: Reports, MIS, Analytics and Data Architecture
(Saved by coordinator from researcher hand-back; researcher's write was blocked.)

## Stock reports
### Takeaway
Stock & Sales Analysis is the core report (Opening / Purchase / Sale / Closing; Detail/Summary/Value, batch-wise, unit-wise, self-format layouts, PDF/Excel). Supporting: Stock Analysis (near-expiry, dump, fast/slow moving, current stock), Stock Life Statement (date, supplier filter; Ctrl+J from Sales Book), Near Expiry (From-To date + stock status), Expiry month-wise, Minimum Level Stock (re-order), Stock Ageing, Stock Issue.
### Cited Findings
- Stock & Sale Analysis path Daily Reports > Daily Working — https://care.margcompusoft.com/margerp/inventroy-report/36031/1/How-to-see-Stock-and
- Batch-wise view — https://care.margcompusoft.com/margerp/daily-working/184846/1/how-to-view-batch-wise-stock-and-sales-analysis-report-in-marg-erp-software ; unit-wise — https://care.margcompusoft.com/margerp/daily-working/58017/1/how-to-view-selected-unit-wise-stock-sale-analysis-report-in-marg-software
- Self Format: Masters > Marg Setups > Self Format — https://care.margcompusoft.com/Question.aspx/2715/1/How-to-create-Self-Format
- Stock Analysis — https://care.margcompusoft.com/margerp/stock-analysis/186267/1/how-to-view-stock-analysis-in-marg-erp-software
- Stock Life — https://care.margcompusoft.com/margerp/stock-life-statement/94483/1/How-to-view-supplier-wise
- Near expiry — https://care.margcompusoft.com/margerp/inventory-reports/30305/1/how-to-view-near-expiry-report-in-marg-software
- Minimum level — https://care.margcompusoft.com/margerp/minimum-level-stock/1847/1/how-to-view-minimum-level-stock-report-in-marg-erp-software
### Inferences
Closing = Opening + Purchase − PurchaseReturn − Sale + SaleReturn ± issue/adjust. Value = qty × chosen rate basis. Expiry report = batches with expiry in range and qty>0.
### Gaps
Exact Stock Status/Valuation columns; valuation method; dump/fast/slow thresholds.

## Sales analysis, profit, MIS
### Cited Findings
- Today's Gross Profit: Daily Reports > Inventory Report > Today's Gross Profit (Consolidated Sales Book G.P.) — https://care.margcompusoft.com/margerp/management-reports/109011/1/How-to-view-stock-issue
- Gross Profit Analysis party/company/route/area/supplier-wise — https://care.margcompusoft.com/margerp/management-reports/37557/1/How-to-see-Party-wise
- Daily Analysis (MIS): Report > Management Report — https://care.margcompusoft.com/Question.aspx/1696/1/How-to-see-Daily-Analysis
- ABC Analysis inputs index, rate basis, value basis, include sale qty/value, date range — https://care.margcompusoft.com/Question.aspx/2646/1/null
- Business on Google Map: date-wise sale, active/inactive customers, outstandings, find new customers; access via Passwords & Powers — https://care.margcompusoft.com/margerp/business-on-google-map/160138/1/Business-on-Google-Map-in
### Inferences
GP = (net sale rate − batch cost) × qty; ABC by cumulative value share (~70-80/15-20/rest).
### Gaps
Discount statement, free issued, purchase planning, Order CRM, MIS contents.

## AI features
### Cited Findings
Marg blog claims AI purchase import from scanned bills, demand forecasting, smart analytics, WhatsApp back-in-stock alerts — https://margcompusoft.com/m/how-ai-is-changing-pharmacy-billing-and-inventory-management ; Photo to Purchase Import — https://margcompusoft.com/m/?p=48639
### Gaps
No independent detail on AI Dashboard / WhatsApp daily summary.

## Data architecture
### Cited Findings (secondary: Univik data-recovery vendor)
Per-company flat files in Data folder named table.<letter><period> e.g. pro.a01. pro=item master; probat=batches (expiry, MRP); order=account master; gledger=ledger legs; mdis=bill header; dis=bill lines; acgroup, glmonth, pendings (outstanding bills), saletype, mdoc. Rows store user/editor/PC. Backups .MBK. — https://univik.com/file/extension/marg-data-file.html
- DBF error FAQ — https://care.margcompusoft.com/margerp/error-queries/1523/1/how-to-resolve-syntax-dbf-program-error-and-speed-issue-in-marg-software
- SQL Query Executor setup in Masters > Marg Setups > Advance Features — https://care.margcompusoft.com/margerp/general-queries/35617/1/messages
- ERP-to-ERP ordering maps item codes/GST/HSN — https://margcompusoft.com/erp-to-erp-order-distributor.html
- Mobile apps eOrder, eRetail, eOwner — https://margcompusoft.com/eorder_salesman_order_app.html
### Inferences
Model: Item → Batch; Party (group); Bill header → lines; double-entry ledger legs + monthly rollups + bill-wise pendings. Period-split files hurt cross-year reports.

## User complaints
Capterra 3.2/5 (54 reviews), support 2.9 — https://www.capterra.com/p/151832/Erp-Software-9/ ; G2 4.4 (6 reviews): complex, slow, weak support — https://www.g2.com/products/marg-erp/reviews
