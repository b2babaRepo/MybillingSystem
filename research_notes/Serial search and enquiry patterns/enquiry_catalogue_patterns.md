# Enquiry-based ("price on request") catalogue patterns for a small Indian farm-machinery dealer

## How do the major platforms present price-on-request items (button wording, form fields, post-submit)?

### Takeaway
Indian tractor portals and B2B marketplaces never hide the product. They show it with an indicative or "on-road price" and offer several soft calls to action ("Get On Road Price", "Talk to Dealer", "Get Best Price", "Book Now"). The form asks for little: mobile number, plus location down to district, tehsil or village. Phone/OTP is the identity step. Global tools (Shopify quote apps, GBP products) offer the same thing as a toggle that replaces the price and buy button with a quote button.

### Cited Findings
- TractorJunction model page (Farmtrac 45) uses these CTAs: "Get On Road Price", "Get More Info", "Check EMI Offers", "Check Tractor Price", "Talk to Dealer", "Book Now", "Check Offers", "Calculate EMI" — [TractorJunction Farmtrac 45](https://www.tractorjunction.com/farmtrac-tractor/45/)
- TractorJunction's "Check offer on New Tractors" popup asks for location only through cascading dropdowns (State > District > Tehsil > Village), with consent text "By proceeding, you confirm and agree to Terms and Conditions and Privacy Policy" — [TractorJunction Farmtrac 45](https://www.tractorjunction.com/farmtrac-tractor/45/)
- TractorJunction's on-road-price page says the user fills an enquiry form to get pricing and a dealer handles them personally. Model pages note the price varies by dealer, location and registration — [TractorJunction on-road price](https://www.tractorjunction.com/on-road-price)
- A competitor portal (TractorGyan) shows an "Enter OTP to see tractor price" step next to an "Enquiry Form", so price is revealed only after the phone is verified — [tractorgyan.com](https://tractorgyan.com/tractorjunction?page=21) (weak evidence: third-party page, flow not confirmed on TractorJunction itself)
- KhetiGaadi uses "Get Tractor Price" as its main label and tells farmers to "do an enquiry" for price. It also offers latest price or a "new demo on request", plus district-wise dealer lists (10,000+ dealers claimed) — [KhetiGaadi](https://khetigaadi.com); [KhetiGaadi dealers](https://khetigaadi.com/tractor-dealers/en)
- IndiaMART product pages carry a "Get Best Price" button. A chat-style requirement form also opens from a blue tab at the bottom right of product detail pages — [IndiaMART help: requirement through chat](https://help.indiamart.com/knowledge-base/now-you-can-provide-your-requirement-through-chat)
- The IndiaMART "Get Best Price" popup asks for mobile number and email — [IndiaMART seller page](https://m.indiamart.com/otpayindia/videos.html). Mobile verification is done with an OTP pop-up ("Verify your Mobile Number"), and buyer login is phone + OTP — [IndiaMART help: verify mobile](https://help.indiamart.com/knowledge-base/verify-mobile-number); [IndiaMART buyer login](https://buyer.indiamart.com/login)
- JustDial enquiries are usually shared with several businesses in the same category and area. Lead fields: name, mobile, category, city, time, and sometimes area or a requirement note — [richautomate (vendor blog)](https://richautomate.in/blog/justdial-leads-whatsapp-auto-reply-india-2026). Both customer and business receive an SMS about the enquiry — [afaqs (older)](https://www.afaqs.com/news/story/38908_Justdial-Riding-the-change)
- Shopify has many "Request a Quote / Hide Price" apps. They replace Add to Cart with a Request Quote button for chosen products, collections, tags or the whole store. Some create a Draft Order from the quote (Price Hider), and some support rounds of negotiation (DQLab) — [Price Hider](https://apps.shopify.com/price-hider); [SA Request a Quote](https://apps.shopify.com/request-for-quote); [DQLab](https://apps.shopify.com/dlab-request-quote-hide-price)
- Google Business Profile products: price is optional (fixed, range, or blank). The optional CTA is one of "Order online", "Buy", "Learn more", "Get offer"; Call uses the profile number. Sources conflict on whether Call is chosen or added automatically — [Podium](https://www.podium.com/article/google-business-profile-products); [Search Engine Land guide](https://searchengineland.com/guide/google-business-profile-products)
- WhatsApp Business catalogue can hide whole items or the whole catalogue. No official per-item "hide price" option was found. The usual workaround (for example a Magento plugin) hides the price and opens WhatsApp with "price request for <product>" pre-filled — [WhatsApp Business catalog](https://whatsappbusiness.com/resources/resource-library/whatsapp-business-app-resources/whatsapp-business-catalog); [Meta commerce settings](https://developers.facebook.com/documentation/business-messaging/whatsapp/catalogs/set-commerce-settings/); [Adobe Commerce WhatsApp price request](https://commercemarketplace.adobe.com/sunrise-softlabs-module-whatsapp-price-request.html)

### Inferences
- Wording that fits Indian farm buyers: "Get On Road Price" / "Get Best Price" (main), "Talk to Dealer" / "Call" (secondary), "Book Demo" (for implements and harvesters). "Request a quote" is Western B2B language and less common on Indian agri portals.
- Minimum viable form: name, mobile, village/tehsil (or pincode), and the product, auto-filled from the page. Optional: "tractor HP you own" for implements, quantity, a "buy in how many days" timeframe. No portal studied asked for many more fields.

### Gaps
- Could not confirm the exact field list or the after-submit screen ("dealer will call you within X hours") on TractorJunction, KhetiGaadi or TractorGuru: the live pages render forms in JavaScript. TractorGuru was not reached.
- Did not find a JustDial "Best Deal" form specification or a Dukaan price-on-request feature.

## Where is the enquiry button placed (per card, sticky bar, shop-wide button)?

### Takeaway
Leaders use all three at once: a CTA on every product card and product page, a persistent floating or sticky element (IndiaMART's bottom-right chat tab), and general dealer contact (Talk to Dealer, dealer locator, call button) that works without any specific product.

### Cited Findings
- IndiaMART puts a persistent chat requirement tab at the bottom right of product pages, in addition to the per-product "Get Best Price" — [IndiaMART help](https://help.indiamart.com/knowledge-base/now-you-can-provide-your-requirement-through-chat)
- TractorJunction repeats price/offer CTAs throughout one model page, and "Talk to Dealer" appears per listed dealer — [TractorJunction Farmtrac 45](https://www.tractorjunction.com/farmtrac-tractor/45/)
- Shopify quote apps can apply the quote button store-wide or per collection or tag — [Price Hider](https://apps.shopify.com/price-hider)
- GBP's Call action is tied to the profile, not to a product — [Search Engine Land guide](https://searchengineland.com/guide/google-business-profile-products)

### Inferences
- For a small dealer: (1) a "Get price" button on each card, (2) a sticky bottom bar on mobile with [Call] [WhatsApp] [Send enquiry], (3) a shop-level "Tell us what you need" enquiry that does not need a product, which also covers items not listed.

### Gaps
- No measured data (CTR or conversion) comparing sticky bars with per-card buttons in Indian agri contexts.

## Spam and fake-lead protection, and consent for WhatsApp follow-up

### Takeaway
Indian platforms rely on phone OTP (IndiaMART, OTP-to-see-price on tractor portals) plus a one-line "By proceeding you agree to T&C and Privacy Policy" consent. I found no explicit separate WhatsApp opt-in checkbox on these portals.

### Cited Findings
- IndiaMART uses OTP mobile verification and OTP login — [IndiaMART verify mobile](https://help.indiamart.com/knowledge-base/verify-mobile-number)
- OTP to unlock price on a tractor portal — [tractorgyan.com](https://tractorgyan.com/tractorjunction?page=21)
- TractorJunction consent line under its form — [TractorJunction](https://www.tractorjunction.com/farmtrac-tractor/45/)
- JustDial leads go to several sellers, so speed of reply decides who wins — [LeadSquared](https://www.leadsquared.com/learn/marketing/justdial-leads/)

### Inferences
- A small shop can skip OTP at first (SMS costs money and adds friction). Cheaper protections: a per-phone/IP rate limit, a honeypot field, 10-digit Indian mobile validation, and dedupe of the same phone + product within 24h. OTP can be added later if spam appears.
- Add a pre-ticked or explicit line: "Dealer may contact you on call/WhatsApp about this enquiry". WhatsApp Business Platform rules require opt-in for business-initiated messages. That was not verified in this session, so check Meta's policy.

### Gaps
- No public data found on fake-lead rates or on rate limits these portals use.

## Pre-filled WhatsApp message vs in-app form: what do small Indian sellers prefer?

### Takeaway
Small Indian sellers run on WhatsApp: catalogues are shared on it and orders taken in chat. The official wa.me link supports a pre-filled message. The best pattern is to offer both: a WhatsApp button for speed and a short form that records the lead, which the dealer can still follow up on WhatsApp.

### Cited Findings
- Official format: `https://wa.me/<number-in-international-digits>?text=<url-encoded message>`; `https://wa.me/?text=` lets the user pick a contact — [WhatsApp Help: click to chat](https://whatsapp.com/faq/en/general/26000030)
- The pre-filled text only fills the composer, and the user can edit it before pressing Send. A plain `?text=` link cannot be changed once published — [Bird explainer](https://bird.com/explained/whatsapp/what-is-a-whatsapp-click-to-chat-link)
- Lakhs of Indian MSMEs used WhatsApp to share catalogues, take orders and talk to customers; Dukaan was built around WhatsApp catalogue sharing and order receipts — [Dukaan App Store](https://apps.apple.com/app/id1560859298); [YourStory on Dukaan](https://yourstory.com/2021/06/product-roadmap-ecommerce-enablement-platform-saas-startup-dukaan/amp)
- Small sellers post products daily in WhatsApp groups and collect payment by cash or bank transfer — [Shiprocket](https://www.shiprocket.in/blog/whatsapp-selling-online-india-tips)
- Dukaan later moved upmarket; its founder said WhatsApp "may be okay" for home businesses but bigger sellers need more — [Inc42](https://inc42.com/?p=277259)

### Inferences
- Example message: "Namaste, I'm interested in Mahindra 575 DI (₹ price on request) — <shop link>/p/123. Please share best price. — <name>, <village>". Localise it in Hindi/Gujarati.
- A WhatsApp-only flow leaves the shop with no record of the lead. Logging a click event or using a light form first keeps a record for follow-up.

### Gaps
- No survey data quantifying form vs WhatsApp preference among Indian dealers.

## What shows when a store has no products yet?

### Takeaway
Empty-state guidance agrees: explain why the store is empty, keep a positive tone, and always offer one clear next action. For a shop page, that means "Catalogue coming soon — tell us what you need" with Call, WhatsApp and Enquiry buttons and the shop's brands, address and hours.

### Cited Findings
- An empty state needs a next step, otherwise it is cosmetic. Keep actions few — [Toptal](https://www.toptal.com/designers/ux/empty-state-ux-design)
- Explain why it is empty and what to do; keep illustrations simple — [Vendasta](https://www.vendasta.com/blog/user-experience-empty-state-best-practices/)
- An empty state should never feel empty or negative; leave room for longer translations — [SAP Fiori](https://www.sap.com/design-system/fiori-design-web/v1-136/foundations/best-practices/global-patterns/designing-for-empty-states)
- Short, scannable title — [Atlassian](https://atlassian.design/content/designing-messages/empty-state)
- GBP products can have no price, and the profile Call button is always present — [Search Engine Land](https://searchengineland.com/guide/google-business-profile-products)

### Inferences
- Zero-item store page pattern: shop header (name, brands dealt, e.g. "Authorised Mahindra/Sonalika dealer"), "Our catalogue is being added. Tell us which machine you need and we'll send the best price", a free-text enquiry (what machine, HP, village, phone), and a sticky Call/WhatsApp bar. Categories (tractors, rotavators, harvesters, spares) can work as quick-pick chips even with no items listed.

### Gaps
- No Indian-platform example of an empty dealer storefront was found. NN/g's own empty-state article was not retrieved, so the guidance above comes from secondary sources.
