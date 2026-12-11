# Drug licence lookups by state

Researched 7 Dec 2026, for the supplier licence check in the pharmacy screens.

## Short answer

- **No free official API.** I found no government API that our server can call to confirm a licence number and its expiry.
- **There is a free official web lookup.** The central ONDLS portal (run under CDSCO) has a public "Third Party Licence Verification" page. You type a licence number and solve a captcha.
- **Some states keep their own lookups.** A state on its own system has to be checked there; ONDLS only holds licences issued through it.
- **Paid APIs exist.** Private companies sell licence-check APIs. How they get their data is not proven.

## 1. ONDLS (central portal) — checked in the browser

- Page: https://statedrugs.gov.in/SFDA/third-part-licence-verification.html. I opened it on 7 Dec 2026.
- It asks for a **Licence Number**, then a **captcha**, then you click **Get Licence Data**.
- Third-party guides say it shows the firm, address, licence form, issue date and status. I didn't run a real lookup, so I haven't confirmed which fields it returns.
- The homepage search box also says "Search License, Verify License". The page notes that OTP verification is mandatory for some actions.
- **The captcha means it is for people, not software.** Our app must not try to get past the captcha automatically. That rules out an automatic background check against this page.
- I couldn't get the list of states on ONDLS from the portal: its state statistics page showed "Unknown State" with zeros.

## 2. States with their own systems (from search results, not yet confirmed by visiting)

| State | What was found | Confidence |
|---|---|---|
| Telangana | The Drugs Control Administration (DCA) runs its own online licensing system with a public verification search. News reports say it searches by **pharmacy name** rather than licence number. | Medium (news reports) |
| Punjab | A guide says licences can be verified on the state drug authority website using the licence number. | Low (one guide) |
| Maharashtra | The FDA uses its own portal for sale licences (fdamfg.maharashtra.gov.in, with the department site at fda.maharashtra.gov.in). A guide says licences can be verified there or through ONDLS. Pharmabiz (Aug 2026) urged applicants to use the official portal directly. I found no public verify page. | Low to medium |
| Gujarat, Karnataka and others | Nothing specific found. These need a direct check of each state's drug control website. | — |

## 3. Paid APIs (vendor claims only)

- **SurePass**: a "Drug License Verification API". It says it checks licence numbers against government records.
- **Meon**: a drug licence verification API.
- Neither shows where its data comes from or which states it covers. Get both answered in writing before paying, and decide whether supplier licence numbers may be shared with a third party.

## 4. What this means for our app

1. **Now (no new dependencies):** label the licence number and expiry as **typed by the shop, not verified**. Add a **"Verify on ONDLS"** button that opens the official page, so the owner checks it there in a few seconds. Licence numbers are only unique within a state, so the button should name the supplier's state.
2. **Then:** after the owner checks, let them tick **"Checked on ONDLS on {date}"**. The app keeps that date and can remind them to check again every year, or before the expiry.
3. **Later, if wanted:** test one paid API on a few real licences from different states before building on it.
4. **To ask officials:** the CDSCO ONDLS helpdesk (011-23232918) could say whether there is a sanctioned data feed for software vendors.

## Sources

- ONDLS third-party verification (opened 7 Dec 2026): https://statedrugs.gov.in/SFDA/third-part-licence-verification.html
- ONDLS homepage: https://statedrugs.gov.in/
- ONDLS user manual, retail and wholesale: https://statedrugs.gov.in/SFDA/resources/app_srv/SFDA/startup/user-mannual/User_Manual_Retail_Wholesale.pdf
- eChai guide, how to check a drug licence number: https://echai.ventures/startingup/sector-health/what-is-a-drug-licence-number-and-how-do-i-check-one-online
- Telangana DCA verification (news): https://telanganatoday.com/dca-urges-public-to-verify-drug-licenses-of-medical-shops-before-purchasing-public-can-verify-drug-licenses-on-dca-portal
- Telangana DCA public verification (news): https://www.inkl.com/news/public-can-use-dca-s-online-system-for-verification-of-medical-shop-licences
- Punjab (guide): https://vakilsearch.com/drug-cosmetic-license-india/punjab
- Maharashtra FDA, Pharmabiz: https://www.pharmabiz.com/NewsDetails.aspx?aid=187927&sid=2
- Maharashtra guide: https://calcguru.in/drug-license-maharashtra/
- SurePass API: https://surepass.io/drug-license-verification-api/
- Meon API: https://meon.co.in/drug-license-verification-api
