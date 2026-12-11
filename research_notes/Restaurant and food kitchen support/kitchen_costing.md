# Costing and Production Management for Small Indian Cooking Businesses

Source quality note: most India-specific numbers come from vendor blogs (Petpooja, DineOpen, Deonde, magicpin, busy.in). They are rough guides, not audited benchmarks. The formulas are standard hospitality textbook material (Penn State HMD 329, which is adapted from BC's *Basic Kitchen and Food Service Management*).

## 1. Recipe costing: standard recipes, yield, plate cost, food cost %, overheads

### Takeaway
The standard method works like this. Write a standard recipe for a batch with a known number of portions. Cost each ingredient at its edible-portion (EP) cost, which is the as-purchased (AP) cost divided by the yield %. Add the ingredient costs and divide by the number of portions to get the plate cost. Then set price = plate cost / target food cost %. For Indian formats the target is roughly 25-35%. Gas, packaging and commissions sit outside food cost and must be added explicitly.

### Cited Findings
- Formulas: ingredient cost = (qty used / purchase unit size) x purchase price; yield % = usable weight / AP weight x 100; EP cost = AP cost / yield % — [Galley Solutions / costing guides via search](https://www.galleysolutions.com/blog/food-costing-101); [Penn State HMD 329 Ch.7](https://psu.pb.unizin.org/hmd329/chapter/ch7/)
- Standard portion cost = ingredient cost of the standard recipe (sometimes labour too) / number of portions it produces — [Penn State HMD 329 Ch.7](https://psu.pb.unizin.org/hmd329/chapter/ch7/)
- A cooking loss test weighs the item before and after cooking to set the standard final yield, portion size and cost. Foods can shrink (meat) or gain weight (rice, dal absorb water) — [Penn State HMD 329](https://psu.pb.unizin.org/hmd329/chapter/ch7/); [Galley yield types](https://support.galleysolutions.com/what-is-the-difference-between-trim-yield-preparation-yield-cooking-method-yield-percentage-and-recipe-yield)
- Most ingredient yields fall between 45% and 95%, so costing at 100% yield understates cost (vendor claim) — [Meez](https://www.getmeez.com/blog/never-assume-100-ingredient-yield)
- Indian food cost benchmarks: most restaurants and cafes 28-35%. By format: fine dining 30-35%, casual 28-32%, QSR 25-30%, cloud kitchens 28-35% — [Petpooja](https://blog.petpooja.com/glossary/food-cost/); [DineOpen](https://www.dineopen.com/blog/how-to-calculate-food-cost-percentage.html)
- Petpooja's calculator: suggested price = cost per portion / 30% target. Butter chicken ₹120 cost / ₹350 = 34.3%. Dal makhani ₹52 / ₹175 = 29.7%. Alert bands are green below 28%, amber 32-38%, red above 38%. Food cost is computed on the pre-GST price — [Petpooja food cost calculator](https://blog.petpooja.com/templates-checklist/food-cost-calculator/)
- Worked plate example for biryani priced at ₹380: chicken with bone at ₹280/kg x 220 g = ₹61.60, rice ₹19.80, and so on. Adjust for cleaning, trimming and cooking loss, divide by portions, then divide by the ex-GST price — [Patron Accounting](https://www.patronaccounting.com/blog/food-cost-percentage-restaurants)
- Ingredient rates go stale quickly. Mandi onion prices can move 30-40% in a week during the monsoon, and spreadsheets go stale within about a month — [Patron Accounting](https://www.patronaccounting.com/blog/restaurant-food-business-accounting-india-gst-inventory); [Codingclave](https://codingclave.com/guides/restaurant-inventory-recipe-management-software-india-2026)
- Packaging per order estimates vary widely: ₹5-10 per order, or ₹15-40 per order (containers, bags, cutlery). Petpooja's examples use ₹40 for aggregator orders and ₹55 for direct orders, and put pizza boxes at ₹8-12 — [Petpooja cloud kitchen](https://blog.petpooja.com/growth-scaling/start-profitable-cloud-kitchen-india/); [DineOpen](https://www.dineopen.com/blog/cloud-kitchen-vs-restaurant-india.html)
- Aggregator commission is 18-30%. Example: on a ₹200 order, 25% commission leaves ₹150; minus ₹70 food and ₹15 packaging leaves ₹65 for rent, wages, power and profit — [DMI Finance](https://www.dmifinance.in/business-loan/cloud-kitchen-business-plan/); [Petpooja](https://blog.petpooja.com/growth-scaling/start-profitable-cloud-kitchen-india/)
- LPG: the 19 kg commercial cylinder in Bengaluru rose from ₹1,844 (1 Mar 2026) to ₹3,152 (1 May 2026), a rise of more than 70%. Commercial LPG carries 18% GST against 5% for domestic. One report says LPG was about 10% of food cost and could rise to 12-15% (unverified) — [Ascendants](https://ascendants.in/my-money/lpg-price-hike-2026-restaurant-food-costs-india/attachment/lpg-price-hike/); [askfuzz](https://askfuzz.ai/discover/news/companies/restaurants-to-raise-prices-as-lpg-costs-surge-933)
- GST on food reportedly fell to 5% (no ITC) from 22 Sep 2025 for: outdoor catering outside specified premises (previously 18%), namkeen (previously 12%), bakery wares and cakes (previously 18%), and sweets. Unbranded plain bread is 0%. Catering at hotels with a room tariff of ₹7,500 or more stays at 18% with ITC. A June 2026 busy.in page still lists non-restaurant outdoor catering at 18%, which conflicts. Verify against CBIC — [busy.in outdoor catering](https://busy.in/gst-rates/outdoor-catering-services/); [busy.in food](https://busy.in/gst-rates/food)

### Inferences
- The app needs a Recipe entity with: batch output (portions or kg), lines of stock items with gross qty, a per-line yield %, and an optional cooked-yield % at recipe level. Plate cost should be computed live from the latest purchase rate, because mandi rates move weekly. Show food cost % against a target, with green/amber/red bands.
- Gas is best allocated per batch as an overhead rate: either cylinder cost / batches per cylinder, or burner-hours x a rate. Some users will only want a flat % of food cost (around 10-15%). Packaging should be a per-order or per-plate line item, and commission a % of the selling price.
- Pricing should be ex-GST, with a GST rate per product type (mostly 5%).

### Gaps
- I found no reliable per-plate or per-kg LPG consumption norms (for example, kg of gas per 100 plates). Users will need to calibrate their own.
- I found no India-specific published yield tables (onion peel loss, chicken dressing yield and so on). USDA yield tables exist but were not fetched.

## 2. Catering orders: per-plate quote, advance, materials, hired staff, leftovers, settlement

### Takeaway
Caterers quote per plate with a minimum guaranteed guest count. They take an advance (often around 50%, with a range of 40-70%), lock the final count about 72 hours before the event, buy raw material per event, pay waiters per event or per day, and settle on actual covers after the event. This maps directly onto the app's existing job flow (quote → advance → materials → labour → bill).

### Cited Findings
- Food cost per plate vs selling price: veg wedding ₹120-250 → ₹300-800; non-veg ₹180-350 → ₹500-1,200; corporate ₹60-150 → ₹150-400; house party ₹100-200 → ₹250-600 — [DineOpen catering guide](https://www.dineopen.com/blog/how-to-start-catering-business-india)
- Suggested cost split: food 35-45%, labour 15-20%, transport and equipment 5-10%, overheads 5-8%, profit 20-35%. Wedding margins run 25-35%, corporate 20-30%, institutional 15-20%. The guide advises always factoring in minimum guest guarantees — [DineOpen](https://www.dineopen.com/blog/how-to-start-catering-business-india)
- Labour: head cook (maharaj) ₹20,000-50,000/month, assistant ₹12,000-18,000, helpers ₹8,000-12,000, waiters ₹500-800 per event on contract. Rentals: chairs ₹30-80, tables ₹200-500, crockery ₹15-30 per set — [DineOpen](https://www.dineopen.com/blog/how-to-start-catering-business-india)
- Market per-plate prices: standard wedding ₹500-1,500, premium ₹1,500-2,500+. Non-veg adds 20-50%. Bookings in peak season (Nov-Feb) are made 3-12 months ahead — [magicpin](https://magicpin.com/blog/wedding-catering-cost-india/)
- An India catering agreement template sets: advance on signing; 50% of the balance one week before; final count at least 72 hours before; final settlement on actual covers within 24 hours after. Cancellation more than 30 days out refunds the advance; within 30 days the client pays 50% of the estimate — [forms-legal India](https://forms-legal.com/india/business/contracts/catering-agreement-india)
- Indian advances are commonly 40-70% of the bill — [righttoinformation.wiki](https://righttoinformation.wiki/_export/xhtml/event-decorator-caterer-advance-refund-india)
- A decrease after the final count does not reduce the guests charged — [Tufts catering](https://catering.tufts.edu/plan/confirmation-and-payment)

### Inferences
- Catering job design: menu = a list of recipes with planned portions per guest. Guests x per-plate recipe quantities x a buffer % (for example 5-10%) gives a purchase list. Compare that list with stock and turn the shortfall into a supplier purchase. Labour lines should record a daily or event wage per hired cook or waiter. Settlement = max(actual covers, guaranteed minimum) x rate, plus extras, minus advance.
- After the event, record leftovers returned to stock and wastage written off. Profit = bill minus (materials issued minus returned) minus labour minus gas, rentals and transport.

### Gaps
- I found no source for typical Indian wastage or leftover % at events, and no source on daily wages for hired halwais and cooks (only monthly salaries).

## 3. Tiffin services: subscriptions, skipped days, monthly billing, dues

### Takeaway
Tiffin businesses run monthly plans (lunch, or lunch plus dinner) priced per meal x days. Skip/pause and prepaid-wallet models are common in software, but I found no published standard for skip credits. Food cost is about ₹40-55 per meal against a ₹80-150 price.

### Cited Findings
- Plans: lunch only ₹2,400-4,000/month (₹80-130 x 30); lunch plus dinner ₹4,500-7,500. Single meals carry a 15-20% premium (₹100-150). Trials cost ₹50-80. Pricing by segment: students ₹60-90, office workers ₹100-150 — [DineOpen tiffin guide](https://www.dineopen.com/blog/how-to-start-tiffin-service-india)
- Cost per meal: food ₹40-55 (thali examples at ₹42 and ₹55), packaging ₹5-8, delivery ₹10-15. Gross margin is 40-50% and net 25-35%. Aggregators take 15-20% — [DineOpen](https://www.dineopen.com/blog/how-to-start-tiffin-service-india)
- Software patterns: daily, alternate-day or custom schedules; pause or skip anytime without calling; prepaid wallet billing — [Deonde](https://deonde.co/blog/tiffin-delivery-software-guide/). Others offer monthly invoices with dues reminders and auto-renewal, pause and cancel — [DineOpen tiffin](https://www.dineopen.com/for/tiffin-services). One prepaid meal package POS costs ₹5,999 per year — [RoyalPOS](https://royalpos.in/pos-software-in-chennai)
- Fixed monthly mess systems lack a way to report skipped meals, which leads to wastage and incorrect billing — [MESSIFY, IJERT](https://www.ijert.org/messify-an-ai-powered-smart-mess-management-system-ijertv15is100775)

### Inferences
- Model a Subscription as: customer, meal slots, rate per meal (or a flat monthly rate), start date, and a calendar of skip days. Monthly bill = delivered meals x rate (or flat minus skip credits beyond N free days, with a notice cutoff such as the previous night). Add the running due to the customer's khata. Tomorrow's headcount (active subscriptions minus skips) feeds the production quantity.

### Gaps
- I found no source on standard skip-credit rules, notice periods or refund practice.

## 4. Batch production: sweets, namkeen, bakery, pickle and papad

### Takeaway
Cost each batch = ingredients + gas/fuel + packaging, divided by the output kg (after cooking loss). Each batch needs a manufacture date and a best-before date. FSSAI requires a best-before date on loose sweet trays, and milk sweets last only 1-4 days, so batch tracking with FEFO/FIFO and expiry wastage write-off is essential.

### Cited Findings
- FSSAI order (2020) requires a best-before date on the tray or container of loose sweets. The business decides the date based on the product and local conditions. Sources conflict on whether the manufacture date is mandatory (the later Sep 2020 reading says it is voluntary) and on whether the start date was 1 Jun or 1 Oct 2020 — [SS Rana](https://ssrana.in/articles/food-safety-loose-sweets-manufacturing-date/); [Enterslice](https://enterslice.com/learning/sweet-sellers-to-mention-best-before-and-manufacturing-date-from-june-1-2020/); [foodsafetyworks](https://foodsafetyworks.com/news/fssai-makes-display-of-mfg-best-before-date-on-sweets-sold-loose-must/)
- Milk-based sweets last 1-4 days. Khoya burfi keeps for less time than boondi ladoo, and some kalakand must be eaten the same day. The tray should also state whether oil, ghee or vanaspati was used — [Food Safety Helpline / FSSAI guidance](https://foodsafetyhelpline.com/fssai-guidance-note-on-safety-and-quality-of-traditional-milk-products/?amp); [Dhyeya IAS](https://www.dhyeyaias.com/current-affairs/brain-booster/sweet-sellers-and-fssai)
- GST is 5% on sweets, namkeen and bakery from 22 Sep 2025 (see section 1) — [busy.in](https://busy.in/gst-rates/food)

### Inferences
- A Production Batch entry consumes stock by recipe (scaled to batch size) and adds finished goods with a batch number, manufacture date and best-before date (default shelf-life days per product: for example milk sweets 2, ladoo 7-15, namkeen 30-60, pickle months). Sell oldest stock first. Run a daily "expiring today" list, and write off unsold stock as wastage with a reason. Batch cost per kg also gives a minimum selling price.

### Gaps
- I found no sourced batch-costing examples for mithai, namkeen or pickle, and no sourced typical frying or cooking loss %. FSSAI's indicative shelf-life table was not fetched.

## 5. Inventory: perishables, mandi purchases, recipe deduction, variance

### Takeaway
Theoretical consumption = sales (plates or kg sold) x recipe quantities. Actual consumption = opening stock + purchases - closing stock. The gap is variance, which reveals over-portioning, waste or theft. Under 2% is well controlled; above 5% points to a systematic problem.

### Cited Findings
- Actual food cost % = (opening inventory + purchases - closing inventory) / revenue x 100. Theoretical cost = sum of (items sold x recipe cost). Variance % = variance ₹ / sales x 100 — [Supy](https://supy.io/blog/learn-theoretical-vs-actual-food-cost-variance); [Meez](https://www.getmeez.com/blog/actual-vs-theoretical-food-costs)
- Well-run kitchens keep variance under 2%; above 5% is systematic — [Supy](https://supy.io/blog/food-cost-variance-control); [MarketMan](https://www.marketman.com/resources/actual-vs-theoretical-food-cost-worksheet)
- Causes: over-portioning, waste, theft, spoilage, outdated recipe yields, and late or incomplete counts — [MangoApps checklist](https://www.mangoapps.com/templates/tasks/theoretical-vs-actual-food-cost-variance-weekly-review)
- Toast xtraCHEF reports actual vs theoretical by cost or by quantity, and flags products that are not in any recipe — [Toast](https://support.toasttab.com/article/xtraCHEF-Inventory-Analytics)
- Petpooja's daily dashboard example: actual 31.2% vs ideal 29% = +2.2% variance, which raises an amber alert — [Petpooja](https://blog.petpooja.com/templates-checklist/food-cost-calculator/)

### Inferences
- For small kitchens, a weekly count of 10-20 key costly items (oil, ghee, paneer, chicken, dry fruits, milk, sugar, basmati) is enough. Compare it with recipe-based deduction and show the variance per item in kg and ₹. Daily mandi purchases should be quick to enter (item, kg, ₹, supplier or "mandi cash"), and they also update the latest rate used for plate cost.

### Gaps
- I found no Indian-specific variance benchmarks, and no data on how many small Indian kitchens actually do stock counts.
