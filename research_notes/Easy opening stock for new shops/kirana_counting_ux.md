# Kirana stock-counting UX (phone-first, mixed units)

Note: the research ran on a limited budget of about 10 searches after an interruption. Most citations are search-result-level reads of each source, not full-text reads. They are flagged where that matters.

## How kirana owners count and manage stock (practice, units, pain)

### Takeaway
Stock checking and receiving is the single most-cited operational pain for Indian corner shops. Most shops are run by one person with hundreds of SKUs, so any counting flow must be short, interruptible and done between customers. Bulk goods come in sacks (bori/katta) with nominal but variable weights. That supports recording "bags + loose kg" rather than forcing a fixed conversion.

### Cited Findings
- A Flourish Ventures / 60 Decibels / ApnaKlub survey covered 200 Indian corner-shop owners and 198 customers (2022) — [Flourish Ventures India Spotlight](https://flourishventures.com/research/digitizing-the-corner-shop/india-spotlight/); [report PDF](https://flourishventures.com/wp-content/uploads/2023/04/FV-16245-DCS-Downloadable-India-FINAL-2022-10-26.pdf)
- In that survey, ordering, checking and receiving stock was the top operational pain point (74%), followed by managing inventory and product placement (60%). Source is a press release; the sample is small. — [ThePrint / ANI press release](https://theprint.in/ani-press-releases/retails-digitization-boom-is-not-leaving-kirana-stores-behind/1145138)
- Smaller kiranas without digital systems verify and catalogue stock by hand, which takes a lot of time. In the same vendor survey, 84% of owners said they use some technology. Vendor-run survey; methodology not seen. — [Business Today on Kiko Live](https://www.businesstoday.in/amp/latest/corporate/story/quick-commerce-leaves-kiranas-scrambling-can-kiko-live-bridge-the-gap-457616-2024-12-17)
- Owners have poor visibility of stock, which leads to damaged or expired goods. About 98% of kiranas are run by a single person. — [Invest India blog](https://www.investindia.gov.in/team-india-blogs/modernization-kirana-stores-india?page=1)
- Even a 100 sq ft kirana can carry 500+ SKUs. Blog source. — [Medium, M. Agarwal](https://medium.com/@mukulagarwal19/coronavirus-resurfaced-kirana-stores-right-tech-ecosystem-would-make-them-thrive-cd683e62f3b5)
- 50 kg sacks are the standard trade pack for atta and rice, and listings also show 25 kg and 30 kg packs. Jute sacks are sold as "bora, bori, katti" bags of 50 kg. — [Hyperpure Century atta 50 kg](https://hyperpure.com/in/century-atta-50-kg-bag); [IndiaMART gunny bags](https://m.indiamart.com/ram-chand-omprakash); [IndiaMART 30 kg flour](https://m.indiamart.com/sharni-traders/wheat-flour.html)
- Bulk grain and flour are priced per kg even when sold by the 50 kg bag (for example, rice at Rs 36/kg in 50 kg packing) — [IndiaMART IR64 rice](https://m.indiamart.com/srishtiyugagro)
- Tally notes that a "50 kg" bag can actually weigh 49 or 49.5 kg. It recommends an alternate unit over a fixed conversion when the ratio varies. — [Tally help: manage stock item](https://help.tallysolutions.com/tally-prime/inventory/manage-stock-item-tally/)
- Refrens and others use a base unit (kg) plus alternate units with conversion factors, so stock is always tracked in the base unit — [Refrens UoM help](https://help.refrens.com/en/article/how-to-manage-units-of-measurement-conversion-a78fnp/)
- Vyapar has the owner enable Stock Maintenance and type the current physical quantity as "Opening Stock" for each item when it is created. Units such as box, bottle and piece can be assigned. — [Vyapar stock guide](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar); [Vyapar units video](https://vyaparapp.in/videos/how-to-add-inventory-units)

### Inferences
- Opening stock should be captured as "N bags + X kg loose", with the bag size editable per item (default 50, with 25 and 30 chips). Store it in the base unit (kg/L/pc). This follows Tally's variable-weight warning.
- Quintal = 100 kg, which is 2 x 50 kg bags. This comes from general knowledge, not a source above. Offer it as a unit chip for wholesale-leaning shops.
- Loose bins are likely estimated ("half a bag"). Fractional quick chips (1/4, 1/2, 3/4 bag) would match that mental model. This is an inference; no field study was found.
- Because shops are run by one person, a count must survive interruptions: autosave every entry and allow resuming.

### Gaps
- No study found on when kiranas do physical counts (annual for ITR/GST, Diwali, or never). Claims about annual or festival counting are unverified.
- No sourced data found on regional terms (katta vs bori vs bora), the 15 L / 15 kg oil tin (tin/peti), or carton (peti) sizes. These are common trade knowledge but uncited here.
- Khatabook's own stock and unit flow was not found in search. No Redseer, BCG or Nielsen kirana-inventory figures were retrieved.

## Mobile data-entry UX for fast counting

### Takeaway
For arbitrary counts, a numeric keypad beats steppers on speed. Steppers suit small ±1 adjustments. A fast flow is therefore: item row, then a big numeric keypad, then unit chips, then auto-advance to the next item, with steppers only for nudging.

### Cited Findings
- NN/g says a stepper is good for small incremental changes: one tap versus focus field, type, and dismiss keyboard. It is "not appropriate" for widely varying values. NN/g recommends horizontal layout on mobile because fingertips are imprecise, and defaulting to the most common value. — [NN/g: Input Stepper](https://www.nngroup.com/articles/input-steppers/)
- In one study table, numeric keyboard entry took about 3.41 s at 97.5% accuracy, versus about 6.02 s at 98.2% for a stepper. The context is clinical, not retail. — [PMC table](https://pmc.ncbi.nlm.nih.gov/articles/PMC4802909/table/table5)
- POS number-field components (Shopify POS) expose numeric keypad entry with optional stepper controls. This is industry precedent for retail counting UIs. — [Shopify POS number field](https://shopify.dev/docs/api/pos-ui-extensions/2026-04/web-components/forms/number-field)

### Inferences
- Use `inputmode="decimal"` keypads, large keys, and an "Enter = next item" auto-advance. Show a running "Rs value of stock counted" as positive feedback. The reward effect is an inference, not a cited study.
- Show two fields side by side for bulk items (bags | loose kg) and a single field for packets and pieces. Unit chips should come from the item's master data, not be typed.
- Barcode scan to find the item, then type the count, works for branded packets. Loose goods need a picture or category list instead.

### Gaps
- No Baymard or Material-specific research on bulk inventory entry was retrieved.
- No evidence was found on photo-based shelf counting accuracy for kiranas, or on Hindi voice-to-number entry accuracy ("das bori").

## Making ongoing stock easy (auto stock, cycle counts, adjustments)

### Takeaway
Retail best practice is one full baseline count, then small, frequent cycle counts prioritised by value (ABC). A kirana app can map this to "count one shelf or category a day", with stock otherwise kept by bills and purchases.

### Cited Findings
- Do at least one full count before starting cycle counting — [BigCommerce](https://www.bigcommerce.com/ecommerce-answers/what-is-an-inventory-cycle-count/)
- ABC cycle counting counts A-items (high value) daily or weekly and B/C items less often — [Scandit guide](https://www.scandit.com/resources/guides/what-is-cycle-counting/)
- Size the cycle-count schedule by dividing total SKUs into daily, weekly or monthly batches — [Square](https://squareup.com/gb/en/the-bottom-line/operating-your-business/inventory-cycle-count)
- Cycle counts happen in small sections, so the shop keeps trading — [Shopify cycle count](https://www.shopify.com/blog/cycle-count)
- A consistent schedule matters, and daily counts are ideal, though many firms choose weekly — [Epos Now](https://www.eposnow.com/uk/resources/inventory-cycle-count/); [Wikipedia: Cycle count](https://en.wikipedia.org/wiki/Cycle_count)

### Inferences
- Opening stock does not need to be perfect on day one. Offer "count now, fix later": items left uncounted start at 0 or unknown, and daily nudges cover one category at a time. Bills and purchases then keep stock running.
- Quick-adjust reasons (damaged, expired, own use, gift) match the expiry and damage pain that Invest India notes. That link is an inference.

### Gaps
- No kirana-specific evidence was found on low-stock alert usage or on reminder effectiveness.

## Accessibility and literacy

### Takeaway
Google's Next Billion Users research supports voice, icons and pictures over text for low-literacy users. It also warns that voice errors make new users blame themselves, so voice must be optional and easy to correct.

### Cited Findings
- Voice lets low-literacy users act without relying on others. Some users feel speaking aloud signals being uneducated. Recognition errors (accents) make them blame themselves and quit. Recommendations: make the mic findable with a standard icon in one tap, and keep spoken output short. — [Google NBU Voice Playbook](https://blog.google/technology/next-billion-users/voice-users-playbook/)
- Google's I/O'17 "Designing for the Next Billion Users" (Weber and Sambasivan) draws on India fieldwork. It favours icons and visual cues over text. Talk summary only. — [Talk listing](https://echai.ventures/startingup/r/designing-for-the-next-billion-users-google-i-o-17--bc-r217)
- Indic-script typing is a significant barrier — [99% Invisible: The Next Billion Users](https://www.99percentinvisible.org/episode/the-next-billion-users/transcript)

### Inferences
- Use Hindi plus English labels, product pictures on each row, large tap targets, and number-only typing. Offer voice as an optional mic per row, with the parsed result shown for confirmation ("10 बोरी चावल?").

### Gaps
- No quantitative data was retrieved on kirana owners' literacy or language preference in apps.
