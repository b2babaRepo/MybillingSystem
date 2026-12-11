# Hide delivery, fix profit, add meter, widen header

The owner is right on all four points, with one limit on the first. **Delivery fields should stay closed by default**, but the app must still ask for the state in a few cases, because the tax can go wrong without it. **Salary, electricity and other running costs already reduce net profit**, but the monthly report shows them as one number, some totals disagree, and these costs play no part in GST or the Tally files. **Meter readings are worth adding** as a small optional log that only works out units, never rupees. **The header gap is a real layout fault** with a small fix that does not touch the phone layout. Build the header first because it is quick and safe. Then close delivery and fix its data leak together, then correct the profit numbers, then add the new monthly statement, and only then add meter readings. All code facts come from reading the code on 7 November 2026, plus browser measurements for the header. No shop owner or CA has reviewed these plans, and tax points here are research, not a CA's opinion.

## Delivery: closed by default, but the app must still step in

**What the app does today.** Three separate things appear. "Delivered to" shows for every shop with a saved GSTIN that is not composition, whatever its trade or plan (`BillScreen.tsx:109`, `:537-545`). Site, Vehicle no. and the challan button show for building materials, hardware, electrical and woodwork shops (`TradeBill.tsx:44-47`, `:86-104`). No setting controls any of this. A non-GST kirana already sees none of it, but a beauty, lodge or restaurant shop with a GSTIN sees "Delivered to", which makes little sense for them. Site and vehicle print only when filled (`PrintScreen.tsx:277-279`), so the clutter is mainly on the billing screen.

