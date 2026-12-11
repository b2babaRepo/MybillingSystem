# Legal, contractual and data-protection side of automating a distributor's entries into the Diversey/Solenis eBizWiz (DERP) portal, and official integration options

Not legal advice. These are research notes as of 4 Dec 2026, built mostly from secondary sources such as law-firm blogs and vendor listings. Before launch, an Indian technology lawyer should review the final design, the dealer's actual Distributor Agreement with Diversey India Hygiene Pvt Ltd, and the full DERP Terms of Use.

## 1. IT Act 2000 s.43 / s.66: does acting with the account holder's authority on their own account count as unauthorised access? Any Indian case law on scraping, RPA or credential sharing?

### Takeaway
Section 43 turns on access "without permission of the owner or any other person who is in charge of" the computer system. The owner here is Diversey (or its hosting vendor), not the dealer. The dealer's permission covers the dealer's account, but whether it also counts as the system owner's permission depends on the portal terms. Those terms make the dealer solely responsible for activity under its credentials, and I found no clause in the visible text that bans automation. I found no Indian judgment that squarely decides scraping, RPA or delegated credential use under s.43/66. The recent case law is about access the system owner did not authorise. The on-PC, dealer-present, dealer-clicks-Submit design is the lowest-risk version. A cloud server holding many dealers' passwords is materially riskier.

