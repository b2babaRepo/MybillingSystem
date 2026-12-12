# Market practice: shop discovery, saved addresses and location capture for Indian kirana shops (as of 1 Nov 2026)

Source labels: [Official] = the company's or regulator's own page. [Secondary] = law firm, vendor, blog, listing or user report.
Verification limit: the MeitY Gazette PDF was not opened. Rule text comes from dpdpa.com, an unofficial reproduction. The JioMart and Blinkit privacy pages returned 403, and the Swiggy page returned no policy text. No app was tested hands-on.

## How do JioMart, Blinkit, Dukaan, Swiggy Instamart, Justdial and ONDC handle location permission, saved addresses, categories and search by phone?

### Takeaway
The evidence supports location-first discovery with a manual fallback, and a phone/OTP-then-address checkout. Permission screens were not verified for any app. Published evidence on search by shop phone number is thin: no source confirms a phone-number search box in these apps.

### Cited Findings
- JioMart: its policy lists name, date of birth, saved addresses, phone numbers, email and contact preferences, and says data may be combined to improve products and advertising. The excerpt seen did not describe a location prompt or map pin. — [JioMart privacy policy, search excerpt only; direct fetch 403](https://www.jiomart.com/page/privacy-policy) [Official]
- JioMart: one user reported that delivery options differed by account for the same home address. Anecdote only. — [DesiDime](https://www.desidime.com/discussions/jiomart-seems-to-have-partially-2128722) [Secondary]
- Blinkit: the App Store label lists Location, Contact Info, Search History and others as possibly linked to identity. — [App Store](https://apps.apple.com/us/app/blinkit-grocery-in-10-minutes/id960335206?l=en) [Official listing]
- Blinkit: a user reports that the location can be picked manually when the area is not served; the store page shows a not-serviceable message. — [DesiDime](https://www.desidime.com/discussions/anyone-tried-quickv) [Secondary]; [App Store](https://apps.apple.com/us/app/blinkit-grocery-in-10-minutes/id960335206?l=en)
- Swiggy Instamart: a third-party write-up describes a select-location API that maps a coordinate to the dark store (pod) serving it. Reverse-engineered, not Swiggy documentation. — [Mapping India's Hidden 10-Minute Grocery Warehouses](https://rss.boorghani.com/?p=400161) [Secondary]
- Dukaan: the model is link-based, not nearby search. Merchants get a store link and share store or product links on WhatsApp. — [Cafebazaar listing](https://cafebazaar.ir/app/com.dukaan.app); [AppGoblin](https://appgoblin.info/apps/1560859298) [Secondary]
- Dukaan: the buyer logs in with a mobile number, enters an address, picks a payment mode and orders; updates arrive by SMS. — [Dukaan Help](https://dukaan.help.center/article/5168-how-to-buy-products-from-dukaan) [Official]
- Dukaan: manual order fields are name, mobile, address, locality, landmark, city, pincode and state. — [Dukaan Help](https://dukaan.help.center/article/5021-how-to-create-orders-manually) [Official]
- Justdial: it has offered voice/SMS search through 88888-88888 (the customer phones in; this is not lookup of a shop by its number). — [BSE filing](https://bseindia.com/xml-data/corpfiling/AttachHis/51515ca1-692c-420d-b0e9-bf1105a79eba.pdf) [Official filing; date not checked]
- Justdial: listings carry address, phone, reviews, photos and maps; a "verified" flag is described only by a scraper vendor. — [Overview](https://yespress.io/justdial.md); [Apify](https://apify.com/themineworks/justdial-business) [Secondary]
- ONDC: a buyer app takes location before search and sends the pincode as the context area code; the gateway forwards to seller apps registered for that location. A 5 km radius is an example, not a confirmed rule. — [DevGenius blog](https://blog.devgenius.io/my-understanding-of-ondc-part-1-6db93ce83fec) [Secondary]
- ONDC: the serviceability construct lets a buyer app show only stores able to fulfil for that location at that time. — [ONDC wiki](https://ondc-issue-logging-cohort1.atlassian.net/wiki/x/BAAGB) [Official-adjacent]
- ONDC: logistics checks use pickup and delivery pincodes in fulfilment `area_code` fields. — [ONDC draft spec](https://github.com/Open-network-for-digital-commerce/ONDC-Protocol-Specs/blob/master/protocol-specifications/docs/draft/Harmonizing%20statuses%20in%20cascaded%20retail%20%26%20logistics%20transaction.md) [Official draft]

### Inferences
- For Grocery Khata: support three entries to a shop. These are nearby (location), search by area/pincode/name, and direct shop link or phone. The Dukaan link model suits existing kirana customers; the Instamart model needs dense supply, which a new app will not have in Jaipur.
- Let each shop declare a serviceability area (ONDC-style), so that "nearby" means "will serve you", not just distance.
- Search by exact phone number is a reasonable product choice but is not shown as market practice here. It also reveals whether a number belongs to a shop, so limit it to published shop numbers.
- Use Dukaan's address fields plus a landmark and a map pin.

### Gaps
- Exact permission timing, saved-address labels (Home/Work) and map-pin screens for all apps: needs a hands-on test on a phone.
- Category taxonomies for JioMart, Blinkit and Instamart were not found.
- Current Swiggy, Blinkit and JioMart policy text was unavailable.
- The official ONDC retail API contract on SwaggerHub was not opened.
- Whether Justdial supports reverse lookup by a business's number: unconfirmed.

## Map and geocoding options and pricing in India; browser geolocation accuracy on cheap phones; pin-drop practice

### Takeaway
Google's India SKUs have a generous free cap (checked 1 Nov 2026), enough for a pilot. Public OSM servers are unsuitable as a production dependency. Mappls prices are not public. Treat GPS only as a starting point and have the user confirm a pin.

### Cited Findings
Google prices below are in USD, taken from the page last updated 30 Oct 2026, read 1 Nov 2026. The page says "effective August 1, 2024"; [Google's India page](https://mapsplatform.google.com/india) mentions updates effective 1 Mar 2025, so the dates conflict. Search excerpts say billing is charged in INR. — [Google India pricing](https://developers.google.com/maps/billing-and-pricing/pricing-india) [Official]

| SKU (India) | Free per month | First paid tier, per 1,000 |
|---|---|---|
| Dynamic Maps | 70,000 | $2.10 |
| Static Maps | 70,000 | $0.60 |
| Geocoding | 70,000 | $1.50 |
| Autocomplete Requests | 70,000 | $0.85 |
| Place Details Essentials | 70,000 | $1.50 |
| Text Search Pro | 35,000 | $9.60 |
| Nearby Search Pro | 35,000 | $9.60 |

- Reverse Geocoding has no separate row on the page. — [Google India pricing](https://developers.google.com/maps/billing-and-pricing/pricing-india) [Official]
- Mappls: the API page lists 23+ map and 10+ search APIs, with "Start for free" and "Contact us" but no prices, as read 1 Nov 2026. — [Mappls](https://about.mappls.com/api/) [Official]
- Mappls free key without a card: from an unofficial package listing only. — [Socket](https://socket.dev/npm/package/mappls-mcp) [Secondary]
- Nominatim public server: 1 request/second absolute maximum across all users; identifying User-Agent or Referer; attribution; caching. Client-side autocomplete is banned, as are bulk grids. Access can be withdrawn, and the app must be switchable off at OSMF's request without a software update. Larger needs should use a commercial provider or self-hosting. — [OSMF policy](https://operations.osmfoundation.org/policies/nominatim/) [Official]
- OSM data is ODbL with share-alike. — [OSMF policy](https://operations.osmfoundation.org/policies/nominatim/) [Official]
- OSM tiles: visible attribution, valid Referer, cache at least 7 days if headers cannot be read; no bulk download, prefetch or offline use. Commercial services are warned that access may be withdrawn at any time. — [OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/) [Official]
- DIGIPIN: a 10-character code for a roughly 4 m by 4 m cell, derived from latitude and longitude; open-source code from India Post. Launched 27 May 2025 (secondary). — [India Post GitHub](https://github.com/INDIAPOST-gov/digipin) [Official]; [S.S. Rana](https://ssrana.in/articles/the-department-of-post-has-launched-digipin-for-accurate-location-based-addressing/) [Secondary]
- `coords.accuracy` is in metres at 95% confidence. — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/GeolocationCoordinates/accuracy)
- `enableHighAccuracy` defaults to false; `timeout` defaults to Infinity; `maximumAge` to 0. HTTPS and user permission are required. — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition)
- GPS works in open sky but may give nothing deep indoors, where Wi-Fi or cell does better (2014 post, dated). — [W3C list](https://lists.w3.org/Archives/Public/public-geolocation/2014Aug/0007.html) [Secondary]
- One vendor reports errors around 1,000 m on Android browsers with Wi-Fi off. — [Store Locator Widgets](https://www.storelocatorwidgets.com/blogpost/20453/Everything_you_ever_wanted_to_know_about_HTML5_Geolocation_Accuracy) [Secondary, vendor]
- Android's Location Accuracy setting helps indoors, using Wi-Fi and network signals. — [Engadget](https://engadget.com/2281478/how-to-improve-android-phone-location-accuracy/) [Secondary]

### Inferences
- Suggested stack: Google Dynamic Maps or Static Maps with Geocoding on a low-volume pilot, with a billing alert. Store your own coordinates in the shop table and compute "nearby" in your own database, so that each customer search avoids a $9.60-per-1,000 Nearby Search call.
- A self-hosted or commercial OSM stack is the fallback if costs grow. Get a Mappls quote before deciding.
- Pin flow: call with `enableHighAccuracy: true` and a timeout near 10 seconds; centre a draggable map; show "move the pin to your shop door"; if accuracy is above about 50 m, ask for an area search instead (threshold is a suggested starting value, untested).
- Save the accuracy value and whether the pin was confirmed by hand. Keep the typed address and landmark as the primary delivery text.
- Store a DIGIPIN as an optional extra; it is cheap to compute, but adoption in delivery practice was not established.

### Gaps
- No India-specific measurement of pin error on cheap phones was found. Run a field test in Jaipur on 2-3 low-cost Androids, indoors and at the door, with Wi-Fi on and off.
- Mappls pricing needs a sales quote.
- Geocoding quality in Jaipur lanes across Google, Mappls and OSM: no benchmark found.
- Google terms on storing coordinates or using Google geocodes on non-Google maps were not reviewed. Check these before caching.
- Whether Google's India free cap applies per SKU and the INR conversion rate: confirm in the billing console.

## DPDP Act and Rules: consent, notice, retention and timelines for location, address and phone data

### Takeaway
The main duties (notice, security, breach, retention) start around 13-14 May 2027, unless a shortening amendment has been notified; none was found. Build to them now: itemised standalone notice, easy withdrawal, one-year logs, and a breach process. This is not legal advice.

### Cited Findings
- Rules notified 13 Nov 2025 as G.S.R. 846(E). — [Mondaq](https://www.mondaq.com/india/data-protection/1708164/digital-personal-data-protection-rules-2025-notified) [Secondary]
- Phasing: Rules 1, 2 and 17-21 immediately; Rule 4 after a year; Rules 3, 5-16, 22 and 23 after 18 months. — [TeamLease](https://teamleaseregtech.com/updates/article/49356/digital-personal-data-protection-rules-2025/) [Secondary]
- Sources differ by a day on the dates: 13 May 2027 per [Mynd wiki](https://dpdp.myndsolution.com/wiki/rules/rule-8-time-period-for-specified-purpose-to-be-deemed-as-no-longer/) and 14 May 2027 per [Mondaq](https://www.mondaq.com/india/data-protection/1773554/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs). [Secondary]
- MeitY considered cutting 18 months to 12. — [GoTrust, Feb 2026](https://www.gotrust.tech/newsletter/meity-may-cut-dpdp-compliance-timeline-from-18-to-12-months) [Secondary]
- Another report describes a narrower cut for Significant Data Fiduciaries, conflicting with the above. — [Mondaq](https://www.mondaq.com/india/data-protection/1773554/meity-plans-to-cut-short-dpdp-compliance-timeline-and-notify-cross-border-restrictions-for-sdfs) [Secondary]
- Rule 3 notice: understandable on its own; plain language; itemised personal data; specified purpose and description of goods or services; link and means to withdraw (about as easy as giving consent), exercise rights and complain to the Board. — [Rule 3](https://dpdpa.com/dpdparules/rule3.html) [Secondary reproduction]
- Rule 6: encryption, masking or similar; access control; logs and review; backups; one-year log and personal data retention unless another law differs; processor contract clauses. — [Rule 6](https://dpdpa.com/dpdparules/rule6.html) [Secondary reproduction]
- Rule 7: tell affected users without delay through account or registered channel; tell the Board without delay, and give details within 72 hours of becoming aware (extendable on written request). — [Rule 7](https://dpdpa.com/dpdparules/rule7.html) [Secondary reproduction]
- Rule 8: scheduled classes must erase inactive users' data after the Third Schedule period, with 48 hours' prior notice. Separately, a fiduciary keeps personal data, traffic data and logs at least one year from processing, even after account deletion in the e-book illustration. — [Rule 8](https://dpdpa.com/dpdparules/rule8.html) [Secondary reproduction]
- KPMG cites three years for certain e-commerce, social media and gaming entities. — [KPMG](https://assets.kpmg.com/content/dam/kpmgsites/in/pdf/2025/11/dpdp-rules-2025-guidance-to-dpdp-act-implementation.pdf) [Secondary]
- Data Protection Board: applications for Chairperson and members invited in May 2026; a working Board was not confirmed. — [search summary of MeitY circular, via Mondaq coverage](https://www.mondaq.com/dpdp-act-and-rules-2025-the-2026-compliance-milestones-businesses-cant-afford-to-miss/1830402) [Secondary]

### Inferences
- Treat location, address and phone as personal data. Example notice items: "phone: login and order updates; delivery address: delivery by the shop you choose; pin: show nearby shops".
- Ask for location only when the user taps "Find shops near me", and do not store a browsing position unless the user saves it. Search without saving serves the purpose with less data.
- Separate two data sets: a shop's public listing address (business data, though a home-run kirana's address and owner's phone may be personal) and a customer's saved addresses. Get the shop owner's explicit consent before publishing.
- On delete: remove the address from the live profile, and hold a restricted copy and logs for one year. Avoid promising "deleted instantly".
- Offer the notice in Hindi and English. The Act's language option was not verified here.

### Gaps
- The official Gazette text, Third Schedule thresholds and classes, and the Act's sections on consent, withdrawal and purpose-based erasure were not read directly. A small app may fall outside the Third Schedule, but this is unverified.
- Amendment status at 1 Nov 2026: none found, but the MeitY Gazette was not checked. Have counsel confirm.
- Rule 6's and Rule 8(3)'s one-year wording interaction needs a lawyer's reading.

## Shop photo verification practice and image size handling on slow networks

### Takeaway
Indian practice pairs a live, geotagged, timestamped shop-front photo with name/GST or Udyam checks, and falls back to video or field checks. For a kirana app, use a photo plus simple review. No official size standard was found, so sizes below are suggestions.

### Cited Findings
- HyperVerge checks shop category, name and address from one shop-front image, alongside OCR of Shop and Establishment, Udyam and GST certificates. — [HyperVerge](https://hyperverge.co/in/integrations-marketplace/know-your-business-api/) [Secondary, vendor]
- AuthBridge field verification covers address existence, ownership, line of business, live image capture, geotag, timestamp, and digital or video fallback. — [AuthBridge](https://authbridge.com/?p=81147) [Secondary, vendor]
- Salescode: GSTIN and PAN checked against the government portal, plus a geotagged store photo captured on site. — [Salescode](https://experience.salescode.ai/es/ai-native-new-outlets) [Secondary, vendor]
- PhonePe P2P merchant onboarding: agent enters the address, sends a passcode to the merchant's phone and scans the store QR. No shop-photo step in this guide. — [PhonePe](https://cms.phonepe.com/en/ace/onboarding/how-do-i-onboard-p2p-merchant) [Official]
- Set `width` and `height` on images; do not lazy-load images in the first viewport; use `fetchpriority="high"` for key images. Chrome's lazy-load threshold on 3G or slower is 2500 px. — [web.dev](https://web.dev/articles/browser-level-image-lazy-loading) [Official]
- Use `srcset` and `sizes` for responsive images. — [Hoverify](https://tryhoverify.com/blog/performance-first-responsive-images/) [Secondary]
- The Network Information API can adapt quality, but support is limited. — [GreatFrontEnd](https://greatfrontend.com/blog/image-performance-techniques) [Secondary]
- In one vendor example, the same image was 72 KB as WebP and 43 KB as AVIF; not a benchmark. — [ImageKit](https://imagekit.io/guides/image-optimization/) [Secondary, vendor; page attribution from search summary not rechecked]

### Inferences
- Tiered badge: phone OTP verified; shop photo reviewed; document checked (GST or Udyam) only where the owner offers it. Label this as what was checked, not as a guarantee.
- Capture from the camera where possible. Record server time and pin distance from the shop pin. Browser-supplied values can be faked, so treat them as signals and sample-review by a human.
- Suggested image handling (untested): resize on the device to about 1280 px longest edge and WebP/JPEG quality near 0.7 (target under about 200 KB) before upload; generate 200-400 px thumbnails on the server; show list cards with thumbnails; retry uploads and allow saving without the photo, with a later prompt.
- Strip EXIF on public copies, since it can hold exact location and device data. Avoid people's faces and customers in shop photos.

### Gaps
- No primary documentation found for Google, Blinkit, JioMart or ONDC seller photo rules.
- No India-specific evidence on the best upload size or on failure rates on 2G/3G; test on throttled connections.
- Whether a fake-photo problem exists at kirana scale: no data found.
