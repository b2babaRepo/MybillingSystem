# Beauty parlour / salon operations and software (India, 2025-2026)

Note: the research was short (about 10 tool calls). Most sources are vendor blogs and directory listings, not independent surveys, so treat every figure as indicative.

## Appointments: walk-ins, bookings, queues, no-shows, reminders

### Takeaway
Indian salon software is built around WhatsApp: appointment reminders, prepaid-expiry reminders and booking links. Walk-in queue or token handling shows up only as a listed barbershop feature. There is no independent data on walk-in vs booking mix or no-show rates.

### Cited Findings
- Vendors describe automated reminders before each appointment as the highest-return message a salon sends, and say they cut no-shows — [RichAutomate](https://richautomate.in/blog/best-whatsapp-business-api-for-salons-spas-india-2026); [Chatwoot](https://www.chatwoot.com/industries/beauty-wellness)
- Walk-in queue management is listed as a barbershop feature by one Indian vendor — [Cloudhouse](https://cloudhousetechnologies.com/services/salon-management-software)
- WhatsApp booking and follow-up guides and template sets (reminders, birthday, feedback) are aimed at Indian salons — [Hyperleap](https://hyperleap.ai/blog/whatsapp-salons-spas-india); [AiSensy templates](https://m.aisensy.com/blog/whatsapp-templates-for-salon-spa/)
- Dingg is positioned as "India-first" with strong WhatsApp and UPI integration — [CodingClave](https://codingclave.com/guides/salon-management-software-cost-india-2026)

### Inferences
- Minimum feature set: a day view laid out by chair or stylist, with each slot sized by service duration; a quick walk-in entry with a token number for busy days (festivals like Karva Chauth and Diwali, the wedding season); a no-show flag on the customer record; a WhatsApp reminder link sent the day before.
- Deposits on bookings can reuse the app's existing booking-with-advance flow (already built for halls and restaurants).

### Gaps
- No data on the walk-in vs appointment share or on no-show rates in Indian parlours.
- Peak-day queue practices (tokens, pre-booking a slot for Karva Chauth mehndi) were not sourced.

## Services menu and prices; packages, memberships, prepaid

### Takeaway
Prices vary hugely by city and salon tier. The only reliably sourced figures are bridal makeup tiers. Prepaid wallets, memberships and packages are standard features in Indian salon software.

### Cited Findings
- Bridal makeup price tiers from one studio: Basic from ₹6,000, HD from ₹10,000, Airbrush from ₹15,000 — [Divine Glow Studio](https://new.express.adobe.com/webpage/l1ZVDzyUSwAdc)
- Premium Mumbai bridal packages exceed ₹1,00,000 and cover several events plus pre-bridal skincare — [magicpin blog](https://magicpin.com/blog/category/beauty/wedding-season-salon-bridal-savings)
- An old local rate list starts eyebrow threading at ₹15 and side locks at ₹30 (outdated; small-town level) — [Scribd rate list](https://www.scribd.com/doc/225425311/Ladies-Rate-List)
- Urban Company home-salon packages are in the low thousands, for example a ₹2,656 wax-and-glow package — [Urban Company](https://www.urbancompany.com/delhi-ncr-salon-at-home-sector-91-faridabad)
- Prepaid balance expiry reminders at 30, 15 and 7 days before expiry, sent over WhatsApp — [MioSalon](https://blog.miosalon.com/discover-how-prepaid-programs-for-salons-help-medium-salons-in-india-drive-30-growth-effortlessly/)
- Indian products bundle wallets, memberships, packages, expiry and renewal reminders; one offers family pooling of memberships — [SalonBoost](https://www.techjockey.com/detail/salonboost); [SpeedUpSalon](https://www.techjockey.com/detail/speedupsalon); [Invoay](https://www.invoay.com/salon-software-mumbai/)

### Inferences
- Model three prepaid types: a wallet (pay ₹5,000, get ₹6,000 credit), a package (for example 5 facials, drawn down per visit) and a membership (a percentage discount for a set period). Each needs an expiry date and its balance shown on the bill.
- The services master needs: name, category, gender (ladies, gents or unisex), duration, price, optional variants (short or long hair) and a GST flag.

### Gaps
- No current sourced price ranges for haircut, facial, waxing, keratin, mani-pedi or mehndi. A seed price list would need fresh research or owner input.

## Staff: commission, incentives, attendance, tips, advances

### Takeaway
Pay is usually a hybrid of base salary plus tiered commission once a target is reached. Commission-only staff and makeup artists get 35-50%. Retail product incentives are 5-15%.

### Cited Findings
- Hybrid model: commission only above a target of 3x base salary, tiered 10% / 15% / 20%. By experience, 10% (0-2 years), 15% (2-5 years), 20% (5+ years) — [SalaryBox](https://salarybox.in/blog/payroll-attendance-management-for-salons-spas-beauty-businesses-in-india-complete-guide-2026/)
- Commission-only: 35-50% of the service value. Makeup artists often get 40-50% of the booking value. Beauticians get 10-15% above target — [SalaryBox](https://salarybox.in/blog/payroll-attendance-management-for-salons-spas-beauty-businesses-in-india-complete-guide-2026/)
- Retail product incentive: 10-15% flat, or 5-8% / 10% / 12-15% by level — same source
- Tips are passed to the stylist in full, by cash or UPI, and tracked separately — same source
- Monthly salaries: junior stylist ₹8k-15k (tier-2) to ₹12k-20k (metro); senior stylist ₹15k-30k (tier-2) to ₹25k-45k (metro); helper ₹7k-15k — same source
- Commission can be calculated on gross or after deducting product cost. 45% after product cost can pay more than 55% of gross — [Zenoti](https://www.zenoti.com/thecheckin/salon-commission-structure)
- Salonist has a per-staff, per-service commission setting — [Salonist help](https://help.salonist.io/en/articles/9439450-how-does-assign-staff-commission-option-works)

### Inferences
- Each bill line should carry a staff ID, so the app can produce a monthly commission report from the commission rules (% per service category, retail %, a target slab and a gross-or-net basis), then net it against salary advances and attendance.

### Gaps
- Salary advances were not covered by any source, but they are common in practice and the app already has staff advance support.

## Products: retail vs consumed in services, stock deduction, expiry

### Takeaway
Leading tools keep retail stock and backbar (professional-use) stock in separate buckets, and deduct backbar stock automatically per service from a recipe (fixed usage) or from what the stylist enters. Batch and expiry tracking plus reorder points are standard.

### Cited Findings
- Retail and backbar stock are tracked separately even for the same product. A colour service deducts the quantities used, linked to the stylist and client. Batch and expiry tracking, reorder thresholds and purchase orders are included — [Zenoti inventory](https://www.zenoti.com/salon-management-software/inventory-management)
- Backbar usage is captured per service, either as a fixed usage or entered by the stylist — [Zoho salon app via ecosire](https://ecosire.com/es/apps/zoho-one/zoho-salon-spa-booking-app)
- Color Bar Manager calculates the cost per colour service and flags unbilled usage — [Capterra India](https://www.capterra.in/software/1103342/Color-Bar-Manager)

### Inferences
- Use a service "recipe" (for example: 1 facial = 1 sachet of facial kit; 1 wax = 30 g wax) to deduct stock when a bill is saved. That gives a cost per service in the profit and loss view. Mark items as retail, consumable or both. Add expiry alerts.

### Gaps
- Typical consumption quantities per service were not found.

## Bridal and home services

### Takeaway
Advance payment terms vary from a fixed ₹2,000 to 15%, 40% or even 100% upfront. Trials are often paid, with the fee adjusted against the booking if the client books. Cancellations are usually non-refundable or limited to changing the date. Travel charges are rarely published.

### Cited Findings
- Advance terms range from 15% to 100% of the booking; a fixed ₹2,000 advance; a "40% at booking, 60% on event date" split — [WedMeGood profiles](https://www.wedmegood.com/profile/Makeover-by-Shilpa-and-Lekha-1079335); [WeddingBazaar](https://www.weddingbazaar.com/bridal-makeup-artists/mumbai/monisha-bathija-makeup-artist)
- Refund rules: no refund within 7 days of the wedding, 50% refund if cancelled 2 weeks before; others are "non refundable, dates can be adjusted" — WedMeGood profiles (same search)
- Trials may be free, paid or adjusted against the booking; travel to the venue may be free or charged extra — [WeddingBazaar](https://www.weddingbazaar.com/bridal-makeup-artists/bangalore/shree)

### Inferences
- A bridal booking needs: the event date or dates (mehndi, haldi, wedding, reception), the number of people (bride plus family), a trial date and fee (adjustable), the advance and balance, a travel or outstation charge, a cancellation policy text and a WhatsApp confirmation. This fits the existing booking-with-deposit model.

### Gaps
- Typical travel charge amounts were not sourced.

## Customer records and loyalty

### Takeaway
Software stores visit history, preferred stylist, colour formulas, birthday and anniversary dates for WhatsApp offers, and loyalty points. These are table-stakes in Indian tools.

### Cited Findings
- The client's colour formula is stored in the CRM and linked to services — [Zenoti inventory](https://www.zenoti.com/salon-management-software/inventory-management)
- Loyalty, rewards, membership and wallet features are marketed together — [Invoay Mumbai](https://www.invoay.com/salon-software-mumbai/)
- Birthday and anniversary WhatsApp templates — [AiSensy](https://m.aisensy.com/blog/whatsapp-templates-for-salon-spa/)

### Inferences
- Customer fields: phone, gender, birthday, anniversary, skin type, hair notes, allergies (for patch tests), preferred stylist, last visit, a "due for a visit" nudge (for example 30 days after a haircut), and udhaar balance.

### Gaps
- No data on how much loyalty points programmes are actually used in small parlours.

## Software used in India and the GST context

### Takeaway
Small salons pay about ₹800-3,500 a month (Invoay, Dingg, MioSalon, Salonist, Zylu). Zenoti is enterprise software at about ₹15,000 or more a month. Fresha is free but takes about 20% commission on new clients. Urban Company takes up to 25% commission from beauticians, and its partners have protested. Since 22 September 2025, salon services carry a mandatory 5% GST with no input tax credit, while retail products are taxed at their own goods rates.

### Cited Findings
- Monthly prices: Dingg ₹999-2,499; MioSalon ₹999-2,500; Invoay ₹799-2,000; Salonist ₹1,056-1,887; POSBook ₹1,200-3,500; Zylu ₹1,299-3,499; Zenoti from ₹15,000 ("overkill for single salons"); Fresha free plus ~20% on new clients and ~2.9% card fees, with limited Indian GST support. The true cost is said to be 1.8-2.5x the headline price once per-staff, WhatsApp and payment fees are added — [CodingClave](https://codingclave.com/guides/salon-management-software-cost-india-2026) (a secondary blog; its complaint examples are fictional)
- Zenoti is quote-only; an older report put it at ~$120 per store per month in India — [Inc42](https://inc42.com/?p=155357); Lakme Salon (300 salons) uses Zenoti — [Zenoti press](https://www.zenoti.com/es/press/lakme-salon-indias-leading-chain-of-300-salons-chooses-zenoti-to-optimize-management-of-its-growing-network)
- Urban Company cut its top beauty commission slab from 30% to 25% in 2021 after protests — [Outlook](https://outlookindia.com/business/business-news-urban-company-slashes-max-commission-on-beauty-services-to-25-per-cent-news-397648). In 2024, commission plus product purchases and fees came to nearly 40% of partner revenue — [Al Jazeera](https://www.aljazeera.com/economy/2024/3/1/how-indias-urban-company-has-soured-gig-work-for-women). Beauticians protested ID blocks in June 2024 — [Inc42](https://inc42.com/?p=402022)
- GST on salon services is a mandatory 5% without ITC from 22 September 2025, with no option to charge 18% — [Business Today](https://www.businesstoday.in/amp/india/story/gst-rate-cut-salon-visits-gyms-yoga-classes-to-get-cheaper-from-sept-22-says-cbic-494193-2025-09-16). Products are taxed separately at goods rates — [MioSalon](https://blog.miosalon.com/gst-rate-cut-2025-what-salon-wellness-businesses-need-to-know/)

### Inferences
- There is room for a cheap, Hindi-first app that combines udhaar, UPI QR, service plus product billing with split GST (5% services, product rate for goods) and WhatsApp messages, priced below ₹999 a month.
- Home beauticians leaving Urban Company are a possible target segment.

### Gaps
- Vyapar has no salon-specific mode in the sources found. BookMyStylist and Rush were not researched. No verified user-review complaints were collected from Capterra or the Play Store.
