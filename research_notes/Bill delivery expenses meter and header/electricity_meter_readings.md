# Electricity meter readings on the expense page

Status of evidence: code facts were read directly from the repo on 2026-11-07 (branch feature/phase1-walking-skeleton). Rupee rates below come mostly from aggregator sites, because the official Rajasthan tariff PDF is a scan that could not be read here. Treat all rates as illustrations of bill structure, not as current figures.

## What exists today in the code

### Takeaway
There is no meter or reading field anywhere in the app. "Bijli" is only a heading on a kharcha line, so a reading can only be kept today as words in the 120-letter note.

### Cited Findings
- An expense stores ShopId, OccurredAt, Amount, Category, Note, Mode, CreatedByUserId, StruckAt, StruckByUserId and TripId. Nothing else. — `backend/src/GroceryKhata.Api/Ledger/Expenses.cs:32-55`
- Electricity is one value of the ExpenseCategory enum. — `Expenses.cs:12-26` (line 17)
- The words bijli, light, electricity and बिजली select that heading when the category is not sent. — `Expenses.cs:262`, `Expenses.cs:212`
- The heading has no behaviour of its own on the expense page. It gets an icon and a quick chip like the others. — `frontend/src/screens/ExpensesScreen.tsx:100,102`. Labels are `frontend/src/i18n/en.ts:256` and `hi.ts:258`.
- Tapping the chip adds a row with heading, amount, note, Cash/UPI. The note starts as the heading's name. — `ExpensesScreen.tsx:180-181,293-315`
- The only code that treats Electricity differently is the job overhead share (rent, electricity, repair). — `backend/src/GroceryKhata.Api/Ledger/Jobs.cs:215`. Profit reports count it with all running expenses. — `Ledger/Reports.cs:313`
- Amount must be above zero and note is at most 120 letters. — `Expenses.cs:180-189`
- Expenses cannot be edited. The routes are page, month, add, read and strike only. — `Expenses.cs:95-99`. A mistake is struck through, within 15 minutes for staff and later only by the owner. — `Expenses.cs:29-30,90,234`
- Saving is offline-first: the phone makes the ID, queues the line, and a repeat send returns the same line. — `frontend/src/lib/data.ts:267-283`, `Expenses.cs:201-204`
- The bill photo reader already handles electricity bills but returns only amount, category, note and mode. Its example note is "Bijli bill Oct". — `Ledger/BillPhotos.cs:23-37,39-61`
- The photo reader takes the "grand total actually paid or payable", needs AI consent, is a paid feature, and the shop checks every line. — `BillPhotos.cs:29,112,120`, `Billing/Subscriptions.cs:73`
- The bill photo is not stored. — `BillPhotos.cs:17-19,116`. The earlier research suggested "the image is kept as a receipt", so the code and that note differ. — `research_notes/Other shop types and expense notebook/expense_notebook.md:73`
- The same research suggested electricity as a monthly reminder. — `expense_notebook.md:74`. It said nothing about meter readings.
- Word search across backend and frontend for meter, kWh, odometer, electricity and bijli found no reading feature. The only "meter" hits are the AI token metric (`Common/AiBudget.cs:22-23`), a length unit (`frontend/src/lib/catalogue.ts:57`) and product names.
- Stays have no meter. A stay extra is a typed name and amount ("food, extra bed, laundry") that joins the checkout bill. — `Ledger/Stays.cs:54,116,420,515`. Workshop, Bookings and TableBookings also had no hits.

Two traps in the current text reader:
- Typing "bijli 3200 reading 14520" in the notebook box gives two lines. The word after the amount flushes line one, then 14520 becomes a second expense of ₹14,520 under Other. — `Expenses.cs:333-351`. The check step would show it, but it is an easy miss.
- With no signal the phone takes only the first number in a comma part and strips all digits from the note, so the reading vanishes. — `ExpensesScreen.tsx:79-86`
- "diesel" maps to Transport, so generator diesel lands in the wrong heading. — `Expenses.cs:260`

Reusable patterns:
- CashCount already does "carry the last figure forward": the opening comes from the previous count, and a flag tells the screen to ask when no earlier count exists. — `Ledger/CashCounts.cs:10-41`
- Photos are stored in other features with small caps: prescriptions 450 KB (`Ledger/Prescriptions.cs:68`), shop photos 150 KB as bytes (`Shops/Markets.cs:44,70`).
- The strike pattern (StruckAt, StruckByUserId) fits readings as well.