### Cited Findings
- s.43 makes a person liable to pay compensation where they access a computer system "without permission of the owner or any other person who is incharge" of it. After the 2008 amendment there is no cap on compensation (student-compiled summary, so verify against the official text). — [CIS India, s.43 text](https://cis-india.org/internet-governance/resources/section-43-it-act.txt); [Income Tax India copy of IT Act Ch. IX](https://incometaxindia.gov.in/Acts/Information%20Technology%20Act,%202000/102120000000005390.htm); [Jiwaji Univ. notes](https://jiwaji.edu/pdf/ecourse/law/penalties%20and%20compensation.pdf)
- s.66 makes s.43 conduct a criminal offence only when it is done "dishonestly or fraudulently". Commonly cited punishment is up to 3 years' imprisonment and/or a fine up to Rs 5 lakh. Some secondary sources give older figures. — [IndiaFilings](https://www.indiafilings.com/learn/offences-and-penalties-under-technology-act/); [iPleaders](https://blog.ipleaders.in/laws-hacking-india/)
- Indian law does not define or regulate "data scraping", and its legal status is "uncertain and … continually evolving". Courts have looked at scraping mainly in IP (copyright/database) disputes, and have not ruled on whether contractual or technical anti-scraping restrictions (ToS, robots.txt) are enforceable. — [law.asia, Legality of data scraping under Indian law](https://law.asia/india-data-scraping-regulation/)
- In Parliament, the government said that intermediaries scraping even publicly available data may breach s.43. This is a ministerial position, not a court holding. — [law.asia](https://law.asia/india-data-scraping-regulation/)
- Madras HC, Division Bench (reported 16 Jun 2026), *Himanshu Pathak (CyberX9) v. MeitY & ors*: writ appeals dismissed. The court treated unauthorised access to an insurer's private web portal, even to "find vulnerabilities", as prima facie illegal. An FIR under ss.66 and 43(b) is pending trial (C.C. 564/2026). The court said that viewing other policyholders' data during a "test or random check" could only be "intrusion or unauthorised access". — [SupremeToday report](https://supremetoday.ai/madras-hc-dismisses-writ-appeals-unauthorized-data-access-20260616021); [LiveLaw PDF](https://www.livelaw.in/pdf_upload/2026/04/09/himanshu-pathak-v-meity-666697.pdf)
- OLX sued in the Delhi HC to stop 13 defendants from using "automated or manual means" to scrape its data. I could not confirm the outcome. — [law.asia search snippet](https://law.asia/?p=603912); [Delhi HC order 2016](https://delhihighcourt.nic.in/app/showlogo/246267_2016.pdf/2016)
- Commentary: s.43 is civil liability for access without permission. It becomes a s.66 offence only with proof of dishonest or fraudulent intent. — [Mondaq, Data scraping and legal issues in India](https://www.mondaq.com/india/copyright/900156/data-scraping-and-legal-issues-in-india); [S.S. Rana](https://ssrana.in/articles/data-scraping-issues-india/)

### Inferences
- In the on-PC design, the dealer is the authorised user, the helper runs in the dealer's own logged-in browser session, and the data is the dealer's own invoices. That is very different from the Pathak facts (a stranger, a system the owner never authorised, other people's data). The main remaining s.43 argument would be that the system owner (Diversey) never allowed software-driven access. That argument needs a portal term that forbids automation. None appears in the visible DERP terms (see section 3). Making the dealer click final Submit keeps the dealer as the actor and makes "dishonest or fraudulent" intent (s.66) implausible.
- A cloud server holding passwords is weaker on three points:
  - our company, a third party with no contract with Diversey, would itself be logging into Diversey's system;
  - Diversey's terms give credentials to the distributor, not to its vendors;
  - logins from data-centre IPs across many dealers look like account takeover to a security team, which invites blocking or a complaint.
- Guardrails for the build:
  - Never touch pages or data outside the dealer's own account.
  - Never bypass captcha, OTP or rate limits.
  - Throttle to human-like speed.
  - Stop on any error page.
  - Keep a local audit log of what was filled.
  - Make it easy for Diversey to identify the tool if they ask.

### Gaps
- I could not find any Indian judgment on RPA, screen automation or delegated credential use by the account holder's own agent.
- I could not fetch the full OLX order or a definitive official text of s.43 from indiacode.nic.in in this session. Verify the wording and penalty figures there.

## 2. DPDP Act 2023 and DPDP Rules 2025: roles, password storage, breach notification, notice/consent, timelines

### Takeaway
The DPDP Rules were notified on 13 Nov 2025 and phase in over 18 months. Most operational duties (notice, security safeguards, breach intimation, retention, processor contracts) bite from about 13 May 2027. For the dealer's customer data in our app, the dealer is most plausibly the Data Fiduciary and we are its Data Processor. Diversey becomes a separate fiduciary for data the dealer pushes into its portal. A dealer's portal password stored on our server would put a high-value secret in our custody. A breach of that server would trigger Rule 7 notification duties and could be a s.8(5) security-safeguard failure (penalty up to Rs 250 crore). Keeping it on the dealer's PC avoids most of this.

### Cited Findings
- **Notification and phasing:**
  - The Rules were notified 13 Nov 2025 (some sources say 14 Nov, the date of the PIB release).
  - Rules 1, 2 and 17–21 (Data Protection Board) took effect immediately.
  - Rule 4 (Consent Managers) applies after 1 year, about Nov 2026.
  - Rules 3, 5–16, 22 and 23 apply after 18 months, from 13 May 2027.
  - Sources: [Taxmann analysis](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/); [Legal500 / Saga Legal](https://www.legal500.com/firms/237811-saga-legal/c-india/news-and-developments/the-privacy-timer-starts-now-analysing-the-dpdp-rules-and-its-18-month-countdown); [India Briefing](https://www.india-briefing.com/news/dpdp-rules-2025-india-data-protection-law-compliance-40769.html); [YourStory](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months); [PIB explainer PDF](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)
- **Processors (s.8(1), s.8(2)):**
  - A Data Fiduciary may engage a Data Processor only "under a valid contract" (s.8(2)). — [EY](https://www.ey.com/en_in/insights/technology/how-data-fiduciaries-should-engage-processors-for-effective-compliance); [Chambers, DPA under DPDP](https://chambers.com/articles/data-processing-agreement-under-dpdp-act-2023-key-clauses-for-business-compliance)
  - The fiduciary stays "primarily and ultimately responsible" even when a processor does the processing (s.8(1)). — [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)
- **Security safeguards (s.8(5), Rule 6):**
  - Encryption, obfuscation, masking or tokenisation.
  - Access control.
  - Logging and monitoring for unauthorised access.
  - Backups and continuity.
  - Security clauses in processor contracts (Rule 6(1)(f)).
  - Retention of logs for at least 1 year.
  - Sources: [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/); [dpdpa.com Rule 6](https://www.dpdpa.com/dpdparules/rule6.html); [DSCI reasonable security safeguards](https://www.dsci.in/files/content/documents/2025/reasonable-security-safeguards.pdf); [KS&K](https://ksandk.com/md/data-protection-and-data-privacy/dpdp-rule-6-and-indias-new-cybersecurity-compliance-standard/)
  - Note: Taxmann's text says the Rule 6(f) contract is "with the Data Principal". That looks like an error; other sources say the contract is with the Data Processor.
- **Breach (Rule 7):**
  - Notify each affected Data Principal without delay, describing the breach, its consequences, mitigation and the steps they should take.
  - Inform the Board without delay.
  - Send the Board a detailed report within 72 hours of becoming aware (the Board can extend this).
  - The Rule 7 duties are in the 18-month tranche (from 13 May 2027).
  - Sources: [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/); [Mondaq](https://www.mondaq.com/india/data-protection/1708164/digital-personal-data-protection-rules-2025-notified); [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)
- **Notice (Rule 3):**
  - Must stand alone and be understandable without other material.
  - Must itemise the personal data and the specific purposes.
  - Must explain how to withdraw consent, which must be as easy as giving it.
  - Must explain rights and how to complain to the Board.
  - Source: [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)
- **Retention (Rule 8):**
  - Erase data when the purpose ends or consent is withdrawn, unless law requires retention.
  - Keep associated traffic data and logs for 1 year.
  - Source: [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)
- **Maximum penalties (Schedule):**
  - Security-safeguard failure: Rs 250 crore.
  - Failure to notify a breach: Rs 200 crore.
  - Sources: [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/); [Bar & Bench](https://www.barandbench.com/law-firms/leading-questions/navigating-legal-liabilities-understanding-dpdp-execution)
- **Public-data exemption:** s.3(c)(ii) excludes personal data "made publicly available" by the data principal. Its scope is unclear. — [law.asia](https://law.asia/india-data-scraping-regulation/)
- **Recommended processor contract terms (commentary, not statutory):** audit rights, pen-testing, breach notice to the fiduciary, deletion or return of data at the end of the contract. — [LiveLaw](https://www.livelaw.in/articles/third-party-data-processors-privacy-compliance-emerging-risks-digital-personal-data-protection-act2023-550596); [Taxmann DPA](https://www.taxmann.com/post/blog/data-processing-agreement-dpdp-act)

### Inferences
- **Roles:**
  - Dealer = Data Fiduciary for its customers' personal data: retailer and outlet names, proprietor names, phone numbers and GSTINs of proprietorships, where those identify individuals.
  - Our billing app = Data Processor, since we process on the dealer's instructions. We need a processor clause or DPA in our dealer Terms of Service.
  - Transferring the data into Diversey's portal is the dealer's disclosure to Diversey under its distributor contract. Diversey is then its own fiduciary.
  - We should not use the pushed data for our own purposes. If we did, we would become a fiduciary for that use.
  - Much secondary-sales data is about businesses, not individuals. DPDP covers only personal data, which reduces scope but does not remove it (sole proprietors, mobile numbers).
- **Portal password:** the password is not a customer's personal data, but it is the dealer's (or proprietor's) credential and a security secret.
  - On the dealer's PC (OS-protected store such as Windows DPAPI/Credential Manager, never synced to us): our exposure is minimal.
  - On our server: it becomes data under our control. A server compromise would expose many dealers' Diversey accounts and the customer data behind them. That raises Rule 6 expectations (encryption at rest, KMS, access logs kept 1 year, least privilege) and makes Rule 7 notification, and possibly CERT-In reporting, likely after an incident.
- **Notice and consent:**
  - The dealer should give its own customers a notice that their data may be shared with the manufacturer for scheme and claim processing. In practice this is part of the dealer's existing commercial relationship and the Diversey distributor agreement.
  - Our app should give the dealer a template notice and record the dealer's instruction to transfer.
- **Timeline for the build:** most obligations are not yet enforceable as of Dec 2026, but design for 13 May 2027 compliance now.

### Gaps
- I could not decode the official PIB/MeitY Rules PDF here. Verify the rule numbering (e.g. 6(1)(f)) and the exact text on meity.gov.in.
- I did not confirm whether MeitY has amended or advanced the 18-month timeline during 2026.
- I did not check CERT-In's 6-hour incident-reporting directions (2022), which apply separately to cyber incidents and should be checked for the cloud variant.

## 3. Portal Terms of Use and distributor agreements: automation and credential-sharing clauses; mitigation

### Takeaway
The live login page at indiacrm.solenis.com shows "Terms and Conditions of Use" for the "DERP". They apply alongside the Distributor Agreement with Diversey India Hygiene Pvt Ltd and prevail over it where the two conflict. Access is via "unique credentials provided to you", and the distributor is "solely responsible" for actions under them. The distributor "shall enter details of all sale invoices in the DERP". The text I could see did not show an explicit anti-bot or anti-scraping clause, but the full text and the dealer's signed agreement must be read. "Unique credentials" plus sole responsibility points toward a no-sharing expectation. That favours the on-PC, dealer-operated design and argues against us holding the password.

### Cited Findings
- The indiacrm.solenis.com page opens with "Welcome to DERP". Diversey "has enabled onboarding and allowed access to this DERP to you as an authorised Distributor to be accessed with the unique credentials provided to you. Distributor shall be solely responsible for the use of the DERP and actions taken thereon using the unique credentials provided." — [indiacrm.solenis.com](https://indiacrm.solenis.com/)
- The terms say Diversey fixes the Distributor/Dealer Price (DP) per product at its discretion. Distributors place orders in the DERP at DP and "shall enter details of all sale invoices in the DERP". Margins are set per SKU in the portal. One indexed version instead refers to an "ARC Price" and an "End-Customer Price", so the terms may have changed between versions. GST is charged at the applicable rate on the purchase price. — [indiacrm.solenis.com](https://indiacrm.solenis.com/)
- The /ebizwiz/ path serves an old eBizWiz CRM page saying it "will work with Microsoft Internet Explorer ver. 6.0 with Service Pack 2 or above only". This suggests a legacy web application. — [indiacrm.solenis.com/ebizwiz/](http://indiacrm.solenis.com/ebizwiz/)
- Indian courts have not ruled on whether ToS or robots.txt anti-scraping restrictions are enforceable. The CJEU (EU) has held that platforms can impose binding contractual limits. — [law.asia](https://law.asia/india-data-scraping-regulation/)
- Diversey India's General Terms & Conditions of Sale are published separately. I did not review them. — [Diversey GTCOS India](https://inte.solenis.com/globalassets/resources/terms--conditions-of-sale/diversey-gtcos-india-english.pdf)

### Inferences
- **Main contractual risk:** the dealer, not us, breaches its Distributor Agreement or DERP terms (e.g. credential sharing). Possible consequences: Diversey suspends portal access, rejects claims, or treats it as a breach affecting the distributorship. The dealer's claims money is at stake, so the downside lands on our customer.
- **Mitigations:**
  - Credentials stay only on the dealer's PC. We never see or transmit them. Better still, the dealer logs in manually and the helper only fills forms in the already-authenticated session.
  - The dealer reviews and clicks final Submit.
  - The helper only enters data the dealer would enter by hand, and never reads other accounts or bulk-exports.
  - Get the dealer's written authorisation (see section 5).
  - Tell the dealer to read clause X of its own agreement. Ideally the dealer, or we jointly, asks Diversey for written comfort or an official upload route.
  - No captcha or OTP bypass, no hidden or headless operation by default, human-rate pacing.
  - A kill switch if Diversey objects.
- **Cloud variant:** directly conflicts with "unique credentials" and sole distributor responsibility. Avoid it unless Diversey agrees in writing.

### Gaps
- I could not retrieve the full DERP Terms of Use text (attached or behind the page), so the presence or absence of a "no automated means" clause is not confirmed.
- I had no access to a sample Diversey India Distributor Agreement.

## 4. Does Diversey/Solenis or the eBizWiz vendor offer an API, EDI, bulk upload or DMS integration? How do other Indian manufacturers integrate DMS? Is asking for a file feed realistic?

### Takeaway
I found no public Diversey/Solenis API, EDI or bulk-upload offering for Indian distributor secondary sales or claims. The portal runs on eBizWiz CRM, a Mumbai-based CRM product (listed vendor Winmax Technologies Pvt Ltd), which advertises integration with "SAP, any ERP or other back-end software systems". The integration capability therefore probably exists on the vendor side and would have to be enabled by Diversey India IT. In Indian FMCG, brands often pull distributor data through DMS vendors (Botree, Bizom and others), including connectors that sit on Tally/Busy. Asking Diversey for an Excel/CSV upload template, or permission to use one, is a realistic and low-cost request.

### Cited Findings
- eBizWiz CRM is a Mumbai-headquartered CRM, "since 1995". Vendor listed as Winmax Technologies Pvt Ltd. Features include "Integration With Apps – integrate with SAP, any ERP or other back-end software systems", "Export Data", and SaaS on cloud. No dealer portal, API or Excel import is listed. — [SoftwareSuggest](https://www.softwaresuggest.com/ebizwiz-crm); [TechnologyCounter](https://technologycounter.com/products/ebizwiz-crm)
- An older eBizWiz slide deck lists reseller, factory and franchise segments and claims "more than 500 back-office operations". It is undated. — [SlideShare eBizWiz CRM](https://www.slideshare.net/slideshow/ebizwiz-crm/10464587)
- EbizIndia Consulting (Kolkata) is a different company with a similarly named "EbizIndia Portal" offering API integration. It is not evidently the eBizWiz vendor, so don't confuse the two. — [ebizindia.com](https://ebizindia.com/software-development-services.php)
- Solenis's supplier-facing system is the Coupa Supplier Portal, which is procurement and separate from the distributor DERP. — [Solenis suppliers](https://www.solenis.com/en/suppliers)
- Botree FlexiDMS (announced around 2023) pulls secondary-sales and inventory data from distributors' Tally and Busy accounting software. It uses background sync and AI/ML field mapping, so brands get the data "without disrupting" distributors who prefer their accounting tools to a full DMS. Botree claims 60+ blue-chip clients. — [Devdiscourse](https://www.devdiscourse.com/article/technology/2616217-botree-software-unveils-flexidms-that-seamlessly-integrates-with-a-distributors-accounting-software-for-visibility-into-la); [SourceForge Botree FlexiDMS](https://www.sourceforge.net/software/product/Botree-FlexiDMS)
- Botree DMS is an end-to-end FMCG distribution management system for secondary sales, with ERP integration. Bizom is widely used in Indian FMCG for orders, inventory, and schemes and claims management. — [SourceForge Botree DMS](https://sourceforge.net/software/product/Botree-DMS/); [Listium DMS list](https://listium.com/@harshit/134646/10-distribution-management-systems-to-transform-your-business-in-2025)
- Indian FMCG distributors track primary sales (manufacturer to distributor) and secondary sales (distributor to retailer) separately. — [Tally Solutions](https://tallysolutions.com/erp-software/which-erp-is-ideal-for-indian-fmcg-distributors-with-schemes-discounts-and-van-sales-tracking/)

### Inferences
- **Precedent:** brands already accept third-party software extracting distributor data and pushing it to the brand (FlexiDMS on Tally/Busy). "Our billing app feeds Diversey's DMS" is therefore a familiar ask, not an exotic one.
- **Realistic asks to Diversey India (sales ops / IT), in order of ease:**
  1. Confirm in writing that the dealer may use assistive software to fill its own DERP entries.
  2. Provide the Excel/CSV bulk-upload template, if eBizWiz has one enabled.
  3. Accept a monthly file by email/SFTP.
  4. Provide API access through the eBizWiz vendor.
- Small vendors rarely get option 4 quickly. Options 1 and 2 are achievable through the dealer's area sales manager.
- Design our export so that one canonical "secondary sales + claims" dataset can drive any of these: browser fill now, file upload or API later.

### Gaps
- I found no public documentation of a DERP bulk-upload feature, API or EDI. Only the dealer, by looking for "Import/Upload" in the portal, or Diversey can confirm this.
- I did not confirm Winmax Technologies' official website or whether it still maintains eBizWiz.
- I did not confirm which DMS, if any, Diversey India uses beyond DERP/eBizWiz.

## 5. Recommended wording: dealer authorisation/consent and manufacturer approach letter

### Takeaway
No source supplied ready-made wording. The drafts below are my own, based on the findings above. They are templates for a lawyer to adapt, not vetted legal text.

### Cited Findings
- The drafts rely on the sourced points above:
  - DERP "unique credentials" and sole distributor responsibility, and the duty to enter all sale invoices. — [indiacrm.solenis.com](https://indiacrm.solenis.com/)
  - The DPDP processor contract requirement (s.8(2)) and security clauses (Rule 6). — [Chambers](https://chambers.com/articles/data-processing-agreement-under-dpdp-act-2023-key-clauses-for-business-compliance); [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)

### Inferences
**A. Dealer authorisation (in-app click-wrap plus signed PDF), draft:**
> I, [Name], [designation] of [Dealer firm, GSTIN], an authorised distributor of Diversey India Hygiene Pvt Ltd, instruct and authorise [Our Company] software ("Helper") to prepare and fill, on my computer and in my own logged-in session, entries of my firm's secondary sales invoices and claims into the Diversey DERP/eBizWiz portal, using data from my firm's records in [App]. I confirm that: (1) I will log in myself, and my portal credentials remain stored only on my device and are not shared with [Our Company]; (2) I will review every entry and personally click the final Submit; (3) I have checked that this use is permitted under my Distributor Agreement and the DERP Terms of Use, or I have obtained Diversey's permission; (4) [Our Company] processes my customers' data only on my instructions as my data processor and will not use it for any other purpose; (5) I may withdraw this authorisation at any time in Settings, and the Helper will stop immediately. I remain responsible for the accuracy of submitted entries.

Also include in our ToS/DPA:
- processor role and processing only on the dealer's instructions;
- security measures;
- breach notice to the dealer without delay (we suggest within 24–48h so the dealer can meet the 72h Board report);
- no sub-processing without notice;
- deletion on termination;
- an audit/log retention period of at least 1 year;
- a liability cap;
- a clause disclaiming responsibility for portal changes or rejections.

**B. Approach letter to Diversey India (sent by the dealer, or jointly), draft:**
> Subject: Request for approved method to submit monthly secondary sales and claims – [Dealer name, Distributor code]
> Dear [ASM / Channel Ops / IT],
> We enter all sale invoices and claims into DERP each month as required. To reduce manual re-keying errors, our billing software [App, by Our Company] can prepare these entries directly from our GST invoices. We request: (a) written confirmation that we may use this assistive tool on our own PC, operated by our staff, with our credentials never leaving our premises and every submission confirmed manually; and/or (b) the DERP bulk-upload (Excel/CSV) template or file specification; and/or (c) contact with your eBizWiz/DMS team about an approved file or API feed. The tool does not access any data other than our own account, does not bypass any security control, and runs at normal user speed. We are happy to demonstrate it and to follow any conditions Diversey specifies.
> Regards, [Dealer]

### Gaps
- None of this wording has been reviewed by counsel. Do not use it as final.
