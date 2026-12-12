# Cart, checkout, payment, order tracking and reorder UX in Indian shopping apps (2025-2026)

Research date: 21 Nov 2026. About 17 searches and fetches. Many claims about app screens come from news reports, vendor blogs or teardown posts, not from first-party design docs. Where I describe common patterns from general knowledge without a source, they are under **Inferences**, not Cited Findings.

## Cart: floating bar vs page, steppers, savings, free-delivery thresholds, multi-shop, out of stock and substitutes

### Takeaway
Quick-commerce apps (Blinkit, Zepto, Instamart) use a cart built around a free-delivery threshold (about ₹199 in 2025), upsell rows ("unlock free delivery", "swap for better value") and a bill breakdown in which fees (handling, small-cart, surge, packaging) are the main point of distrust. Hidden or late-shown extra costs are the biggest reason people abandon a cart worldwide (Baymard: 40%). For a single local shop, the lesson is to show a simple, honest total early, with one clear free-delivery or minimum-order line.

### Cited Findings
- Zepto raised its free-delivery minimum from ₹99 to ₹149, then to ₹199 in normal hours and up to ₹299 at peak times. This matched Blinkit and Instamart, which were already at ₹199. The rollout varied by city and PIN code. — [Angel One](https://www.angelone.in/news/market-updates/zepto-adjusts-free-delivery-threshold-to-199-aligning-with-rivals); [Free Press Journal](https://www.freepressjournal.in/business/zepto-raises-minimum-order-for-free-delivery-to-199-from-149-earlier); [Sahi](https://www.sahi.com/blogs/zepto-free-delivery-minimum-order-199)
- Critics say higher free-delivery limits raise basket size but can lose small-ticket orders. — [Sahi](https://www.sahi.com/blogs/zepto-free-delivery-minimum-order-199)
- Cart-page elements reported in Indian quick-commerce apps include "Swap for Better Value", "Add More Items" and "Unlock Free Delivery". This comes from a DEV Community post, not a rigorous teardown. — [DEV Community](https://dev.to/anita_kapal_48632cd18fdb2/how-blinkit-zepto-and-instamart-turn-product-search-into-ad-revenue-52p)
- After the cart is built, Zepto's "swap & save" suggests cheaper alternatives. One analysis argues this can keep a user near the threshold and save the order. — [Manas Saloi](https://manassaloi.com/2025/05/15/zepto-swap-save.html)
- Blinkit is described as using contextual prompts that suggest staples (milk, bread) based on cart contents and time of day, with a "single-tap" checkout and saved UPI intent. Zepto is said to use pre-checkout bundle reminders and countdown timers on checkout. Instamart is said to use loyalty points, saved cards and the Swiggy Money wallet. These are unsourced claims from a June 2026 comparison page. — [ProductGrowth.in](https://productgrowth.in/tools/compare/blinkit-vs-zepto-vs-instamart/)
- Dark patterns reported as of March 2025:
  - Zepto: a packaging charge appeared only on the GST invoice, not in the app bill.
  - Zepto Pass: free delivery above ₹99 required manually ticking a checkbox.
  - Zepto: wallet "free cash" could not be used.
  - Blinkit: handling and small-cart fees added at checkout.
  - Blinkit and Instamart: promotional items added without consent.
  - Instamart: the delivery tip stays preselected after a customer tips once.
  - Zepto: different prices on Android and iPhone (e.g. four apples ₹106 vs ₹156 after discount).
  - [Inc42](https://inc42.com/features/zepto-swiggy-blinkit-dark-patterns-quick-commerce-boom/)
- Zepto was also reported listing items above MRP (an ice cream pack: MRP ₹50, listed at ₹80, "discounted" to ₹52.4). — [Inc42](https://inc42.com/features/zepto-swiggy-blinkit-dark-patterns-quick-commerce-boom/)
- Baymard's abandonment reasons, among US shoppers who were not just browsing:
  - Extra costs too high: 40%
  - Delivery too slow: 20%
  - Didn't trust the site with card details: 19%
  - Account creation required: 18%
  - Checkout too long or complicated: 17%
  - Site errors: 17%
  - Returns policy: 13%
  - Couldn't see the total cost up front: 12%
  - Not enough payment methods: 9%
  - [Baymard](https://baymard.com/blog/cart-abandonment-rate)
- Average documented cart abandonment is about 70.2%, an unweighted average of 50 studies from 2006 to 2025. — [Baymard](https://baymard.com/blog/cart-abandonment-rate)
- Out-of-stock substitutes, from a non-Indian benchmark (Instacart): before checkout the customer picks one of "Replace with specific item", "Replace with best match" or "Refund this item". The shopper then sends a best-match pick, which the customer approves or swaps with one tap. — [Instacart shopper community](https://company.instacart.com/shopper-community/providing-a-more-straightforward-replacements-experience); [Instacart docs](https://docs.instacart.com/storefront/learn_about_your_storefront/cart_and_checkout/replacements)
- Walmart Canada does not charge for an out-of-stock item that was not substituted, or whose substitute was declined. Staples sends a notification so the customer can approve or decline a suggested replacement. — [Walmart.ca](https://www.walmart.ca/en/help/article/substitutions/cff56618f0d744ed87046ade05792161); [Staples Same Day](https://sameday.staples.com/help/section/2893565984/2735506968)

### Inferences
- Unsourced general knowledge of these apps: Blinkit, Zepto and Instamart all use an inline quantity stepper (an "ADD" button that turns into −/qty/+) on product cards, plus a sticky bottom "View cart" bar showing item count and total. Flipkart and Amazon use a full cart page with "Save for later". A small-shop app should copy the stepper plus sticky bar, because it saves a page load on patchy networks.
- The quick-commerce bill (item total, MRP strike-through, "you saved ₹X", then delivery, handling and small-cart fees, tip, total) is the familiar mental model. A local shop wins trust by showing few or zero fees, and by never adding a charge after the order is placed. That directly targets the top Baymard reason (40%) and the Inc42 complaints.
- Multi-shop: quick-commerce apps are single-store (one dark store), so there is one cart. For a marketplace of local shops, one cart per shop (as in Swiggy food, where a cart is tied to one restaurant) is simpler for packing and pickup than a mixed multi-shop cart. This is my inference; I did not verify current Swiggy behaviour this session.
- For a single shop where the owner packs: let the customer choose per item, or per order, between "Call me", "Shop may replace with similar" and "Skip it, don't charge". This copies the Instacart pattern, scaled down.

### Gaps
- I found no first-party source on how BigBasket or Instamart handle out-of-stock items or approval of substitutions.
- I found no published Indian data on the conversion effect of "you saved ₹X" banners or of free-delivery progress bars.
- I did not verify current Flipkart or Amazon India "Save for later" or multi-seller cart behaviour this session.

## Checkout: steps, address, slots, pickup, notes, guest vs OTP sign-in

### Takeaway
Best practice is few form fields rather than few steps. Baymard finds checkouts average 11.3 fields across 5.1 steps, against an ideal of about 8 fields, and 18% abandon when forced to create an account. Indian apps meet this with phone-OTP sign-in plus saved addresses. Quick-commerce apps go further, with near "single-tap" checkout using a saved address and saved UPI.

### Cited Findings
- Average checkout in 2024: 5.1 steps (cart to review) and 11.3 form fields, down from 11.8 in 2021 and 12.7 in 2019. Most sites need only 8 fields. — [Baymard, June 2024](https://baymard.com/blog/checkout-flow-average-form-fields)
- Other Baymard findings:
  - 17% abandoned because checkout was too complex.
  - 84% of sites don't delay account creation to the confirmation step.
  - 75% don't hide "Address Line 2".
  - 89% use more than one name field.
  - In testing, guest users were reassured to learn they could create an account after checkout.
  - [Baymard](https://baymard.com/blog/checkout-flow-average-form-fields)
- Baymard estimates large sites could raise conversion by 35.26% by fixing checkout usability issues. — [Baymard](https://baymard.com/blog/cart-abandonment-rate)
- Step count matters less to checkout performance than the total number of form fields. — [Baymard (via search summary)](https://baymard.com/blog/checkout-flow-average-form-fields)
- Blinkit is described as having the "fastest single-tap checkout UI". Zepto uses quick-checkout buttons and custom billing sheets. These are unsourced claims. — [ProductGrowth.in](https://productgrowth.in/tools/compare/blinkit-vs-zepto-vs-instamart/)

### Inferences
- Unsourced general knowledge: Indian apps use phone number plus OTP (often auto-read via SMS Retriever on Android) instead of passwords. Addresses are captured with a map pin and "use current location", then flat or house number, floor, building, landmark, and an address label (Home, Work, Other). Big-basket-style slotted apps show day and time-slot chips. Quick-commerce apps show only an ETA, with no slot. Food apps add "delivery instructions" chips (e.g. "Don't ring bell", "Leave at door").
- For a local shop with known customers: (1) skip sign-in for repeat customers via a remembered phone number; (2) make "Pickup from shop" vs "Home delivery" the first choice, since pickup needs no address; (3) for delivery, a landmark text box is more reliable than a map pin in small towns; (4) add one free-text "Note to shop" (in Hindi or Hinglish, voice-friendly); (5) offer simple slots such as "Now", "Evening" or "Tomorrow morning" rather than 15-minute ETAs. Aim for fewer than about 4 fields for a repeat customer.

### Gaps
- I found no published Indian conversion data on OTP vs guest checkout, or on map-pin vs typed address.
- I did not verify BigBasket's current slotted delivery UI against its bb Now flow this session.

## Payment: UPI intent and collect, COD, pay-later, wallets, trust signals, khata/udhaar

### Takeaway
UPI intent (opening GPay, PhonePe or Paytm on the phone) is now the standard on Android. NPCI ended P2P collect requests on 1 Oct 2025 and is phasing out merchant collect on Android. Cash on delivery is still very large in Bharat: about 76% of Meesho's orders in FY25 were COD, and many "COD" orders are actually paid by UPI QR at the door. Khata apps (OkCredit, Khatabook) handle credit through WhatsApp or SMS reminders carrying a UPI link. I found no strong example of a customer-facing "what I owe" screen in a buyer app, which is a gap this product could fill.

### Cited Findings
- NPCI ended UPI P2P collect requests from 1 Oct 2025 (circular dated 29 July 2025). Merchant collect, used by Flipkart, Amazon, Swiggy and IRCTC, was not affected by that circular. — [YourStory](https://yourstory.com/2025/08/npci-to-ends-p2p-collect-requests-on-upi-by-october-amid-fraud-concerns); [Business Today](https://www.businesstoday.in/amp/personal-finance/banking/story/npci-to-tighten-upi-rules-peer-to-peer-collect-feature-to-end-in-october-489244-2025-08-13)
- NPCI ordered a phased deprecation of UPI Collect for P2M (merchant) payments:
  - Android: integrators should use UPI Intent.
  - Desktop: UPI QR replaces collect.
  - iOS: collect still allowed "until further notice".
  - I found no final NPCI deadline.
  - [Cashfree docs](https://www.cashfree.com/docs/payments/manage/payment-methods/upi-collect); [Business Standard, Mar 2025](https://www.business-standard.com/finance/news/upi-collect-call-transactions-phase-out-npci-fraud-125031800575_1.html)
- Meesho: over 76% of 1.59 billion orders shipped in FY25 were COD. Another source gives 72% for H1 FY26 and about 63% for April to June 2026, down from 88.71% in FY23, though those figures cover different cohorts. — [Whalesbook](https://www.whalesbook.com/news/English/consumer-products/Meeshos-IPO-Faces-Headwinds-as-Cash-on-Delivery-Dominates-Small-Town-Orders/68fa09c6b501b60a20d21674); [ClickPost](https://www.clickpost.ai/blog/cash-on-delivery-statistics-india)
- Only about 75.5% of Meesho COD orders are fulfilled, and Meesho's filing lists reliance on COD as a risk. — [Upstox](https://upstox.com/news/upstox-originals/investing/is-cash-on-delivery-quietly-costing-you-more/article-184260)
- Market-wide figures:
  - ET Prime (2024) estimated 60-65% of Indian e-commerce orders were COD.
  - For D2C in 2023-24, UPI handled about 40% of orders, while COD fell only from 46.5% to 45.6%. Many COD orders are actually paid by UPI QR at the doorstep.
  - The prepaid share rose to 41% in 2025, from 32%.
  - 52% of Tier-3 Diwali 2025 orders were COD.
  - [Upstox](https://upstox.com/news/upstox-originals/investing/is-cash-on-delivery-quietly-costing-you-more/article-184260); [YourStory Dec 2024](https://yourstory.com/2024/12/d2c-brands-cash-delivery-delivery); [Social Samosa](https://www.socialsamosa.com/report/prepaid-e-commerce-orders-rise-10958917); [ClickPost](https://www.clickpost.ai/blog/cash-on-delivery-statistics-india)
- Razorpay and Meesho have written about "cracking COD" for next-billion users, i.e. moving COD buyers to digital payment. — [Razorpay blog](https://razorpay.com/blog/cracking-the-cod-code-how-meesho-razorpay-are-solving-payments-for-the-next-billion-bharat-users/)
- 19% abandon because they don't trust a site with card details, and 9% because there aren't enough payment methods. — [Baymard](https://baymard.com/blog/cart-abandonment-rate)
- OkCredit (khata):
  - Reminders go out automatically over WhatsApp and SMS, with a UPI link or QR, payable via GPay, PhonePe, BHIM or Paytm.
  - A payment made from a reminder is entered against the customer's account automatically.
  - Customers get an SMS record of every entry, without installing anything.
  - [OkCredit reminders](https://okcredit.in/payment-reminder-app); [OkCredit home](https://okcredit.in/en/); [OkCredit vs Khatabook](https://okcredit.in/khatabook-alternative)
- OkCredit describes its model as "Record, Remind, Payments". — [OkCredit Medium](https://medium.com/okcredit/record-remind-and-payments-a-full-stack-model-that-ticks-all-the-right-boxes-for-merchants-7a465b01f418)
- Khatabook: reminders are sent per customer through WhatsApp, a manual flow according to a competing vendor's blog. A G2 reviewer mentions reminders, UPI receiving and payment requests, but said payment links expired after some time. — [RichAutomate (vendor)](https://richautomate.in/blog/khatabook-whatsapp-payment-reminders-india-2026); [G2](https://www.g2.com/products/khatabook/reviews)
- Vyapar also has a payment-reminder flow. — [Vyapar guide](https://vyaparapp.in/guides/how-to-send-payment-reminders-in-vyapar)
- WhatsApp Business payments in India:
  - The customer sends a cart from the catalogue, or the business creates an order.
  - The business must send an `order_details` message to start payment.
  - Payment runs via UPI intent (the merchant's VPA set up in WhatsApp Business Manager), a payment gateway (embedded Razorpay or PayU) or payment links.
  - Only interactive `order_status` messages update the order card. Plain text does not.
  - [Meta: UPI intent](https://developers.facebook.com/documentation/business-messaging/whatsapp/payments/payments-in/upi-intent); [Meta overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/payments/payments-in/overview); [Meta order details](https://developers.facebook.com/documentation/business-messaging/whatsapp/payments/payments-in/orderdetailstemplate); [Infobip](https://www.infobip.com/docs/whatsapp/whatsapp-payments/india.md)

### Inferences
- The payment choice for a local-shop app should be three large options in local language: "Cash / UPI at delivery or pickup", "Pay now by UPI" (intent to installed apps, with a QR fallback) and "Add to my khata". Card and netbanking are not needed for a kirana.
- The khata option should show the current balance before confirming (e.g. "Your khata: ₹1,240 due, this order +₹350 = ₹1,590"). The shop should be able to enable khata per customer and set a limit. The customer needs a "My khata" screen listing entries and payments, with a "Pay ₹X by UPI" button. OkCredit and Khatabook show this only through SMS or WhatsApp records, so an in-app ledger view is a differentiator.
- Trust signals that fit a local shop: the shop's own name, photo and phone; "pay after you see the items" for COD; a digital bill after delivery; and no hidden fees.
- Pay-later and wallets (Amazon Pay Later, Simpl, Swiggy Money) are platform features. Shop khata is the local equivalent of pay-later.

### Gaps
- I did not find NPCI's own UPI UX guidelines (e.g. a published intent-button layout spec). I did not fetch NPCI documents directly.
- I found no source showing a khata app with a customer-side login where the buyer sees their own ledger.
- I found no current data on pay-later or BNPL adoption among Indian grocery buyers.

## Order tracking: timeline, live map, ETA, notifications, shop-edited orders

### Takeaway
Big platforms show a status timeline plus a live rider map and ETA, with push notifications and (on iOS) Live Activities. Blinkit added "add items while the order is being packed" in Dec 2025. WhatsApp's order card can carry status updates. For a single shop without its own fleet, a simple 4-5 step timeline (Placed, Accepted, Packed or Ready for pickup, Out for delivery, Delivered) plus WhatsApp or SMS updates is enough. A live map is not needed.

### Cited Findings
- Swiggy shows real-time order status and ETA, with rider tracking on an interactive map. — [Swiggy App Store listing](https://apps.apple.com/app/id989540920)
- Swiggy's iOS Live Activities (reported 2023) show illustrated status steps such as "out for delivery", "delivery partner has reached the location" and "order delivered". The team chose illustrations over a progress bar or map in the Dynamic Island. — [The Tech Outlook](https://www.thetechoutlook.com/new-release/software-apps/while-ordering-food-on-swiggy-we-came-across-this-new-feature-allowing-to-track-order-status-on-ios-lock-screen/)
- Swiggy rolled out live tracking across its whole fleet around 2021 (an older report). — [Restaurant India](https://www.restaurantindia.in/news/Swiggy-bolsters-its-LIVE-order-tracking-facility-for-customers.n13141)
- Swiggy lets users place and track orders through ChatGPT and Gemini (2025-26 news). — [NewsX](https://www.newsx.com/tech-and-auto/groceries-food-via-chatgpt-and-gemini-now-swiggys-new-feature-allows-you-to-place-orders-track-deliveries-through-these-chatbots-154701)
- Blinkit (3 Dec 2025):
  - Customers can add items after ordering, but only while the order is still being packed.
  - No extra delivery fee and no separate minimum order.
  - The cutoff is roughly "within a few minutes", with no exact rule published.
  - [CIOL](https://www.ciol.com/news/blinkit-enables-last-minute-order-additions-at-no-extra-fee-10872275)
- Blinkit uses dynamic surge fees, with notices explaining the change. — [ProductGrowth.in](https://productgrowth.in/tools/compare/blinkit-vs-zepto-vs-instamart/)
- WhatsApp's order status page updates only through interactive `order_status` messages. Meta documents pending, captured and failed. A Razorpay guide lists new, pending, captured, canceled and failed. — [Meta docs](https://developers.facebook.com/documentation/business-messaging/whatsapp/payments/payments-in/orderdetailstemplate); [Razorpay 2026 guide](https://razorpay.com/blog/whatsapp-support-for-payment-gateways-the-complete-2026-merchant-playbook/)
- Shop-changed items (non-Indian benchmark): Instacart sends the substituted item for one-tap approval or a different pick, and Staples sends approve or decline notifications. — [Instacart](https://company.instacart.com/shopper-community/providing-a-more-straightforward-replacements-experience); [Staples](https://sameday.staples.com/help/section/2893565984/2735506968)
- ONDC buyer apps (Paytm, Magicpin) advertise in-app order tracking. A May 2025 report says more than half of ONDC users find the UI clunky, nearly a third report poor customer service, and Paytm quietly removed the ONDC shopping icon. — [Shiprocket](https://shiprocket.in/blog/top-ondc-apps-in-india); [Business Standard May 2025](https://www.business-standard.com/companies/news/ondc-ecommerce-failure-struggles-india-125050501101_1.html)

### Inferences
- For a local shop, the key extra state is "Shop updated your order" (an item swapped, a quantity changed, or a weight-based price such as 1.12 kg of tomatoes). It needs a clear diff view (old vs new, with a ₹ difference) and "Accept" / "Call shop" buttons before the order moves to Packed. This is a real need for kirana (loose items sold by weight) and for jewellery (price depends on weight and the gold rate). A timeout default such as "auto-accept if the difference is under ₹10" is a design option, not an observed pattern.
- Allowing additions while the status is "Placed" or "Accepted" (as Blinkit does) fits a shop where the owner packs himself.
- Notifications on patchy internet: send WhatsApp or SMS for the key states (accepted, ready or out for delivery, delivered with bill), and push for the rest.

### Gaps
- I could not confirm whether Instamart, Blinkit or Zepto show a distinct "Packed" step. I found no source with the exact current status labels.
- I found no Indian source on platforms asking customers to approve a price change after weighing.

## Post-order: history, invoices, reorder, ratings, returns, help

### Takeaway
"Buy again" and "Quick Reorder" from order history are standard (Flipkart's "Quick Reorder" adds a past item straight to the cart). GST invoices are downloadable on the big platforms, and a mismatch between the in-app bill and the invoice is a reported trust problem (Zepto). Post-order support in quick commerce is chat-first. Evidence on returns UX for local shops is thin.

### Cited Findings
- Flipkart Android "Quick Reorder": items are labelled "Frequently Bought" or "Quick Reorder", and the user taps "Quick Reorder" / "Buy Again" in My Orders to add to the cart. Frequent items can also be saved to the wishlist from order history. The article is undated. — [NewsBytes](https://www.newsbytesapp.com/news/science/flipkart-s-quick-reorder-just-made-shopping-10x-faster/story); [NewsBytes order history](https://www.newsbytesapp.com/news/science/leveraging-flipkart-s-order-history-for-re-purchases/story)
- Flipkart's FlipTrends 2025 described the grocery cart as one of its most consistent shopping habits. — [Tribune India](https://www.tribuneindia.com/news/business/fliptrends2025-gen-z-drives-scroll-led-discovery-tier-2-cities-lead-premiumisation-and-video-quick-commerce-become-indias-dominant-habits-2-2/)
- Zepto's in-app bill omitted a packaging charge that then appeared on the GST invoice. — [Inc42](https://inc42.com/features/zepto-swiggy-blinkit-dark-patterns-quick-commerce-boom/)
- 13% abandon because of an unsatisfactory returns policy. — [Baymard](https://baymard.com/blog/cart-abandonment-rate)
- BigBasket handles refund, return and exchange queries through customer service (email or in-app support). — [BigBasket T&C](https://www.bigbasket.com/terms-and-conditions/?nc=bt)
- ONDC: kirana stores lack standardisation, which contributes to returns. — [Business Standard](https://www.business-standard.com/companies/news/ondc-ecommerce-failure-struggles-india-125050501101_1.html)

### Inferences
- Order history for a local-shop app should be a list of cards (date, item count, total, payment mode such as Cash, UPI or Khata, and status), each with "Order again" and "View bill" buttons. The bill should be the same document the shop's billing system produces, so it always matches.
- Help should be "Call shop" or "WhatsApp shop" (a direct line to the owner) rather than a ticketing chatbot. That is a key advantage of a local shop over platforms.
- Ratings matter less for one known shop. A simple thumbs up or down per order, or an "issue with item" report linked to a refund or a khata credit, fits better.

### Gaps
- I did not verify Amazon India's current "Buy Again" tab or rating flows this session.
- I found no data on reorder share of orders for Indian grocery apps.

## Recurring and planned buying: monthly lists, subscriptions, buy-again shelves

### Takeaway
The evidence I found here is thin. Flipkart "Quick Reorder" and Amazon's historic Subscribe & Save and Pantry are the reference points. The monthly kirana list (rashan list) is a strong local habit that platforms only partly serve, which is an opportunity for a single-shop app.

### Cited Findings
- Amazon India's grocery line-up historically included Amazon Pantry, Amazon Now, Subscribe & Save and Super Value Day, with growth tied to repeat and Prime customers. This is a 2017 report, so outdated. — [Business Standard 2017](https://www.business-standard.com/article/companies/amazon-grocery-reaps-big-returns-with-150-growth-117050500977_1.html)
- Amazon said Amazon Now (quick commerce) is its fastest-growing business in India, with orders doubling every quarter (2025-26 reporting via search summary). — [Bain, How India Shops Online 2026](https://www.bain.com/insights/how-india-shops-online-2026/)
- Flipkart "Quick Reorder" and "Frequently Bought" labels. — [NewsBytes](https://www.newsbytesapp.com/news/science/flipkart-s-quick-reorder-just-made-shopping-10x-faster/story)
- Dunzo, the reference app for "anything from a local shop" delivery, went offline in January 2025. It entered insolvency (CIRP) in Aug 2025, and Reliance wrote off about $200M. — [Business Today](https://www.businesstoday.in/technology/news/story/dunzo-goes-offline-after-cofounder-kabeer-biswas-joins-flipkart-460763-2025-01-15); [Wikipedia](https://en.wikipedia.org/wiki/Dunzo); [Entrackr](https://entrackr.com/news/reliance-officially-writes-off-200-mn-investment-in-dunzo-9637264)
- JioMart on WhatsApp (2020-2022 launch, current status unconfirmed):
  - The user messaged a number and got a shopping link valid for 30 minutes.
  - Orders went to a nearby partner kirana.
  - At first, payment was cash at the kirana and there was no doorstep delivery. Later reports mention UPI via "Send Payment" in WhatsApp.
  - [The Quint](https://www.thequint.com/tech-and-auto/tech-news/jiomart-whatsapp-number-active-for-orders-heres-how-it-works); [Business Standard 2020](https://business-standard.com/article/companies/reliance-begins-using-whatsapp-for-grocery-deliveries-through-jiomart-120042700691_1.html); [Smartprix](https://www.smartprix.com/bytes/how-to-order-from-jiomart-through-whatsapp)

### Inferences
- A saved "My monthly list" that the customer edits once and resends each month, or which the shop prepares and the customer approves, fits kirana behaviour better than a subscription. A "buy again" shelf at the top of the shop page (the customer's own frequent items with steppers) is the cheapest high-value feature.
- Dunzo's failure suggests a fleet-based "anything from any shop" model is costly. A shop-owned delivery model (the owner or helper delivers nearby, or pickup) avoids that cost structure.
- The JioMart WhatsApp flow (chat, link to a web cart, kirana fulfils, pay cash or UPI) is the closest published analogue to this product's use case.

### Gaps
- I found no 2025-26 source on Amazon India Subscribe & Save, BigBasket "bb Daily" or "Smart Basket", or monthly-list features in Indian apps. These were not searched successfully this session.
- I found no published conversion or retention data for reorder or subscription features in India.
- I found no Medium or UX case studies on these flows with verifiable detail. The available teardowns (ProductGrowth.in, DEV Community) are low-rigour and unsourced.