### Inferences
- Zero-code workaround today: tap the Bijli chip and write "14520 se 14870" in the note. It keeps the fact but gives no last-reading fill, no units and no history.
- The month screen groups by heading generically, so a new reading log will not disturb it.

### Gaps
- Whether monthly reminders for electricity were built. `Ledger/Reminders.cs` was not read for this.

## What an Indian commercial electricity bill contains

### Takeaway
A non-domestic bill shows previous and present reading, a multiplying factor, units, and then six or more separate charges. The exact lines differ by state, and rates and cycles change, so the app should not try to model them.

### Cited Findings
Readings:
- JVVNL sample bills show Present KWH Reading, Previous KWH Reading, Difference, Multiplying Factor, and the dates of both readings. Readings can carry decimals, such as 30545.13. MF values of 40 and 80 appear. — user-posted samples via search: [Scribd 840707366](https://www.scribd.com/document/840707366/8), [Scribd 975720395](https://www.scribd.com/document/975720395/Pps). The first is a very large bill (₹44.9 lakh, consumer "The Collector"), not a small shop. Its summary also lists meter readings and a twelve-month consumption history.
- Units = (present − previous) × multiplying factor. — [NB Power explainer on multipliers](https://nbpower.com/en/products-services/business/demand-and-energy/how-to-understand-the-multiplier) (Canadian, used only for the arithmetic)

Rajasthan (Non-Domestic, NDS/LT-2):
- An aggregator citing "Tariff for Supply of Electricity-2025" (RERC Petitions 2303-2305/2025, in force 1 Oct 2025) lists: energy ₹7.00 for the first 100 units and ₹8.50 above; up to 5 kW a flat ₹350-700 a month banded on consumption; above 5 kW ₹160/kW; duty ₹0.40/unit; water conservation cess ₹0.10/unit; urban cess ₹0.15/unit (urban only); regulatory surcharge ₹1.00/unit, described as a ceiling that already includes the fuel surcharge. — [thediscombill Rajasthan](https://thediscombill.com/tariffs/rajasthan/)
- A second guide agrees on ₹7.00/₹8.50 and ₹160/kW, and adds ₹200/kW above 500 units a month. It says billing is monthly for all categories and that its ₹0.22 fuel figure lacks a source note. — [desimetrics JVVNL guide](https://desimetrics.com/blog/jvvnl-complete-guide-electricity-bill)
- Press report for 2026-27: rates largely unchanged, regulatory surcharge ₹0.70/unit up to 100 units and ₹1 for others. — [Pink City Post](https://www.pinkcitypost.com/rajasthan-electricity-rates-unchanged-for-2026-27-ev-charging-fixed-charge-abolished/)
- Sources conflict. Duty appears as ₹0.40/unit (above), 0.6% ([billcalc](https://billcalc.in/electricity/jvvnl-bill-calculator)) and 4% for domestic ([Desi Utility](https://desiutility.com/electricity/tariffs/jvvnl)). Fixed charge above 5 kW appears as ₹160/kW, ₹200/kVA ([electricbill.in](https://electricbill.in/en/tariffs/rajasthan)) and ₹350/kW (billcalc). Fuel adjustment appears as included, ₹0.22, ₹0.40 and ₹1.00.
- The official [JdVVNL Tariff 2025 PDF](https://cescrajasthan.co.in/bkesl/pages/event/uploads/JdVVNL%20Tariff%20Order%20-2025.pdf) exists, and a search extract says NDS fixed charges depend on the previous year's average monthly consumption. The file is scanned and its figures could not be read.

Maharashtra (LT-II commercial):
- Bill parts are energy, wheeling, fixed or demand charge, FAC, electricity duty and ToD charge or rebate. Search summaries gave LT-II(A) 0-20 kW as ₹8.51/kWh energy, ₹1.60/kWh wheeling and ₹540 a month fixed, but the [NoBroker page](https://www.nobroker.in/packers-and-movers/guides/commercial-electricity-rate-per-unit-in-pune/) has since gone (HTTP 410). Another calculator gives ₹12.88-15.74 and ₹442/kW. — [electricbilltool](https://electricbilltool-com.pages.dev/msedcl-unit-rate-calculator). Duty appears as both 16% and 21%. These do not agree.

Billing cycle:
- Tamil Nadu bills two-monthly per a third-party calculator (stated for domestic). — [electricbill.in TNEB](https://electricbill.in/tneb-bill-calculator)
- TNPDCL's staff shortage pushed readings past the billing cycle. — [DT Next](https://www.dtnext.in/news/tamilnadu/as-delayed-meter-readings-push-up-electricity-bills-tnpdcl-to-outsource-work)

### Inferences
- A shop in Jaipur and a shop in Chennai get different gaps between readings, so the app must work on any gap and show units per day, not per month.
- MF of 40 or 80 belongs to large CT-metered connections. Small shops on a direct meter will mostly be MF 1. This is my reasoning, not a sourced figure, so MF should default to 1 but stay available.

### Gaps
- No official NDS figures were confirmed. The RERC order needs reading by a person, or OCR.
- No clean photo of a small Rajasthan shop's bill was found. One real bill from the owner would settle the exact line names.
- Whether commercial connections in Tamil Nadu are two-monthly was not confirmed. Kerala was not found.

## Why units times a rate does not equal the bill

### Takeaway
Slabs, a fixed charge that does not depend on units, per-unit levies, and arrears all break the sum. The app should calculate only units and simple ratios, and record every rupee figure as printed.

### Cited Findings
- Causes visible in the sources: telescopic slabs (₹7.00 then ₹8.50), fixed charge by load or band, and per-unit surcharge, duty and cess. — [thediscombill](https://thediscombill.com/tariffs/rajasthan/)
- Fuel adjustment is revised often, so it must be read from each bill. — search summary on [MSEDCL unit rates](https://electricbilltool-com.pages.dev/msedcl-unit-rate-calculator)
- A longer or shorter reading cycle changes slab limits and the fixed charge. — [thediscombill](https://thediscombill.com/tariffs/rajasthan/)
- Delayed readings push up bills in Tamil Nadu. — [DT Next](https://www.dtnext.in/news/tamilnadu/as-delayed-meter-readings-push-up-electricity-bills-tnpdcl-to-outsource-work)

Worked illustration, using the unverified aggregator rates above with a ₹350 fixed charge, urban shop up to 5 kW:

| Units | Energy | Fixed | Reg. surcharge | Duty | Water cess | Urban cess | Total | ₹ per unit |
|---|---|---|---|---|---|---|---|---|
| 150 | 1,125 | 350 | 150 | 60 | 15 | 22.50 | 1,722.50 | 11.48 |
| 300 | 2,400 | 350 | 300 | 120 | 30 | 45 | 3,245 | 10.82 |

300 units at the top rate of ₹8.50 would give ₹2,550, about ₹700 short.

### Inferences
Calculate:
- Units = (current − last) × MF
- Days between readings, and units per day
- Change against the previous period
- All-in ₹ per unit = bill amount ÷ units, shown only as a past fact

Record only, never calculate:
- Bill amount, arrears, fixed charge, surcharges, due date

Do not build a tariff table or a "your bill should be" estimate:
- Even the rate sources here contradict each other, and a wrong estimate would accuse the discom falsely.
- Also, the expense is what was paid. A payment can include arrears or be partial, and it lands in the month it was paid, not the month used. So rupees per unit from a month's expense total would mislead.

### Gaps
- Arrears and part payment: how often small shops do this is unknown.

## What accountability readings give

### Takeaway
The main value is a rise or a wrong bill caught early from units per day, and proof when the bill reading runs ahead of the real meter. Sub-meters for tenants or rooms are real uses, but they belong to a later stage.

### Cited Findings
- TNPDCL requires re-verification when a domestic bill rises over 20%, which is a ready benchmark for a "check this" trigger. — [DT Next](https://www.dtnext.in/news/tamilnadu/tnpdcl-makes-reverification-of-meter-reading-mandatory-for-domestic-consumers-recording-over-20-increase-in-bills)
- Commentaries on the Electricity (Rights of Consumers) Rules 2020 describe limits on provisional bills, adjustment of wrong readings in later bills, and meter testing. — [LiveLaw](https://livelaw.in/news-updates/electricity-rights-of-consumers-rules-2020-167818), [Legal Service India](https://www.legalserviceindia.com/legal/article-21253-electricity-rights-of-consumers-rules-2020-a-critical-analysis-of-consumer-rights-and-distribution-licensee-obligations.html). A search snippet gave a limit of two provisional bills a year, but the rule text was not read. Do not quote that number in the app.
- Maharashtra's supply code limits defective-meter adjustment to three months per forum orders. — [Case 30 of 2018](https://www.mahadiscom.in/wp-content/uploads/2018/09/Case-No.-30-of-2018.pdf). It does not govern Rajasthan.
- Discoms are starting to accept consumer meter photos: TPCODL Mitra in Odisha ([Odisha Bytes](https://odishabytes.com/self-meter-reading-app-introduced-in-odisha/amp/)) and a planned TNPDCL upload ([DT Next](https://www.dtnext.in/news/tamilnadu/staff-starved-tnpdcl-to-allow-consumers-to-upload-readings-on-app-generate-bills)).
- Smart meters are arriving unevenly in Rajasthan: 56,769 of 3.72 lakh planned in Jalore by February 2026. — [Patrika](https://www.patrika.com/en/jalore-news/smart-meters-in-rajasthan-3-72-lakh-meters-planned-only-56769-installed-by-february-20411416)
- RentOk works out a PG tenant's bill from the last reading and a unit charge, and splits by room sharing. — [RentOk](https://wb.rentok.com/market-trends/electricity-bill-calculator-2024/)

### Inferences
| Use | Value for a small shop | When |
|---|---|---|
| Units per day and rise alert | High: shows a faulty fridge, a leak, or a helper leaving things on | V1 (plain line, no alarm) |
| Own reading against bill reading | High: if your reading on a later date is lower than the bill's present reading, the bill is ahead of the meter | V2 |
| All-in ₹ per unit | Medium: good for pricing jobs and for yearly comparison | V2 |
| Sub-meter for a tenant | Medium, only some shops | V3 |
| Lodge rooms or hall | Medium, those trades only. A stay extra can already carry a typed amount | V3 |
| Several meters | Needed for shop plus godown | Model in V1, screen in V2 |
| New meter or rollover | Must not break the history | V1 |
| Generator | Low. It runs on hours and diesel, not kWh, and needs a different unit | Later, if asked |

- A 20% rise should be a soft line such as "20% more per day than last time". Summer fans and fridges will trigger it, so a same-month-last-year comparison is better once a year of data exists.
- Prepaid smart meters have recharges, not bills, so the amount has no link to a period. The reading log still works. Solar net meters read import and export separately and are out of scope.

### Gaps
- Selling sub-metered power to a tenant: I found no Indian source on whether it counts as resale under the Electricity Act or tariff orders, or on GST on the recovery. Word it as "share of bill", charge no margin, and get advice before building it.
- No figures found on how often small shops get estimated bills.

## Design decisions

### Takeaway
Keep readings as a small separate log linked to an expense, not as columns on the expense. The reading is always optional and never blocks saving money.

### Cited Findings
- ApnaComplex's reading app notes a closing reading only, works offline and syncs later, and the office can override before billing. — [ApnaComplex blog, 2014](https://blog.apnacomplex.com/2014/05/26/utility-billing-software-enhanced-raise-metered-utility-bills-right-mobile)
- Utility Meter Tracker logs daily or monthly readings, with charts and OCR camera scan. — [AppGoblin listing](https://appgoblin.info/apps/com.trendmobile.metering)
- The app's bill reader already asks only for checked output and stores no photo. — `BillPhotos.cs:17-19`

### Inferences
Why a separate log rather than fields on Expense:
- A reading can be taken before the bill arrives, or with no payment at all.
- An October bill paid in November would put use in the wrong month.
- A struck expense must not break the chain of readings.
- Expenses cannot be edited, and one payment may cover two meters.
- Profit, cash book and month reports stay untouched.

Answers to each design question:

| Question | Decision |
|---|---|
| Required fields | Only the current reading, and only if the person opens the section. Date defaults to today, meter to the only meter. The expense can always be saved without it. |
| Last reading | Fills in by itself from the latest earlier reading of that meter, as CashCount does. Shown with its date, not typed again. |
| First entry | Ask for last reading once, labelled "from your last bill", as the start. No units until two readings exist. |
| New meter | "Meter changed" asks for the old meter's final reading (optional) and the new start. The chain restarts and units never cross it. |
| Lower than last | Warn, do not block. Ask: typing mistake, new meter, or meter went round. An offline retry must not be rejected, so the server stores it and marks it to check. |
| Rollover | Same "went round" choice, treated as a restart. Rare on modern meters. |
| Missing month | Nothing special. Units cover the gap and the screen says "in 62 days". Per-day figures stay fair. |
| Back-dated reading | Compare with the nearest earlier date, not the newest entry. |
| Wrong reading | Strike and re-enter, same rule as expenses. |
| Decimals | Allow 2 places. |
| Separate from the bill | Yes. Also a small "Meter" card so a reading can be taken on the same date each month, before the bill. |
| Meter photo | Later and optional. It is the best proof, but storing it is a new decision, since bill photos are not kept today. Cap around 150 KB. |
| AI on bill photo | Yes, later. Add optional fields to the existing reader: previous, current, units, MF, period dates, bill amount, arrears, consumer number. The person checks, nothing saves alone. |
| AI on meter photo | Later and cautious. Digital meters scroll through several displays, so a wrong number is likely. Must show the read value for checking. This is reasoning, not tested. |
| Text box | Stop a second number after "reading" or "meter" becoming a false expense (see the trap above), or steer people to the field. |

Suggested screen for V1, under the Bijli row only:
- "Meter reading (optional)"
- "Last: 14,520 on 12 Oct"
- "Today: [ ____ ]"
- Result: "350 units in 26 days, 13.5 a day"

### Gaps
- AI accuracy on Indian bills and meter displays was not tested. Try 20 real photos before promising it.
- Whether shopkeepers will read the meter monthly without a reminder is unknown. Ask a few real owners.

## How other apps handle this

### Takeaway
Meter readings are normal in PG, society and discom apps, but I found none in shop billing apps. It is a small extra here, not a table-stakes feature.

### Cited Findings
- Vyapar groups electricity with rent and other expenses as a category, with a category report. No meter feature appeared. — [Vyapar electrical billing page](https://vyaparapp.in/free/billing-software-for-retail-shop/electrical), [Vyapar expense guide](https://vyaparapp.in/guides/how-to-add-and-manage-expenses-in-vyapar-app)
- Khatabook lists expense tracking with little detail. — [Capterra](https://www.capterra.in/software/197475/khatabook)
- RentOk: readings, last reading, unit charge, room split. — [RentOk](https://wb.rentok.com/market-trends/electricity-bill-calculator-2024/)
- ApnaComplex (society): metered utilities, SMS to the resident confirming the reading, office validation. — [ApnaComplex blog](https://blog.apnacomplex.com/2014/05/26/utility-billing-software-enhanced-raise-metered-utility-bills-right-mobile)
- Aliste sells smart sub-meters with dashboards, so it is hardware-led. — [Aliste](https://www.aliste.io)
- Bharat Smart Services offers regular self-reading for utilities such as TSSPDCL and Torrent Power. — [AppGoblin](https://appgoblin.info/apps/in.coral.met)

### Inferences
- Copy from them: last reading carried forward, offline capture, a confirm step. Leave out: unit-rate billing, until the tenant stage.
- Vendor pages are marketing, and the ApnaComplex post is from 2014.

### Gaps
- Absence in Vyapar and Khatabook is from public pages only, not from using the apps. myBillBook and others were not checked.

## Recommendation: first version, later additions, data model

### Takeaway
Yes, build it, but small: one optional reading on the Bijli row with last reading filled in, plus a short history showing units and units per day. Leave tariff maths, photos and tenants for later.

### Cited Findings
- Fits the existing offline queue, strike rule and carry-forward pattern. — `frontend/src/lib/data.ts:279-283`, `Expenses.cs:222-245`, `Ledger/CashCounts.cs:10-41`

### Inferences
Version 1:
- Optional reading on the Bijli row, last reading filled in, units and per-day shown.
- A "Bijli meter" card with history and "Add reading" with no expense.
- Lower-reading question, first-entry start, new-meter restart.
- One soft line when per-day use is 20% above the last period.
- Works offline. Available to owners and helpers. Worth keeping out of the paid gate, as it uses no AI.

Version 2:
- "From the bill" reading with bill units, and own-versus-bill check
- All-in ₹ per unit
- Second meter screen
- Monthly reminder on a chosen date
- AI fields on the existing bill photo

Version 3:
- Optional stored meter photo
- Tenant or room sub-meter share, after the legal check, feeding stay extras or khata
- Same-month-last-year comparison
- Generator hours, only if owners ask

Data model in words:

Meter (one row made automatically on first use, so a second meter needs no later migration):
- Shop, name ("Dukaan"), multiplying factor (default 1), optional consumer number, closed date.

Meter reading:
- ID from the phone, so retries are safe
- Shop and meter
- Date read
- Value (2 decimals)
- Source: read by me, or from the bill
- Start flag, true for first reading, new meter or rollover, which breaks the chain
- Optional link to the expense
- Short note
- Needs-check flag
- Who wrote it, and struck-at and struck-by

Do not store units. Work them out from the nearest earlier live reading, so striking or back-dating a line corrects itself. Expense stays exactly as it is.

### Gaps
- Effort was not estimated in detail. It needs one migration, a small endpoint group, one outbox kind and a little screen work.
- Owner decisions still open: whether helpers may enter readings, and whether V1 is free on all plans.