**Is the owner right?** Yes for normal counter sales. If the field is left empty, the server already uses the shop's own state (`LedgerService.cs:810-832`). The law supports this: for an unregistered buyer with no address on the bill, the place of supply is the shop's location ([West Bengal circular quoting section 10(1)(ca)](https://comtax.wb.gov.in/GST/GST_Trade_Circulars/WBGST_TC_3_2024_20240708.pdf)). One commentator argues counter sales are still unsettled ([TaxGuru](https://taxguru.in/?p=925648)), so a CA should sign this off. A vehicle number is also not a required invoice field ([Rule 46 text](https://gstzen.in/a/tax-invoice-cgst-rule-46.html)). It belongs to Part B of the e-way bill ([ClearTax](https://cleartax.in/s//eway-bill-gst-rules-compliance)). Other apps also keep these fields behind a setting ([Vyapar](https://vyaparapp.in/videos/how-to-add-transport-details), [Marg](https://care.margcompusoft.com/margerp/inventory/151723/1/How-to-disable-ask-transport)).

The limit is that the shop's choice alone is not enough. These cases show why:

| Sale | Correct state | With the field hidden |
|---|---|---|
| Walk-in buyer, no address on bill | Shop's state | Correct |
| Unregistered customer, saved address in another state | That other state | **Wrong: needs a prompt** |
| Unregistered buyer, ₹50,000 or more | Address is compulsory, and tax follows it | **The warning comes after saving, which is too late** |
| Registered buyer from another state, goods go there | Buyer's state | Correct, but the screen should say so |
| Registered buyer, goods go to a different state from the GSTIN | Likely where the goods end up ([section 10(1)(a)](https://knowyourgst.com/gstlaw/igst-act/10-place-of-supply-of-goods-other-than-supply-of-goods-imported-into-or-exported-from-india-184)) | **Likely wrong already today: ask a CA** |

**What to change.** Add a shop setting, "We deliver goods", and a single "+ Add delivery" row on the bill. Opening it shows state, site or delivery address, vehicle no., the e-way note and the challan button. After filling, a summary stays visible, such as "Delivery: Gujarat · Mansarovar plot 12 · IGST". The setting starts on for building materials, hardware, electrical and woodwork, but the row is still closed on every new bill. It starts off for all others, and is hidden for beauty, restaurant, lodge and banquet. Composition shops, and shops without GST on their plan, get no state picker. The printed "Place of supply" line stays as it is.

Whatever the setting says, the app should act in three cases: a customer saved in another state, an other-state GSTIN buyer, and a bill of ₹50,000 or more to an unregistered buyer with no address. Painter, tinting and the credit-limit warning stay outside the section because they are not delivery items.

**Four faults must be fixed with this work.** The most serious is that "Delivered to" carries over into the next bill after hold, resume or a challan save (`BillScreen.tsx:86-97`, `:506`). You can see it today, but **once the field is closed it becomes a silent wrong-tax bug**, so this fix must ship with or before the closing. Second, the amber "this bill charges IGST" line can be false, because a buyer's GSTIN overrides the dropdown and the screen does not know that GSTIN (`LedgerService.cs:816-817`). Third, a shop that lost Gold still sees a dropdown the server ignores (`LedgerService.cs:834-838`). Fourth, challans do not store state or vehicle (`Trades.cs:17-37`).

Two more points need care. Site also feeds the contractor's site-wise khata (`Trades.cs:265-270`), so show "last: Mansarovar" on the row for those customers, or that data will drop. The e-way note says goods "need" an e-way bill above ₹50,000, but state limits differ. One commercial table lists ₹1,00,000 for movement inside Rajasthan and several other states ([BUSY](https://busy.in/gst/state-wise-threshold-limits-for-e-way-bills)), and that table contradicts itself in places. So change the wording to "may need", show it only when delivery is open, and keep ₹50,000 until a state list is checked against notifications.

## Expenses: profit counts them, but the report hides the detail

**What the app does today.** Tea, Transport, Rent, Electricity, Salary, Packaging, Repair and Other all reduce net profit. Purchase and Home stay out, which is correct, because goods count at cost when sold and Home is money the owner took (`Reports.cs:90-91`, `:313`). The month report shows only one "running expenses" line, and the year profit and loss and both CSV files do the same. Spend by heading appears only on the Kharcha month page (`KharchaMonth.tsx:96-101`).

**Is the owner right?** The worry is fair. Today the owner needs two screens to see what was spent and what was earned. On the owner's other questions the answers are:

| Use | Do expenses count today? | Should they? |
|---|---|---|
| Net profit | Yes | Yes |
| GST figures | No | Mostly not. Salary is outside GST ([TaxGuru](https://taxguru.in/goods-and-service-tax/gst-implications-employer-employee-transactions.html)) and electricity is exempt, so a power bill gives no credit ([ClearTax](https://cleartax.in/s/gst-on-supply-of-electricity)). Tea is normally blocked ([ClearTax](https://cleartax.in/s/section-175-of-cgst-act)). Rent from a GST-registered landlord and business bills such as repairs can carry credit, for regular-scheme shops only |
| Tally files | No, and purchases are missing too (`GstExport.cs:55-59`) | Yes, later |
| Income tax | Not under 44AD, where salary and rent are not claimed one by one ([TaxGuru](https://taxguru.in/?p=719550)) | Needed for shops on regular books, and useful for the owner to compare real profit with the presumed 6 to 8% ([Taxscan](https://www.taxscan.in/top-stories/section-58-vs-section-44ad-what-changes-for-small-businesses-under-new-income-tax-act-1448084)) |

**The numbers need fixing first.** The Kharcha page's "Shop kharcha" includes supplier payments and refunds, but the report leaves them out (`Expenses.cs:136-137`, `Reports.cs:303`). Rent of ₹10,000, salary of ₹15,000 and supplier payments of ₹2,00,000 show as **₹2,25,000 on one page and ₹25,000 on the other**. Composition shops also look wrong: the report removes GST from bills that carry none (`Reports.cs:259-261`), which understates sales and profit, while cost leaves out GST they cannot claim back (`Suppliers.cs:240-241`), which overstates profit. This comes from reading the code only, so test it first.

Helpers can open `/expenses/month` and read salary and Taken Home, although the month report hides costs from them (`Expenses.cs:94-96`, `Reports.cs:227-230`). Money that is not a cost, such as GST paid, a loan repayment or a new fridge, has no heading and lands in Other, which wrongly lowers profit.

**What to change.** Give "kharcha" one meaning. Add five headings that stay out of profit: tax paid, loan repayment, equipment bought, bank deposit and staff advance. Composition tax is a real cost, so it needs its own treatment after a CA's view. Then show one statement in the month report, the year profit and loss, and their CSV files (figures are examples):

| Line | ₹ |
|---|---|
| Sales with GST | 3,15,000 |
| Less GST in sales | 15,000 |
| **Sales** | **3,00,000** |
| Cost of goods sold | 2,40,000 |
| Returns and stock lost | 3,000 |
| **Gross profit** | **57,000** |
| Salary | 15,000 |
| Rent | 10,000 |
| Electricity | 3,500 |
| Other headings, one line each | 4,500 |
| **Total running expenses** | **33,000** |
| **Net profit** | **24,000** |
| Not in profit: stock paid for, taken home, loans, tax | shown below |

The heading totals already exist inside the report code before they are thrown away (`Reports.cs:301-313`), so this is little new calculation. One detail the plan must cover: profit counts only items with a cost entered (`Reports.cs:258`), so this sum will not add up in a shop with uncosted items. **The statement needs a line for "sales with no cost written"**, with the warning placed next to net profit. Always show net profit, even with no kharcha written. Take machine wear off monthly, or label the month "before machine wear", because the year figure takes it off and the month does not (`Reports.cs:91`, `:482`).

After that, add a nudge such as "No rent or salary written for October", since a forgotten entry makes profit look better. Add one-tap repeat of last month's rent and salary, and an optional "for month" on salary, rent and electricity, keeping the paid date for the cash book. Later come the CA's yearly heading list, expenses and purchases in the Tally file, and optional GST bill fields for regular shops only. Do not build payroll, PF, ESI or TDS calculations, or bill splitting across months.

## Meter readings: yes, as a small log that never calculates rupees

**What the app does today.** There is no meter or reading field anywhere. Electricity is only a heading (`Expenses.cs:12-26`). The owner can write "14520 se 14870" in the note on the Bijli row today, but gets no last reading, no units and no history. One trap: typing "bijli 3200 reading 14520" in the notebook box creates a **false ₹14,520 expense under Other** (`Expenses.cs:333-351`). The check step shows it, but it is easy to miss, and it would lower profit.

**Is the owner right?** Yes, it helps accountability. It shows a rise in use early, such as a faulty fridge or things left on, and later it can show a bill that runs ahead of the real meter. It is a small extra and not urgent: no shop billing app was found with it, though that check used public pages only ([Vyapar](https://vyaparapp.in/guides/how-to-add-and-manage-expenses-in-vyapar-app)).

**What to change.** Under the Bijli row, add an optional section: "Last: 14,520 on 12 Oct", "Today: ____", and the result "350 units in 26 days, 13.5 a day". The last reading fills in by itself, as the cash count already does with its opening figure (`CashCounts.cs:10-41`). The expense must always save without a reading. Add a small Bijli meter card with history and "Add reading" without any payment.

Keep readings in a separate log linked to the expense, not as columns on it. A reading can be taken before the bill arrives, a bill can be paid in a later month, and one payment can cover two meters. If a reading is lower than the last one, warn but do not block, and ask whether it was a typing mistake, a new meter, or a meter that went round. Show units per day because reading gaps differ, and at least one Tamil Nadu source describes two-monthly billing for homes ([electricbill.in](https://electricbill.in/tneb-bill-calculator)). Allow a multiplying factor, set to 1 by default, because bills show units as the reading difference times that factor ([sample bill](https://www.scribd.com/document/975720395/Pps)). Add one soft line when use per day rises 20%, a level borrowed from a Tamil Nadu home-bill rule ([DT Next](https://www.dtnext.in/news/tamilnadu/tnpdcl-makes-reverification-of-meter-reading-mandatory-for-domestic-consumers-recording-over-20-increase-in-bills)). Summer will trigger it, so it must not read as an alarm.

**Do not estimate the bill.** Units times a rate will not match it. With unverified Rajasthan rates, 300 units comes to about ₹3,245, while 300 at the top rate of ₹8.50 gives ₹2,550, because of fixed charges, slabs, duty and cess ([thediscombill](https://thediscombill.com/tariffs/rajasthan/)). The rate sources also disagree with each other, and a wrong estimate would falsely blame the electricity company. Record rupee figures as printed. Own-reading-against-bill checks, a second meter screen, reminders and reading the meter from a bill photo can come later. Tenant sub-meters wait for legal advice, because no source settled whether recovering power from a tenant counts as resale.

## Header: three faults, and a small fix that leaves phones alone

**What the app does today.** At 1440px wide, the teal header starts at 240px and not at the left edge, because the whole page is pushed right to clear the side menu (`App.tsx:278-279`). The side menu starts at the top of the window with 80px of empty white above Home, which is the gap the owner sees (`App.tsx:445`). Home's teal band is only 896px wide inside a 1,200px header, and the card cuts it, because that overlap was designed for phones (`HomeScreen.tsx:56-57`). This was measured in a test render that matched the owner's description. The screenshot itself was not seen.

**Is the owner right?** Yes. A top bar across the full width with the menu below it is a standard layout ([IBM Carbon](https://carbondesignsystem.com/components/UI-shell-header/usage/)), and Zoho Books also describes a top band plus a side bar ([Zoho](https://help.zoho.com/portal/en/community/topic/introducing-a-refreshed-design-to-enhance-your-user-experience-in-zoho-books)). The evidence from other apps is thin, because no screenshots of them were reviewed. The choice rests mainly on the owner's request and on how small the change is.

**What to change.** Move the side-clearing space from the whole page to the content only, so the bar runs from left edge to right edge. Fix the bar at 64px high, start the menu below it, and remove the 80px gap. Put a small logo at the far left, then the shop name once, and keep the sync chip and account circle at the far right. Hide Home's teal band on large screens. Make the same change in the Planner screens, which copy this layout (`PlannerApp.tsx:55-56`, `:104`). All changes apply to large screens or print only, so **the phone layout stays the same**.

Hide the bar and menu when printing too. Tags, My Store QR and the H1 register print from inside this layout with nothing hiding them, though this was not test-printed.

Three related items should follow. The side menu loses 64px of height, so it will still need a thin scroll bar on a 1366x768 laptop, even with tighter rows. Pages stay capped at 896 or 1,152px, so Bill leaves 264px empty on each side at 1920px, and work screens should fill more of the width. The bill's empty left area has a separate cause: the list is cut to 12 items before grouping, so the clothes demo shows about five tiles (`BillScreen.tsx:42`, `:296`). A full-width header will not cure that, and it needs its own fix.

## Build in this order, with CA questions running alongside

Effort was not estimated in the research, so this order is by risk and value.

| Step | Build | Why here |
|---|---|---|
| 1 | Header fix, including Planner and print hiding | Small, no tax or data risk, and the owner sees it at once |
| 2 | Close delivery into "+ Add delivery", clear it on save, hold, resume, challan save and customer change, and add plan checks | The clearing must ship with the closing. Until the shop setting exists, show the row to every shop that sees these fields today |
| 3 | Show the real state on the bill screen, and prompt before saving at ₹50,000. Add the shop setting and customer state with its prompts | Removes the risk of a missed out-of-state sale. For existing shops that have used these fields, start the setting on |
| 4 | One meaning of kharcha, and limit what helpers see | Small changes that rebuild trust in the numbers |
| 5 | New out-of-profit headings, and the composition profit fix after tests and a CA's check | Changes figures shops have already seen, so tell users |
| 6 | Full monthly statement on screen, in the year report and in CSV files | Answers the owner's question on one page |
| 7 | Meter readings, first version, and stop the false-expense trap | Useful but not urgent, and needs one new data table |
| 8 | Missing-entry nudge, repeat last month, "for month" | Makes each month complete |
| 9 | Wider work screens, bill tile fix, side menu scrolling | Finishes the large-screen work |
| 10 | Challans keep state and vehicle. Add CA yearly list, expenses and purchases in Tally, optional GST bill fields | The largest work, and it needs CA decisions |

Send these questions to a CA now, so they do not hold up the later steps: should a chosen delivery state override the buyer's GSTIN state; does "save as challan, bill later" fit ordinary sales, since Rule 55 lists narrow cases ([GSTZen](https://gstzen.in/a/transportation-of-goods-without-issue-of-invoice-cgst-rule-55.html)); how should composition tax be entered; and how does the tax work for services such as beauty, lodge and banquet, which this research did not cover. The owner has three decisions: whether helpers see the month's expense page, whether helpers may enter readings, and whether meter readings stay free on all plans. The research suggests free, since they use no AI.

## Conclusion

Three of these four points are really about trust. A bill must not carry a hidden state from the last sale, a report must not show two different kharcha totals, and a meter log must not claim to know the bill. That is why the correcting work comes before the new screens. A cleaner bill and a fuller report would only make wrong figures look more believable.

Two low-cost checks would help before building. One real shop electricity bill from the owner would settle the exact meter line names. A database count of shops that have used a non-default state, site or vehicle would show how many shops step 3 affects.
