# How shopping apps present saved lists, repeat orders and "buy again" on the home screen (2025-2026)

Note on method: about 12 searches and fetches. Several app screens (Blinkit, Zepto, Instamart, Myntra, Meesho, Tanishq/CaratLane, Flipkart Minutes) could not be checked directly from public documentation. Those gaps are marked below.

## Q1. Do major apps show user-made lists on home? Where do lists live, and are they shown when empty?

### Takeaway
None of the sources show a major app putting empty user-made "Monthly list / Weekly list" cards on the home screen. Where manual lists exist (Amazon Lists, JioMart Shopping List, Amazon/JioMart wish lists), they sit in the Account / "Me" area. The home screen carries data-driven reorder content instead (BigBasket Smart Basket, Amazon Buy Again).

### Cited Findings
- Amazon: Lists are reached from the "Me" tab in the Shopping app, and Buy Again is reached from "Me" or a Buy Again tab on desktop (2023 announcement) — [PYMNTS 2023](https://www.pymnts.com/news/ecommerce/2023/amazon-wants-to-get-cautious-consumers-to-buy-again/); [Convenience.org 2023](https://www.convenience.org/Media/Daily/2023/October/11/5-New-Amazon-Feature_Tech)
- Amazon's October 22, 2024 homepage redesign (first tested with some US users) features a revamped "Buy Again" hub that "consolidates frequently purchased items into one location", with one-tap add. Lists and Subscribe & Save are not mentioned as homepage elements — [About Amazon, Oct 2024](https://aboutamazon.com/news/retail/amazon-homepage-redesign-features); [Android Authority](https://www.androidauthority.com/amazon-shopping-app-redesign-3493309/)
- Amazon also has "Favorite Reorders" inside Buy Again, a pinned set of items chosen by the user but built from order history — [About Amazon, shopping features](https://aboutamazon.com/news/retail/amazon-shopping-features-rufus-lens)
- BigBasket: "My Smart Basket" sits in the account menu next to My Basket and My Orders. It "automatically includes products that you shop for most often", so it is data-driven, not user-built. The website also has a "Quick reorder" option to restock favourites in one tap — [BigBasket Smart Basket](https://www.bigbasket.com/member/smart-basket/); [BigBasket App Store listing](https://apps.apple.com/us/app/-/id660683603)
- JioMart: the help FAQ says the "My Account" section holds personal information, order history and the shopping list, so the list lives in Account, not on home. The website's main navigation has a "Buy Again" entry alongside Home, Categories and Offers — [Jio FAQ](https://www.jio.com/help/faq/jio-apps/jiomart/what-information-does-the-my-account-section-of-jiomart-provide/); [jiomart.com](https://www.jiomart.com/sections/primary)
- JioMart also has a wish list ("Add everything you'd like to buy in the near future…") and recommendations based on items bought most often — [Jio app page](https://www.jio.com/apps/jiomart/)
- JioMart's older (around 2020) "Have a Shopping List" tool for searching several products at once was described as hard to find. Treat this as old — [Medium/Kustard review](https://medium.com/kustard-design/feature-review-for-the-jiomart-list-feature-4a0f56c817eb); [Substack](https://jaisonthomas.substack.com/p/thinking-from-the-customers-shoe)
- DMart Ready: the App Store listing mentions low-price groceries and free pick-up points, but no saved-list or reorder feature — [App Store](https://apps.apple.com/in/app/id1121933197)
- Flipkart: reorder sits under "My Orders". Items get "Frequently Bought" / "Quick Reorder" tags, and the app sends alerts when previously bought items are restocked or discounted (secondary guide, undated) — [NewsBytes](https://www.newsbytesapp.com/news/science/leveraging-flipkart-s-order-history-for-re-purchases/story)
- Flipkart Minutes launched as a standalone app on September 9 (2025 per Inc42 coverage), with no platform fee and free delivery above ₹99. No source describes its home reorder rail — [Inc42](https://inc42.com/buzz/flipkart-debuts-standalone-app-for-quick-commerce-platform-minutes/)
- Swiggy Instamart's design team published "Your go-to items", a case study on surfacing habitual items. It returned 403 when fetched, so the details could not be verified — [Swiggy Design, Medium](https://medium.com/swiggydesign/episode-i-your-go-to-items-5841078e7ae0)

### Inferences
- The pattern across the apps checked: home shows reorder items pulled from order history, and manual lists or wish lists sit one level deep in Account. No evidence was found of any app showing an empty list card on home.
- Multi-category apps (Amazon, Flipkart, JioMart) put reorder under orders or account and use their home screens for discovery. Amazon's Buy Again spans groceries and electronics, but repeat buying is much stronger in consumables.

### Gaps
- Blinkit, Zepto, Instamart: no official or press source confirms the current wording or position of their home "order again" rail. A vendor blog claims apps show "your usuals" on home and that reorder is the most-tapped element, but this is unsourced.
- Meesho, Myntra, Tanishq, CaratLane: no evidence found. Fashion and jewellery apps appear to rely on wishlists rather than reorder, but this is unverified.
- Amazon Subscribe & Save placement on home: not confirmed.

## Q2. Is "Order again" data-driven or user-made, and where does it sit on home?

### Takeaway
Reorder is driven by purchase history (Amazon Buy Again, BigBasket Smart Basket, Flipkart "Frequently Bought"). Baymard recommends placing it high on the grocery homepage as a carousel of product thumbnails with in-place add-to-cart.

### Cited Findings
- Baymard (Apr 5, 2022): users were "just as likely" to look for reorder items on the homepage as in order history. All grocery sites tested showed "Past Purchases" on the homepage, which Baymard calls an emerging convention — [Baymard](https://baymard.com/blog/grocery-food-delivery-orders)
- Baymard recommends:
  - placing past purchases in the first viewport, not pushed down by banners
  - using horizontal carousels for grocery
  - labelling them "Buy it again" / "Order again", plus thumbnails, because a link alone gets overlooked
  - letting users add to cart and change quantity in place
  — [Baymard](https://baymard.com/blog/grocery-food-delivery-orders)
- For new or logged-out users, Baymard says to show popular items, sale items, and category or theme links instead of past purchases — [Baymard](https://baymard.com/blog/grocery-food-delivery-orders)
- Baymard refreshed its grocery research in 2026 (70 test sessions, 400+ guidelines, paywalled) — [Baymard 2026](https://baymard.com/blog/online-grocery-ecommerce-ux-2026)
- Amazon's Buy Again was first tested as a home-page tab using order history across categories (2023), then promoted to a hub in the 2024 redesign — [StreetInsider/WSJ](https://www.streetinsider.com/General+News/Amazon+%28AMZN%29+is+testing+new+Buy+Again+feature+-+WSJ/22259701.html); [About Amazon](https://aboutamazon.com/news/retail/amazon-homepage-redesign-features)

### Inferences
- For a grocery-first app, the best-supported home pattern is an "Order again" rail that appears only once the customer has past orders. Before that, show popular or offer items.

### Gaps
- No public A/B or conversion numbers were found for reorder rails.

## Q3. How often do users actually create and reuse manual lists?

### Takeaway
No reliable public statistics were found on how many e-commerce users create or reuse manual shopping lists.

### Cited Findings
- The indirect evidence points away from manual lists:
  - JioMart's multi-item list tool was hard to find (around 2020) — [Medium](https://medium.com/kustard-design/feature-review-for-the-jiomart-list-feature-4a0f56c817eb)
  - Baymard focuses on past purchases, not manual lists, as the reorder mechanism — [Baymard](https://baymard.com/blog/grocery-food-delivery-orders)

### Inferences
- Major apps keep manual lists in secondary places while promoting history-based reorder. That suggests they see reorder as the higher-value path, but this is an inference, not measured data.

### Gaps
- No Baymard or NN/g percentage for list creation or reuse found. Amazon publishes no Lists usage stats.

## Q4. Is showing empty feature cards on a home screen good practice?

### Takeaway
UX guidance treats empty states as moments to explain the feature and give a clear next step, not as blank placeholders. A content-free card on a high-traffic home screen goes against Baymard's advice to show useful content (popular or sale items) to users who have no history yet.

### Cited Findings
- NN/g: empty states should communicate system status, help users learn the system, and give direct pathways for key tasks. "Totally empty states cause confusion about how and whether the system is working" — [NN/g article](https://nngroup.com/articles/empty-state-interface-design); [NN/g video](https://www.nngroup.com/videos/empty-states-in-application-design-guidelines/)
- Baymard: new users without history should see popular items, sale items and category paths. Banners pushing reorder content below the first screen reduce findability — [Baymard](https://baymard.com/blog/grocery-food-delivery-orders)
- Industry design systems (SAP Fiori and others) also give empty-state guidance — [SAP Fiori](https://www.sap.com/design-system/fiori-design-web/v1-136/foundations/best-practices/global-patterns/designing-for-empty-states)

### Inferences
- An empty "Monthly list" card takes up prime home space and gives a new user nothing to act on. The better options are to hide it until it has content, or to replace it with an "Order again" rail once orders exist.

### Gaps
- Google Material's specific empty-state page was not fetched.

## Q5. How do Indian local-shop, khata and ordering tools handle repeat orders?

### Takeaway
The evidence here is thin and mostly vendor marketing. Repeat ordering in local commerce happens mostly through WhatsApp chat history and saved shop links, not through structured lists.

### Cited Findings
- Dukaan: share catalogs on WhatsApp and get order notifications. The listing does not mention a reorder feature — [App Store](https://apps.apple.com/app/id1560859298)
- Orderly: its listing says customers "place repeat orders through their app" — [App Store](https://apps.apple.com/in/app/id1542004653)
- Chotu (vendor blog, 2026): says customers scroll up in WhatsApp to see their last order and message again, and that repeat orders rise once a shop link is saved. These are unverified vendor claims — [Chotu](https://owner.chotu.com/blog/blog-how-to-manage-online-orders-from-whatsapp-the-complete-2026-guide-for-local-shops)

### Inferences
- A khata-linked shop app can offer something WhatsApp ordering cannot: one-tap "repeat last order" built from the customer's ledger and order history.

### Gaps
- No sources were found for Khatabook, OkCredit, Vyapar or myStore features for customers placing repeat orders.
