# Customer profile/account area, language and "Bharat" UX in leading Indian consumer apps (2025-2026)

Research date: 21 Nov 2026. Several company sites (meesho.io, meesho.com, yourstory.com) returned HTTP 403 to automated fetches, so some claims rely on search snippets or secondary press. Most published vernacular numbers are from 2019-2022 and are marked as dated.

## Profile/account screen: what items appear, in what order, and how it is laid out

### Takeaway
Public, citable documentation of the exact profile-screen order in Flipkart, Amazon, Meesho, Blinkit, Zepto, Swiggy, PhonePe and Paytm is very thin. What can be sourced: Flipkart moved "My Orders" inside an "Account" tab in the bottom bar (Home / Categories / Notifications / Account / Cart), wallet/points balances (SuperCoins, Swiggy Money, Zepto Pass) sit in the account area, and Amazon makes "account management" and "order tracking" fully available in the chosen Indian language. Precise item order for each app has to be confirmed by looking at the apps directly.

### Cited Findings
- Flipkart removed its hamburger menu. My Orders now sits inside My Account in the bottom navigation bar. Date unclear, and coverage may be from 2022. — [Digit](https://www.digit.in/news/apps/flipkart-app-gets-a-new-design-tweak-here-are-the-changes-for-the-users-63815.html); [India TV (2022 URL)](https://www.indiatvnews.com/technology/news/flipkart-app-update-for-android-and-ios-users-know-all-about-the-new-features-2022-05-26-779586)
- Flipkart's bottom bar is reported as Home, Categories, Notifications, Account and Cart. — [Beebom](https://beebom.com/flipkart-app-design-revamped)
- Flipkart users check their SuperCoin balance under "My Account", in the SuperCoins tab. — [Flipkart Plus T&C](https://www.flipkart.com/pages/plus-program-tnc)
- SuperCoins: the new structure applies from 1 May 2025, and coins expire 6 months after they are credited. — [Flipkart SuperCoin FAQ](https://www.flipkart.com/pages/supercoins-faq?param=7012); [SuperCoins T&C](https://www.flipkart.com/pages/supercoins-tnc)
- At Flipkart Tech Day (Sept 2025), Flipkart showed a redesigned order-details page with cleaner shipment visibility. — [The Week / PTI, Sep 2025](https://www.theweek.in/wire-updates/business/2025/09/03/dcm29-vinfast.html); [Tribune](https://www.tribuneindia.com/news/business/building-for-billions-flipkart-unveils-the-tech-powering-next-gen-shopping)
- Shopsy (Flipkart, May 2026) has login rewards in SuperCoins, daily-streak rewards, a quiz-style onboarding that personalises offers in the first session, and SuperCoins redeemable on purchases. The page does not describe profile settings. — [Flipkart Stories, 25 May 2026](https://stories.flipkart.com/announcement/shopsy-evolves-into-an-ai-native-engagement-led-commerce-platform-built-for-gen-z-and-bharat-s-next-100-million-shoppers)
- On Amazon.in, the chosen Indian language covers the whole experience: deals, checkout, product details, **account management and order tracking**. The language choice is saved for future visits. — [Amazon India press release, Sep 2021](https://press.aboutamazon.com/in/2021/9/amazon-in-expands-regional-language-offering-with-marathi-bengali-will-soon-launch-voice-shopping-in-hindi)
- Swiggy Instamart uses the Swiggy Money wallet and Swiggy One loyalty points at checkout. Blinkit uses a saved-UPI intent flow. — [ProductGrowth teardown](https://productgrowth.in/tools/compare/blinkit-vs-zepto-vs-instamart/)
- Zepto has a membership called Zepto Pass (delivery benefits and loyalty) and gamified loyalty points. — [Zepto teardown, Prodlab](https://prodlab.substack.com/p/zepto-improving-grocery-delivery)
- Zepto's "free cash" was reported as perpetually "unavailable due to high demand". After regulatory pressure Zepto made free delivery apply automatically, where users previously had to opt in. Wallet and benefit displays in the account area are under dark-pattern scrutiny. — [Inc42](https://inc42.com/features/zepto-swiggy-blinkit-dark-patterns-quick-commerce-boom/); [Angel One](https://www.angelone.in/news/startups/zepto-removes-dark-patterns-from-app-following-regulatory-pressure)
- Blinkit users open a "Help" section for support after delivery. Zepto's in-app complaint system handles refunds and wrong or damaged items. — [Prodlab Blinkit teardown](https://prodlab.substack.com/p/blinkit-product-teardown-deconstructing); [Inc42](https://inc42.com/?p=561270)
- Swiggy Minis (2024) lets customers see their past orders and **favourite shops**. — [TechCrunch, Jul 2024](https://techcrunch.com/2024/07/22/indias-swiggy-turns-its-minis-service-for-small-businesses-into-a-link-in-bio-landing-page)
- Regulatory context for account and settings: the DPDP framework requires consent notices to be plain-language and self-contained, with opt-in and opt-out equally prominent. Withdrawing consent is expected to be as easy as giving it. Reports say inactive-user data must be deleted after 3 years, and registered "consent managers" will offer a single consent dashboard. — [exchange4media](https://www.exchange4media.com/digital-news/era-of-dark-patterns-ends-dpdp-2025-forces-a-rethink-of-ux-consent-and-digital-trust-149625.html); [Mint via Magzter](https://www.magzter.com/en/stories/newspaper/Mint-New-Delhi/DATA-RULES-TO-TIGHTEN-SCREWS-ON-ECOMM-DARK-PATTERN-FOOD-APPS)
- Under the CCPA Dark Patterns Guidelines 2023 and the E-Commerce (Amendment) Rules 2026, e-commerce entities must run a yearly self-audit and display a "no dark patterns" certificate. LocalCircles checked 26 platforms that had declared themselves clean and found 21 still using at least one dark pattern. — [Internet Freedom Foundation](https://internetfreedom.in/a-certificate-is-not-compliance-and-the-e-commerce-amendment-rules-2026-forget-that/)

### Inferences
- The common pattern in sourced evidence is a bottom-tab "Account" entry. It holds orders, the wallet or points balance, membership, help, and language and settings. Orders sit inside Account rather than having a tab of their own (Flipkart). The cart keeps its own bottom tab.
- From general familiarity with these apps (NOT verified by a source in this session), the profile screens look like this: a header card (name, phone, edit) → 3-4 quick-action tiles (Orders, Wishlist, Coupons, Help Center on Flipkart; Orders, Help, Wallet/Money on Blinkit, Zepto and Swiggy) → grouped lists (Account settings: addresses, saved payments/UPI, language, notification settings, privacy/data) → feedback and legal → sign out at the very bottom, with account deletion usually nested under privacy or account settings. Treat this as a hypothesis and confirm it with screenshots.
- For a small-shop app, a header card showing name, phone and preferred language, then tiles for Orders, Cart(s), Khata and Saved shops, would match the tile-first pattern. The khata balance would play the role a wallet balance plays in other apps.
- Because of dark-pattern enforcement, wallet, khata and offer balances should be shown honestly. Delete-account and consent-withdraw must be easy to reach.

### Gaps
- No primary source (official help page or dated teardown) found for the exact 2025-2026 item order on the profile screens of Flipkart, Amazon, Meesho, Blinkit, Zepto, Swiggy, PhonePe or Paytm. Store screenshots or a direct app walkthrough are needed.
- Not confirmed where each app places "Delete account". Google Play's account-deletion policy was not fetched in this session.

## Language: where/when chosen, how many, script mixing, transliteration, voice, published results

### Takeaway
Leading apps offer 8-11 Indian languages, chosen in a few steps and remembered across visits (Amazon). The best documented lesson is from Flipkart: literal formal translation failed, and colloquial everyday Hindi worked. Voice in Hindi, English and Hinglish became the next step. Flipkart reported that more than 95% of users who picked a vernacular interface stayed with it. The numbers are mostly from 2019-2022.

### Cited Findings
**Flipkart**
- Hindi interface launched Sept 2019. A trial found literal translation "too formal and official" and hard to read. The team switched to colloquial everyday Hindi. Field research in small-town homes found that English-language shopping felt like guesswork, and users were wary of tapping buttons that might cost money. A guided assistant walks users through item choice, address entry and purchase. It works on entry-level phones, with a PWA for users short on storage. (2019) — [TechCrunch, 2019](https://techcrunch.com/?p=1876436)
- Tamil, Telugu and Kannada added June 2020, after Hindi and Marathi. (2020) — [TechCrunch, Jun 2020](https://techcrunch.com/2020/06/24/walmarts-flipkart-makes-local-languages-push-to-win-small-indian-cities-and-towns); [TNW](https://thenextweb.com/news/flipkart-rolls-out-support-for-tamil-telugu-and-kannada-in-its-shopping-app)
- More than 95% of users who chose Hindi kept it. Since 2019, 95% of users who chose a regional language have continued to use it. 18% of new users onboarded by choosing a vernacular interface. The vernacular share rose from 12% (Q4 2020) to 18% (Q4 2021). Flipkart had 11 Indian-language interfaces, with Hindi, Tamil, Telugu and Bengali the most used and growing more than 2x in a year. (Dec 2021, company figures) — [Business Standard, Dec 2021](https://www.business-standard.com/article/companies/vernacular-language-users-share-on-flipkart-rises-18-this-year-121121601072_1.html); [The Statesman](https://www.thestatesman.com/technology/vernacular-language-users-share-flipkart-18-year-1503031021.html)
- More than 1.5 million users visit Flipkart in a vernacular language every day (company exec, date not confirmed, likely around 2020-21). — [exchange4media](https://www.exchange4media.com/marketing-news/over-15m-users-visit-flipkart-using-vernacular-language-every-day-jeyandran-venugopal-107374.html)
- Voice search in Hindi, English and Hinglish (March 2021) covered more than 150M products across 80+ categories. It received about 3M voice queries a day, more than half of them from towns under 50,000 people. Flipkart claims voice is 3x faster than typing in English and 5x faster than typing in Hindi (a company figure). It was Android-first. An earlier Hindi/English voice assistant for Supermart grocery launched June 2020. — [Business Standard, Mar 2021](https://business-standard.com/article/companies/flipkart-starts-voice-search-in-hindi-and-english-to-tap-next-200-mn-users-121030400751_1.html); [Voicebot, Jun 2020](https://voicebot.ai/2020/06/09/walmarts-indian-e-commerce-subsidiary-flipkart-debuts-voice-assistant-for-grocery-shopping-in-hindi-and-english/)
- Shopsy (2026) describes AI search tuned to "regional intent and vernacular discovery patterns", but lists no specific languages. — [Flipkart Stories, May 2026](https://stories.flipkart.com/announcement/shopsy-evolves-into-an-ai-native-engagement-led-commerce-platform-built-for-gen-z-and-bharat-s-next-100-million-shoppers)

**Amazon India**
- Hindi launched 2018 on the Android app and mobile web. Kannada, Malayalam, Tamil and Telugu followed in Sept 2020 (selectable on Android and iOS, mobile and desktop web). Marathi and Bengali in Sept 2021 brought the total to 8 languages including English. — [aboutamazon.in, Hindi launch](https://www.aboutamazon.in/md/news/retail/amazon-india-launches-the-hindi-shopping-experience); [TechCrunch, Sep 2020](https://techcrunch.com/2020/09/22/amazon-adds-support-for-kannada-malayalam-tamil-and-telugu-in-local-indian-languages-push-ahead-of-diwali); [Amazon press, Sep 2021](https://press.aboutamazon.com/in/2021/9/amazon-in-expands-regional-language-offering-with-marathi-bengali-will-soon-launch-voice-shopping-in-hindi)
- In 2021 more than 5M customers shopped in Indian languages. Tens of millions visit monthly in regional languages, and about 90% of them are from tier-2 and smaller cities. The language is chosen "in a few simple steps" and saved for future visits. Hindi voice shopping works through the mic icon next to search once the app language is Hindi. Sample commands: "joote dikhao" (show shoes) and "mera samaan kahan hai" (where is my order, i.e. order tracking by voice). Android only. (2021) — [Amazon press, Sep 2021](https://press.aboutamazon.com/in/2021/9/amazon-in-expands-regional-language-offering-with-marathi-bengali-will-soon-launch-voice-shopping-in-hindi)
- No source found confirming Gujarati on the Amazon.in shopping app.

**Meesho**
- Hindi was added in 2021 with a 20% adoption rate. In Aug 2022 Meesho added 8 more languages: Bengali, Telugu, Marathi, Tamil, Gujarati, Kannada, Malayalam and Odia. About 50% of its users were new to e-commerce, and most came from tier-2+ cities and non-Hindi states. (2022) — [Business Standard, Aug 2022](https://bsppd.business-standard.com/article/companies/meesho-adds-8-new-vernacular-languages-to-tap-377-mn-potential-user-base-122081200231_1.html); [Meesho blog (403 to fetch; via search snippet)](https://meesho.io/blog/meesho-adds-8-new-vernacular-languages-to-its-platform)
- GenAI voice bot for customer support (Nov 2024): Hindi and English, built for basic smartphones and noisy settings. 80% of users are from tier-2 and below. It cut customer call costs by 75%. — [TechCrunch, Nov 2024](https://techcrunch.com/2024/11/26/ai-helps-indias-meesho-cut-customer-call-costs-by-75); [Meesho blog](https://meesho.io/blog/leading-the-ai-revolution-in-e-commerce-meesho-launches-indias-first-gen-ai-powered-voice-bot-at-scale)
- "Vaani – Your Meesho Dost" is a GenAI conversational voice shopping assistant in English and Hindi, with regional languages planned. Meesho reports that 79% of users said voice simplifies shopping. A third-party claim of 6 more languages rolling out is unconfirmed. — [exchange4media](https://www.exchange4media.com/industry-briefing-news/meesho-expands-ai-playbook-with-launch-of-conversational-shopping-assistant-153181.html); [Startupfeed (unverified)](https://startupfeed.in/meesho-launches-vaani-indias-first-vernacular-ai-shopping-assistant-for-250-mn-bharat-users/)

**PhonePe / Paytm / UPI**
- PhonePe app: 11 languages (English, Hindi, Kannada, Marathi, Bengali, Tamil, Gujarati, Telugu, Malayalam, Assamese, Odia). — [PhonePe Hindi site](https://www.phonepe.com/hi/index.html); [Wikipedia](https://www.wikipedia.org/wiki/PhonePe)
- PhonePe UPI 123Pay for feature phones runs over SMS on 2G. Its conversational voice assistant guides users in English plus 12 Indian languages. — [PhonePe press](https://www.phonepe.com/press/phonepe-launches-upi-payments-for-indias-feature-phone-users)
- PhonePe Business app: vernacular voice notifications for payments received (the "soundbox in the app" pattern). — [PhonePe press](https://www.phonepe.com/press/phonepe-launches-vernacular-voice-notifications-on-its-business-app/)
- Paytm Android: 11 languages. After English, the most preferred are Hindi, then Gujarati, Telugu, Marathi, Bengali, Tamil and Kannada (undated, likely around 2017-18). — [Digit press release](https://www.digit.in/press-release/apps/paytm-app-on-android-is-now-available-in-11-languages-46463.html)
- Google Pay added "Hinglish" as a selectable language (date not confirmed in this session). — [Inc42](https://inc42.com/?p=292927)
- NPCI Hello! UPI lets users navigate UPI apps by voice in regional languages. — [NPCI](https://npci.org.in/what-we-do/hello-upi/product-overview)
- PhonePe's Indus Appstore offers AI voice search in 10 Indian languages. — [Outlook Business](https://www.outlookbusiness.com/corporate/phonepes-indus-appstore-launches-voice-search-feature-in-10-indian-languages)

**Market evidence**
- Google-KPMG (2017): 234M Indian-language internet users vs 175M English users. The report projected 9 in 10 new users would be Indian-language users. About 70% saw local-language content as more reliable than English. (Dated, 2017) — [KPMG](https://kpmg.com/ky/en/home/insights_new/2017/04/indian-language-internet-users.html); [PDF](https://assets.kpmg.com/content/dam/kpmg/in/pdf/2017/04/Indian-languages-Defining-Indias-Internet.pdf); [Quartz](https://qz.com/india/972844/indias-internet-users-have-more-faith-in-content-thats-not-in-english-study-says)
- Kantar/Google (2023): a 729M addressable market of Indian-language internet users. — [Google PDF](https://services.google.com/fh/files/misc/understanding-indias-digital-news-consumer-2023.pdf)
- Jan 2025 reports: India's internet users are expected to pass 900M in 2025, driven by Indic-language use (the report's publisher was not confirmed from snippets). — [Business Standard, Jan 2025](https://business-standard.com/india-news/india-s-internet-users-to-exceed-900-mn-in-2025-driven-by-indic-languages-125011600835_1.html)
- Bain "How India Shops Online 2026" (as cited by Flipkart): tier-2+ cities are 65% of new-shopper growth. — [Flipkart Stories, May 2026](https://stories.flipkart.com/announcement/shopsy-evolves-into-an-ai-native-engagement-led-commerce-platform-built-for-gen-z-and-bharat-s-next-100-million-shoppers)

### Inferences
- Copy needs real localisation into conversational Hindi or Hinglish ("Mera khata", "Mere order"), not formal translation such as "Lekha" or "Aadesh". This is the most consistently reported lesson.
- Language should be offered at first launch and also in the profile, and the choice must persist (Amazon saves it). Retention figures above 95% suggest users who pick a language rarely switch back, so the first-launch picker matters.
- Showing each language name in its own script (हिन्दी, தமிழ், বাংলা) is standard practice. This is not explicitly sourced here.
- Voice in Hinglish is high-value for search and for "where is my order" style queries (Amazon's own example). Flipkart's data shows voice use skews towards small towns.
- For a small-shop app, Hindi plus English plus the shop's state language covers most needs. Hinglish (Roman-script Hindi) is a legitimate option (Google Pay offers it).

### Gaps
- No 2024-2026 vernacular adoption numbers found for Flipkart, Amazon or Meesho. Latest hard figures are from 2021-22.
- No source found documenting transliteration keyboards or search (typing "chawal" in Roman script to find चावल) in these apps, apart from Flipkart's Hinglish voice.
- Did not confirm whether Flipkart, Meesho or Amazon show a language picker on first launch versus only in the profile. Amazon's "few simple steps" wording does not say where.
- Blinkit, Zepto and Swiggy language support was not confirmed. No source found that they offer Indian-language UIs.

## Bharat / first-time-user design: icons, touch targets, low text, voice, video, low data, offline, cheap phones, trust

### Takeaway
Google's Next Billion Users guidance rests on three Cs: Connectivity, Compatibility (cheap phones) and Cost (data). It adds that design should get beyond language with icons and visuals, build trust explicitly, use human relationships, and not over-minimise. Indian apps put this into practice through guided flows, PWAs, voice, video catalogues and support bots built for cheap phones.

### Cited Findings
- Google Design, "Connectivity, Culture, and Credit" (NBU team), makes nine recommendations:
  - Design for slow, intermittent or no connectivity, offline-first (e.g. YouTube Go).
  - Target $40-60 phones with about 512MB RAM and small low-resolution screens (e.g. Google Translate at about 5MB).
  - Many users can afford only about 250MB of data a month, so give users control over downloads and default to WiFi for updates.
  - Support cash on delivery and mobile money instead of cards.
  - Build trust and respect cultural norms (e.g. "Your number is safe with us" plus an FAQ, and hidden chats for shared phones).
  - Get beyond language: multiple languages, low-literacy support, minimal text input, icons and visuals.
  - Use human relationships, since word of mouth spreads trust (on-site helpers, offline sharing).
  - "Leave minimalism at the door": match local visual density and vibrancy while keeping navigation clear.
  - Design for delight.
  - (Article undated; the NBU work dates from about 2017.) — [Google Design](https://design.google/library/connectivity-culture-and-credit)
- These principles became Google's "Building for Billions" developer guidance. — [Google Research PDF](https://research.google.com/pubs/archive/45940.pdf)
- Many new Indian internet users prefer listening and speaking over reading. — [Google blog, Google for India](https://blog.google/technology/next-billion-users/building-india-first-products-and-features/)
- Design for the "buddy" who teaches others, not only the individual user. — [UT Austin](https://designcreativetech.utexas.edu/helping-next-billion-users-beat-pandemic)
- Flipkart's Bharat redesign (2019): colloquial language, a guided assistant for address entry and checkout, entry-level phone support, and a PWA for users without storage. — [TechCrunch, 2019](https://techcrunch.com/?p=1876436)
- Meesho's voice bot was built for basic smartphones and noisy environments. — [TechCrunch, Nov 2024](https://techcrunch.com/2024/11/26/ai-helps-indias-meesho-cut-customer-call-costs-by-75)
- Shopsy (2026): autoplay product video, video catalogues from sellers, real customer photos, and a "trust-first" experience. More than 450M downloads, 20,000+ pin codes. — [Flipkart Stories, May 2026](https://stories.flipkart.com/announcement/shopsy-evolves-into-an-ai-native-engagement-led-commerce-platform-built-for-gen-z-and-bharat-s-next-100-million-shoppers)
- Swiggy Food on Train (Sept 2025): ordering up to 25% quicker "even with patchy internet". — [Business Today, Sep 2025](https://www.businesstoday.in/lifestyle/travel/story/this-food-delivery-platform-launches-new-food-on-train-features-to-elevate-festive-season-dining-on-wheels-495750-2025-09-25)
- PhonePe UPI 123Pay works over SMS on 2G for feature phones, with voice guidance in 12 Indian languages plus English. — [PhonePe press](https://www.phonepe.com/press/phonepe-launches-upi-payments-for-indias-feature-phone-users)
- UX critique of Zepto: don't let snackbars or modals block key CTAs. Critique of Blinkit: the ambiguous "Next" label in the cart. — [Tear Them Down](https://tearthemdown.substack.com/p/zepto-prop); [Yellowslice](https://www.yellowslice.in/blog/blinkit-app-user-experience-how-it-became-popular-and-how-to-make-it-even-better)

### Inferences
- For the profile: icon plus a short label on each tile, explicit verbs ("Pay ₹450 to Sharma Store" rather than "Next"), and an optional voice entry point.
- Show the shop's verified status and contact (call or WhatsApp) prominently. The fear of "tapping a button that costs money" (Flipkart research) means confirm steps before any payment and clear statements of "no charge".
- A cached, offline-readable khata and orders list suits patchy connectivity. A small app size and PWA option suit cheap phones.

### Gaps
- No published Indian-app data found on touch-target sizes, font sizes or low-data modes. Flipkart Lite and Amazon's data-saver features were not re-verified for 2025-26.
- No published conversion or retention lift found for video help or icon-led navigation specifically.

## Notifications and permissions; WhatsApp as a channel

### Takeaway
On Android 13+, notifications are off by default for new installs. Google recommends asking in context, after a user action such as placing an order, following an account, or tapping a bell, rather than at launch. In India, WhatsApp and SMS carry reminders and statements (OkCredit, Khatabook), often with a UPI payment link or QR.

### Cited Findings
- Android 13+ (`POST_NOTIFICATIONS`): notifications are off by default for new installs. Best practice is to let users get familiar with the app first, then trigger the prompt from a user action. Google's examples: tapping an alert bell, choosing to follow an account, submitting a food order. Another option is to wait until the 3rd or 4th launch. Show a rationale screen when `shouldShowRequestPermissionRationale()` is true. Users can see daily notification counts and revoke the permission. — [Android Developers](https://developer.android.com/develop/ui/views/notifications/notification-permission)
- OkCredit: an automatic SMS reminder for outstanding balances, and a one-tap WhatsApp reminder carrying a payment link. The customer scans the QR and pays via GPay, PhonePe, BHIM or Paytm, and the payment posts to the khata automatically (vendor claims). — [OkCredit reminders page](https://okcredit.in/payment-reminder-app); [OkCredit](https://okcredit.in/en/)
- Khatabook sends reminder messages to customers. A user review complains that the payment link expired. — [G2 Khatabook reviews](https://www.g2.com/products/khatabook/reviews)
- PhonePe Business: vernacular voice alerts for payments received. — [PhonePe press](https://www.phonepe.com/press/phonepe-launches-vernacular-voice-notifications-on-its-business-app/)

### Inferences
- In the customer profile, put "Notifications" settings with per-type toggles (order updates, khata reminders, offers from saved shops). Ask for the OS permission when the customer places a first order or saves a shop.
- Ask for location in context, when picking a delivery address or finding nearby shops, with a manual pin-code alternative. This is a general best-practice inference, not sourced here.
- WhatsApp opt-in for order updates and khata statements fits how Indian khata apps already reach customers.

### Gaps
- No source fetched on how Flipkart, Swiggy and others sequence location or contacts prompts, or on WhatsApp Business API opt-in rules and Meta pricing for India in 2025-26.

## Customer side of credit ledgers (Khatabook / OkCredit)

### Takeaway
Customers of these khata apps typically have no account of their own. They receive an SMS or WhatsApp link to a web page showing their balance with that one merchant and the transaction history (monthly breakdown), plus a UPI link or QR to pay. No multi-shop customer view was found. That is a gap a small-shop app can fill with "khata per shop" in the customer profile.

### Cited Findings
- OkCredit lets the end customer view their outstanding balance with that merchant through a web-page link with a monthly breakdown of credit purchases (older profile, around 2019-20). — [Entrepreneur India](https://www.entrepreneur.com/article/344561)
- OkCredit: customers open transaction history from the link sent by SMS or WhatsApp. Payments by QR or UPI post automatically to the khata. — [OkCredit](https://okcredit.in/en/); [OkCredit reminders](https://okcredit.in/payment-reminder-app)
- OkCredit describes its model as "Record, Remind and Payments". — [OkCredit Medium](https://medium.com/okcredit/record-remind-and-payments-a-full-stack-model-that-ticks-all-the-right-boxes-for-merchants-7a465b01f418)
- Khatabook payment links have been reported to expire (user review). — [G2](https://www.g2.com/products/khatabook/reviews)

### Inferences
- Customer khata screen: a list of shops, each with the net balance ("You owe ₹1,250" in red, or "Shop owes you ₹50"), last entry date and a Pay (UPI) button. Tapping a shop opens a statement with running balance, date-wise entries, an optional bill photo, and a share or download PDF option.
- A "Report a problem" or "This entry is wrong" action on each entry would answer disputes. No sourced pattern for this exists in OkCredit or Khatabook.

### Gaps
- No documentation found on disputes in OkCredit or Khatabook (whether a customer can flag an entry). No confirmation of whether either app offers a logged-in customer app showing balances across shops.

## Saved shops / favourites / follow-a-shop patterns

### Takeaway
Meesho store pages show follower counts next to rating and product count, so "follow a shop" exists. Swiggy Minis shows customers their favourite shops and past orders. Details of follow-button placement were not retrievable.

### Cited Findings
- Meesho public store pages display a follower count (e.g. 1,041 followers) alongside rating and product count (via search snippet; the page returns 403 to fetch). — [Meesho store example](https://www.meesho.com/HastiClothStore)
- Swiggy Minis (2024): link-in-bio storefronts for small businesses. Customers can see past orders and favourite shops. — [TechCrunch, Jul 2024](https://techcrunch.com/2024/07/22/indias-swiggy-turns-its-minis-service-for-small-businesses-into-a-link-in-bio-landing-page)
- Google's Android guidance names "chooses to follow" as a good moment to ask for notification permission. — [Android Developers](https://developer.android.com/develop/ui/views/notifications/notification-permission)

### Inferences
- "Saved shops" in the profile should show the shop name, photo, verified badge, distance or area, and the khata balance with that shop. Saving a shop is the natural moment to ask for notification permission.

### Gaps
- Not verified: Meesho's follow-button placement and what followers receive, Instagram Shops "save" behaviour, and ONDC buyer-app (Paytm, PhonePe Pincode, Magicpin) favourite-seller features.

## Accessibility basics and dark mode

### Takeaway
No India-specific published accessibility standard for these apps was found in this session. The baseline should be platform guidance: system font scaling, screen-reader labels, contrast and dark mode. Google's NBU guidance adds low-literacy needs: icons, visuals, minimal text input.

### Cited Findings
- Low literacy: minimise text inputs and rely on icons and visuals. — [Google Design](https://design.google/library/connectivity-culture-and-credit)
- Many new Indian users prefer listening and speaking over reading text. — [Google blog](https://blog.google/technology/next-billion-users/building-india-first-products-and-features/)

### Inferences
- Support Android font scaling up to 200% and test Devanagari and other Indic scripts, which need more line height. Give every icon tile an accessibility label in the chosen language. Meet WCAG AA contrast (4.5:1). Offer a dark-mode toggle in settings ("System / Light / Dark"). These are standard practices, not sourced here.

### Gaps
- No sources fetched on WCAG, Android accessibility docs or Indian legal accessibility requirements (RPwD Act 2016, GIGW). No data found on which Indian shopping apps support TalkBack well or offer dark mode.

## Evidence: published numbers on vernacular adoption, retention, conversion

### Takeaway
The strongest published numbers are company-reported and from 2019-2022. Flipkart: 95%+ vernacular retention, 18% of new users choosing vernacular, and voice search at about 3M queries a day, more than 50% from towns under 50,000. Amazon: 5M+ customers shopping in Indian languages in 2021, 90% from tier-2+. Meesho: 20% Hindi adoption, voice bot cutting call costs by 75%, 79% saying voice simplifies shopping. Market-level figures: Google-KPMG 2017, Kantar 2023 (729M addressable), and Bain 2026 (tier-2+ is 65% of new-shopper growth).

### Cited Findings
- All figures are as cited in the sections above: [Business Standard 2021](https://www.business-standard.com/article/companies/vernacular-language-users-share-on-flipkart-rises-18-this-year-121121601072_1.html); [Business Standard 2021 voice](https://business-standard.com/article/companies/flipkart-starts-voice-search-in-hindi-and-english-to-tap-next-200-mn-users-121030400751_1.html); [Amazon press 2021](https://press.aboutamazon.com/in/2021/9/amazon-in-expands-regional-language-offering-with-marathi-bengali-will-soon-launch-voice-shopping-in-hindi); [Business Standard 2022 Meesho](https://bsppd.business-standard.com/article/companies/meesho-adds-8-new-vernacular-languages-to-tap-377-mn-potential-user-base-122081200231_1.html); [TechCrunch 2024 Meesho](https://techcrunch.com/2024/11/26/ai-helps-indias-meesho-cut-customer-call-costs-by-75); [exchange4media Vaani](https://www.exchange4media.com/industry-briefing-news/meesho-expands-ai-playbook-with-launch-of-conversational-shopping-assistant-153181.html); [KPMG 2017](https://kpmg.com/ky/en/home/insights_new/2017/04/indian-language-internet-users.html); [Google/Kantar 2023](https://services.google.com/fh/files/misc/understanding-indias-digital-news-consumer-2023.pdf); [Flipkart Stories 2026 (Bain)](https://stories.flipkart.com/announcement/shopsy-evolves-into-an-ai-native-engagement-led-commerce-platform-built-for-gen-z-and-bharat-s-next-100-million-shoppers)

### Inferences
- Retention is well evidenced (more than 95%). No published conversion-rate lift from vernacular UI was found. Claims that "vernacular raises conversion by X%" should be treated as unsupported.

### Gaps
- No published conversion uplift numbers for vernacular UI. No 2024-26 vernacular share data from the major platforms.
