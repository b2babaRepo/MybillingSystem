# Indian mobile/cloud billing apps: quick-sale billing screen design (2024-2026)

Scope note: most sources found are vendor help or marketing pages, so they describe what vendors claim and not measured behaviour. Independent reviews (Play Store, G2, YouTube) were thin in search results. This was a short pass of about 15 tool calls.

## How does each app balance touch-first vs keyboard-first billing? Do they offer category/item tile grids?

### Takeaway
Most Indian apps split billing into a desktop or web "POS mode" (scanner and keyboard first) and a mobile "invoice form" mode. Zoho POS makes the split explicit with Standard (keyboard) and Touch billing modes. Vyapar's POS screen runs only in its desktop app.

### Cited Findings
- **Vyapar:** the dedicated POS interface runs only in the desktop app. You open it from the Sale tab with Alt+D and add items with a USB or Bluetooth barcode scanner or a weighing machine. The mobile app is used only to sync with and monitor the desktop. — [Vyapar POS guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar)
- **Vyapar:** multi-counter billing works in online mode. "Offline POS Mode" is listed as an add-on, and which plans include it is unverified. — [Vyapar POS software](https://vyaparapp.in/pos-software); [Vyapar grocery POS](https://vyaparapp.in/pos-software/grocery)
- **myBillBook (web):** POS Billing sits under Accounting Solutions > POS Billing. You find items by name, barcode or category, click an item to add it, then change the quantity. Items with zero or negative stock are shown in red with a warning. — [myBillBook help](https://knowledge.mybillbook.in/articles/8679710-how-to-use-pos-billing-in-mybillbook-web-app)
- **myBillBook:** every POS action has a keyboard shortcut, for example Ctrl+I to create an item, F1 to search by item name, F6 to print and F7 to save. — [myBillBook POS page](https://mybillbook.in/pos)
- **Zoho POS:** offers a Standard billing mode for keyboard input and a Touch mode for touch devices. It also has customizable "quick keys" for adding items. — [Zoho POS sales management](https://www.zoho.com/en-in/pos/features/sales-management.html)
- **Zoho Billing:** its keyboard shortcuts (for example Shift+? to list them) belong to the invoicing product and are not confirmed for the POS app. — [Zoho Billing shortcuts](https://www.zoho.com/billing/help/keyboard-shortcuts.html)
- **Petpooja (restaurants):** a Petpooja article says two or three characters is the practical length for item short codes. It also says touchscreen counters rely on favourites and category layout rather than typed codes. — [Petpooja quick billing shortcut](https://blog.petpooja.com/glossary/quick-billing-shortcut/)
- **Swipe:** runs on mobile (Android and iOS), web and a Windows Store app. It claims "barcode bills in 10 seconds" and that the mobile POS can generate and scan barcodes. — [Swipe barcode billing](https://getswipe.in/billing-software/barcode-billing-software); [Microsoft Store listing](https://apps.microsoft.com/store/detail/swipe-billing-app/XPDF94GCVBDHSZ)

### Inferences
- The common pattern is a scanner plus a search box on desktop, with function keys F1 to F7 or Alt combinations to move between fields. Tile grids show up mainly in restaurant and QSR POS (Petpooja) and in Zoho's Touch mode.
- myBillBook's function-key layout (F1 search, F6 print, F7 save) resembles Tally-style key habits, and is the most fully documented keyboard scheme among these apps.

### Gaps
- I found no documented category or item tile grid for Vyapar, myBillBook mobile, Swipe or Khatabook.
- Vyapar's full POS shortcut list was not found. The Ctrl+S save shortcut I found is from a different product, Vyapar TaxOne. — [TaxOne shortcuts](https://taxone.vyapar.com/help/articles/shortcut-keys)
- Kanak (app.kanak.duttatech.in): the page returned only the word "Kanak", and web search found nothing. All Kanak details are unverified.
- Dukaan POS: no sources were found.
- Ginesys: the only material was a comparison blog written by Ginesys itself (see below).
- OkCredit billing: not researched in this pass.

## How fast is a typical 5-item bill, and what speed features exist?

### Takeaway
No source measured taps or keystrokes per bill. Speed claims come from vendors (Swipe says 10 seconds). The documented speed features are scanner auto-add, weighing-scale auto-weight (Vyapar), shortcut keys, quick keys (Zoho) and short item codes (Petpooja).

### Cited Findings
- **Vyapar:** a weighing machine connects by USB or Bluetooth and the app reads the weight of loose items automatically. Totals are calculated from scanned quantity or weight. — [Vyapar POS guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar)
- **Vyapar:** barcode scanning must be turned on under Settings > Item, including a "direct barcode scan" option. — [Vyapar POS guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar)
- **myBillBook:** a connected barcode scanner adds products directly to the invoice. Discounts can be applied per item or to the whole invoice. — [myBillBook POS](https://mybillbook.in/pos); [help](https://knowledge.mybillbook.in/articles/8679710-how-to-use-pos-billing-in-mybillbook-web-app)
- **Swipe:** supports multiple price lists (wholesale and retail), product variants and bulk upload. — [Swipe POS page](https://getswipe.in/billing-software/pos-billing-software)

### Inferences
- If item search is F1, adding an item is Enter, and scanning adds an item with qty 1, a scanner-based 5-item bill is roughly 5 scans plus about 2 keys (save and print, F7/F6). This is my estimate, not a measurement.

### Gaps
- I found no documentation of "last price charged to this customer", favourites or recent-items lists for any app.
- No sweet-shop or weighing-scale integration was documented for Petpooja.

## How do they handle hold/resume, split payment, and returns?

### Takeaway
Hold and resume is common: myBillBook allows up to 5 parallel bills and Zoho has hold and recall. Split payment is claimed by myBillBook marketing, by Zoho's main features page and by Petpooja, but it is rarely documented step by step. Zoho has the clearest returns flow.

### Cited Findings
- **myBillBook:** "+ Hold & Create Another" pauses the current bill. Up to 5 bills can be open at once, labelled Billing Screen 1 to 5. — [myBillBook POS](https://mybillbook.in/pos)
- **myBillBook payments:** Cash, UPI, Card, Net Banking and Bank Transfer are supported. Split payment appears in marketing copy but not in the help article. — [help](https://knowledge.mybillbook.in/articles/8679710-how-to-use-pos-billing-in-mybillbook-web-app); [mybillbook cloud POS](https://mybillbook.in/s/cloud-pos)
- **myBillBook:** a UPI QR code (for PhonePe, GPay, Paytm and BHIM) appears at the end of invoice generation. — [myBillBook POS](https://mybillbook.in/pos)
- **myBillBook printing:** prints to A4 and to 2-inch and 3-inch thermal printers. Reprints are done from Sales Reports > Reprint. — [myBillBook POS](https://mybillbook.in/pos); [help](https://knowledge.mybillbook.in/articles/8679710-how-to-use-pos-billing-in-mybillbook-web-app)
- **Zoho POS:**
  - Bills can be held and recalled later.
  - Returns are linked to the original bill, with a reason and quantity, as credit-based or amount-based.
  - Payment types are cash, card, credit and UPI.
  - Billing works offline and syncs later.
  - Source: [Zoho POS sales management](https://www.zoho.com/en-in/pos/features/sales-management.html)
- **Zoho POS split payment and QR:** the main features page lists splitting a payment across two or more modes and a dynamic UPI QR. — [Zoho POS features](https://www.zoho.com/en-in/pos/features)
- **Vyapar:**
  - Thermal paper sizes are 2, 3 or 4 inches.
  - Saving the invoice triggers the thermal print automatically.
  - Card payment goes through EDC machine integration (PineLabs, PhonePe, Razorpay).
  - Source: [Vyapar POS guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar)
- **Petpooja:** bills can be split equally, by item or by custom amount, with GST recalculated for each share. Each share can be paid by a different mode (UPI, card or cash). Orders are held as running orders or KOTs. — [Petpooja split bill](https://blog.petpooja.com/glossary/split-bill/); [split/merge guide](https://blog.petpooja.com/operations-workflows/split-restaurant-bill-merge-tables-without-errors/)
- **Swipe:**
  - Invoices can be shared by WhatsApp, email and SMS.
  - Existing bills can be edited.
  - Hold, split payment and UPI QR are not mentioned on the POS page.
  - Source: [Swipe POS page](https://getswipe.in/billing-software/pos-billing-software)
- **Ginesys Zwing vs Shopify POS:** a blog written by Ginesys says:
  - Shopify POS in India is "Cards only (UPI not native)" and has weak offline mode.
  - Zwing has native UPI, PhonePe and Paytm, plus global returns and exchanges.
  - These are a competitor's claims and are unverified.
  - Source: [Ginesys blog](https://www.ginesys.in/blog/choosing-the-right-pos-ginesys-zwing-vs-shopify-pos)

### Inferences
- A UPI QR printed on the bill or shown on screen at the end of the bill is standard in India (myBillBook, Zoho). Card payment is usually handled through EDC terminal integration rather than inside the app.

### Gaps
- I found no step-by-step split-tender UI for myBillBook or Vyapar.
- I found no documented returns flow for Vyapar, myBillBook, Swipe or Khatabook in this pass.

## What do users praise/complain about in reviews?

### Takeaway
Review evidence is thin. Khatabook is praised for simplicity. myBillBook complaints, as summarised by Capterra, centre on crashes, calculation errors, weak offline billing and barcode-scanner issues.

### Cited Findings
- **myBillBook:** Capterra-summarised complaints include calculation errors, billing crashes, limited offline billing, invoice customization gaps, occasional hanging, barcode-scanner concerns, and updates that reset settings. — [Capterra myBillBook via search summary](https://www.capterra.in/software/197475/khatabook) (unverified: the summary came from a search result, and the exact page should be checked)
- **Khatabook:**
  - G2 reviewers say the app is "very simple to use".
  - Complaints are mild: no tutorial on first start, and a wish for a better UI.
  - Capterra lists Invoice Processing as missing.
  - Sources: [G2 Khatabook](https://www.g2.com/products/khatabook/reviews); [Capterra](https://www.capterra.com/p/197475/KhataBook/)

### Inferences
- Offline reliability and scanner stability matter most to counter users. Cloud apps that depend on connectivity (such as Vyapar's online-only multi-counter) carry this risk.

### Gaps
- I did not collect Play Store or YouTube comment evidence because search access to it was not productive.
- No Vyapar, Swipe or Petpooja review quotes were captured.
