# Vyapar (vyaparapp.in): POS, features, pricing, sentiment (as of Nov 2026)

## POS features: speed, barcode, printing, offline, devices, payments, hardware

### Takeaway
Vyapar's dedicated POS screen runs on desktop only (Windows). Vyapar says it supports barcode scanners, thermal printers, cash drawers and weighing scales, offline billing with cloud sync, multi-counter sync and split payments. Almost all of this comes from Vyapar's own marketing pages.

### Cited Findings
- Speed claims: "10-Second Invoicing" and a single testimonial saying billing got "80% faster". These are marketing claims, not benchmarks. — [Vyapar POS](https://vyaparapp.in/pos-software)
- Barcode: scan to bill, plus generating and printing custom barcode labels, including for unpackaged items. Barcode import and generation is listed under the Retail Pro plan. — [Vyapar POS](https://vyaparapp.in/pos-software); [POS guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar)
- Thermal printing on 2", 3" and 4" paper over Bluetooth, Wi-Fi or cable. Barcode scanners over USB or Bluetooth. Cash drawer opens automatically on cash sales. "Any standard POS machine" can connect. — [Vyapar POS](https://vyaparapp.in/pos-software)
- Weighing scale integration over USB or Bluetooth (Retail Pro), pitched on the grocery page. — [Vyapar POS](https://vyaparapp.in/pos-software); [Grocery POS](https://vyaparapp.in/pos-software/grocery)
- The dedicated POS interface is desktop-only and not available on mobile. Offline sales sync to the cloud after reconnecting. — [POS guide](https://api1.vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar); [Windows POS](https://api1.vyaparapp.in/pos-software/windows)
- Multiple billing counters sync sales, stock and prices in real time. Multi-location inventory. Firms: 5 on Gold, unlimited on Retail Pro. Multi-device sync needs Gold or above. Mobile pairs with desktop by QR code. — [Vyapar POS](https://vyaparapp.in/pos-software)
- Payments: multiple payment modes per bill, and payments "split into multiple modes if required". UPI, QR, NEFT and cards. — [Payment integrations](https://vyaparapp.in/use-cases/payment-integrations); [llms.txt](https://vyaparapp.in/llms.txt)
- A third-party reseller lists 7 payment modes: Cash, Bank, Cheque, UPI, Card, Credit, PDC (unverified). — [Marmelos](https://marmelos.co.in/Pages/vyapaar-sathi.html)
- Loyalty points (earn and redeem), discounts and offers, user access control, multi-store. — [Vyapar POS](https://vyaparapp.in/pos-software)
- iOS app exists (App Store id 6478382307, a fairly recent listing). Older reviews complained there was no iOS app. — [AppFollow iOS](https://apps.appfollow.io/ios/vyapar-billing-accounting/6478382307?country=au); [Capterra](https://www.capterra.com/p/180579/Vyapar/reviews/)

### Inferences
- Mobile handles normal invoicing, while counter-style POS is a desktop experience. A competitor with a fast mobile-first POS could win here.
- Split payment, cash drawer and weighing scale support set a baseline any grocery POS rival needs to match.

### Gaps
- No independent measurements of billing speed or offline reliability were found.
- Whether cheque can be one of the split modes is unconfirmed.

## Inventory, GST, accounting, khata, reminders, online store

### Takeaway
Vyapar covers GST compliance in full (e-invoice, e-way bill, GSTR-1/2/3B/4/9), party ledgers with bulk WhatsApp/SMS reminders, and a basic online store.

### Cited Findings
- E-invoice: IRN and signed QR via IRP/GSP, claimed in under 2 minutes. E-way bill is supported. GSTR-1, 2, 3B, 4 and 9 are auto-generated. — [llms.txt](https://vyaparapp.in/llms.txt)
- Automated due-payment reminders by WhatsApp, SMS and email, sent individually or in bulk. Bank, UPI and QR details print on invoices. Cloud sync between mobile and desktop. — [llms.txt](https://vyaparapp.in/llms.txt)
- Online store with cash on delivery is mentioned only in a blog post. An older changelog (v10.3) lists "Collect Online Payment". — [llms.txt](https://vyaparapp.in/llms.txt); [Softpedia changelog](https://www.softpedia.com/progChangelog/VyaparApp-Changelog-266455.html)
- Retail Pro adds OCR for purchase bills. Expense tracking is included. — [Vyapar POS](https://vyaparapp.in/pos-software)
- Gold tier adds advanced inventory and manufacturing and more users. — [itforsme](https://www.itforsme.in/pricing/vyapar-india)

### Inferences
- Cheques, cash book and bank book exist according to the reseller list and Vyapar's general positioning, but I did not confirm these on primary pages.

### Gaps
- Vyapar documentation on cheque and PDC handling, and on online store depth (catalogue, delivery), was not retrieved.

## Pricing (INR) and free tier

### Takeaway
Mobile is free for core features for life. Paid INR plans run from about ₹3,399/yr for desktop to ₹833/month for Platinum. Sources conflict and plan names shift (Silver, Gold, Platinum, Retail Pro).

### Cited Findings
- The POS page lists, billed annually plus 18% GST: Gold ₹308/mo, Retail Pro ₹308/mo (as listed), Platinum ₹833/mo. A free version covers basic billing, inventory and reports. The trial needs no card. — [Vyapar POS](https://vyaparapp.in/pos-software)
- Desktop Gold 1-year ₹3,399/yr. Desktop Gold 3-year ₹8,848. — [Capterra pricing](https://www.capterra.com/p/180579/Vyapar/pricing/)
- Reseller figures (2026): Mobile Free ₹0 on 1 device. Desktop Silver about ₹3,399/yr. Desktop + Mobile Silver about ₹4,010/yr. Gold costs more. The free tier lacks desktop, sync, barcode, detailed GST reports and multi-user. — [itforsme](https://www.itforsme.in/pricing/vyapar-india)
- Mobile apps are free for lifetime use of core features. Desktop (Windows and Mac) is paid, with a 7-day trial. — [llms.txt](https://vyaparapp.in/llms.txt)
- USD storefront (2026): Gold Mobile $2.92/mo, Platinum Mobile $3.75/mo, Desktop Gold $7.50–8.33/mo, Desktop Platinum $10.83–11.67/mo. Prices were cut about 10% on Jun 22, 2026 and raised again on Jul 6, 2026, showing frequent promo churn. — [PricingSaaS](https://pricingsaas.com/companies/vyapar)
- Older data from Oct 2024: Silver ₹3,599, Gold ₹3,999. — [Techjockey](https://www.techjockey.com/question/12078/what-are-the-pricing-plans-for-vyapar)

### Inferences
- About ₹3.4k–4k per year is the effective entry price for desktop POS. Multi-device sync needs Gold (about ₹3.7k/yr at ₹308/mo).

### Gaps
- The official pricing page did not render, so I could not confirm the exact current INR table or the free-tier caps (if there are any invoice limits).

## Strengths, weaknesses and complaints

### Takeaway
Users rate it well (about 4.3–4.6) for ease of use and GST and WhatsApp invoicing. Complaints centre on support, bugs and hangs, barcode printing, and limited advanced features.

### Cited Findings
- G2 4.4/5 (58 reviews). Software Advice 4.3. Capterra and GetApp 4.3 (181 reviews; 8 low, 80 at 3–4, 93 at 5 stars). — [G2](https://www.g2.com/products/vyapar/discuss); [GetApp](https://www.getapp.com/all-software/a/vyapar/); [Capterra](https://www.capterra.com/p/180579/Vyapar/reviews/)
- Play Store: about 100k+ reviews rated 4.6 (Sep 2024 snapshot), with another undated snapshot at 4.9. The claim of 50M+ downloads is unverified. — [AppFollow](https://apps.appfollow.io/android/billing-app-gst-invoice-maker/in.android.vyapar?country=ph); [CodeGenes](https://www.codegenes.net/blog/vyapar-download/)
- Complaints: support gave no fix after hour-long calls, and service declined over time. Barcode printing problems and frequent hangs. WhatsApp invoices sent as blank files. Data loss and mismatched old entries. Delayed reminders. Few invoice formats. No tablet landscape layout. — [Capterra](https://www.capterra.com/p/180579/Vyapar/reviews/); [G2 discussion](https://www.g2.com/discussions/is-vyapaar-app-good)
- Praise: GST billing, WhatsApp invoicing, ease of use. — [Capterra](https://www.capterra.com/p/180579/Vyapar/reviews/)

### Inferences
- Support quality and reliability (hangs, sync and data issues) are the clearest weaknesses a rival can exploit.

### Gaps
- I found no direct Reddit threads. An aggregator cites an r/Bookkeeping post raising concerns about SOC2 and the free model, but I could not verify it. — [maqtoob](https://maqtoob.com/?p=2860)

## User base, funding, latest developments

### Takeaway
Vyapar is a large, venture-backed company with no new equity round since 2022. In Nov 2025 it bought Suvit, an AI pre-accounting startup. I found no concrete AI product features.

### Cited Findings
- Claims 1.5 crore+ businesses (site). Inc42 reports "over 1 Cr MSMEs". — [llms.txt](https://vyaparapp.in/llms.txt); [Inc42](https://inc42.com/?p=539884)
- Founded 2016 in Bengaluru by Sumit Agarwal, Ruqiya Irum and Shubham Agrawal. — [Inc42](https://inc42.com/?p=539884)
- Funding: Series A of ₹36 Cr led by IndiaMART (2019). $30M Series B (Jan 2022) from WestBridge, IndiaMART and India Quotient. About $35M total. — [IndiaMART](https://corporate.indiamart.com/2019/09/04/bengaluru-startup-vyapar-raises-rs-36-crore-in-series-a/); [Inc42 funding](https://inc42.com/company/vyapar-app/funding/)
- FY25 revenue figures conflict: ₹77.1 Cr (+40.5%) in one source, ₹69 Cr (+53%) with a ₹63 Cr net loss in another. — [Inc42 company](https://inc42.com/company/vyapar-app/)
- Nov 2025: acquired Suvit (AI pre-accounting and GST reconciliation; 10k CA firms and 30k accountants). Terms were not disclosed. The stated aim is "accelerating SaaS and AI adoption". — [Inc42](https://inc42.com/?p=539884)
- OCR of purchase bills (Retail Pro) is the only AI-adjacent shipped feature I found. — [Vyapar POS](https://vyaparapp.in/pos-software)

### Inferences
- Expect Suvit-driven AI reconciliation and bank or GST matching features to appear in 2026. This is speculation.

### Gaps
- No 2026 product release notes or AI feature launches were found.
