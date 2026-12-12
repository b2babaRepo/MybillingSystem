# BUSY GSTR-1 dashboard: what they do, what we have, what to build

Source: BUSY webinar "GSTR-1 Dashboard in BUSY MAGIC" (YouTube kEJrILkCl88, 23:49, Hindi). Frames below are from the video.

## What BUSY shows

![The five jobs on one dashboard](busy-gstr1/01-five-jobs.jpg)

One screen (GST → GSTR-1 Dashboard) with three blocks and a month picker:

![BUSY's GSTR-1 dashboard](busy-gstr1/02-dashboard.png)

| Block | Buttons | What it does |
|---|---|---|
| View & upload | View GSTR-1, Upload GSTR-1, Reset GSTR-1, and the same three for IFF | Shows the month section by section (B2B, B2CL, exports, SEZ…), uploads it to the GST portal, or wipes an upload to redo it |
| Download & reconcile | Download GSTR-1, Download GSTR-1A, Reconcile GSTR-1 | Pulls what is on the portal and compares it with the books |
| File return | Authorised signatory + PAN, return period, "File nil GSTR-1" switch, Step 1 Generate summary → Step 2 View summary → Step 3 File with EVC (OTP) | Files the return from inside BUSY, OTP to the signatory's phone |

![GSTR-1 by section](busy-gstr1/03-view-gstr1-sections.jpg)

Before an upload, a filter box sets the month, how party names show, special characters to strip (the portal rejects them), and options: skip the HSN summary, skip the document summary, include delivery challans, show exempt/nil supplies apart, use the place of supply from the shipping address.

![eReturn filters](busy-gstr1/04-ereturn-filters.png)

The upload can go direct to the portal, or as a JSON, CSV or Excel file to upload by hand. BUSY tells you to reconcile first, because an upload can't be edited later.

![Upload choice](busy-gstr1/05-upload-choice.png)

With no sales in the month, the "File nil GSTR-1" switch skips steps 1 and 2 and goes straight to EVC filing.

![Nil return](busy-gstr1/06-nil-return.png)

The problems they say it solves: sales not ready, books and portal not matching, switching between the software and the portal, quarterly (IFF) filers, manual uploads.

![Owner questions](busy-gstr1/07-owner-questions.png)
![Before and after](busy-gstr1/08-before-after.png)

## What we have today

| BUSY | Us |
|---|---|
| View GSTR-1 by section | ✅ Month page: B2B, B2C, credit notes (9B), HSN (12), documents (13), with checks that list what to fix first (missing GSTIN, wrong HSN rate, and so on) |
| Upload as JSON / Excel | ✅ GSTR-1 JSON (portal offline-tool format), sales register CSV, Tally files and a summary for the CA |
| Strip special characters, skip HSN/doc summary | 🟡 Our JSON is built clean; no options to switch sections off |
| Direct upload to portal, reset upload | ❌ Needs a GSP (GST Suvidha Provider) licence and its API |
| Download GSTR-1 / 1A from portal and reconcile | ❌ We match GSTR-2B for purchases, but not GSTR-1 for sales |
| File with EVC OTP | ❌ Needs a GSP too |
| Nil return | ❌ No prompt; an empty month just gives an empty file |
| IFF for quarterly (QRMP) filers | ❌ We assume monthly filing |
| Generate → view → file steps | 🟡 We show the month, but there's no "filed" step: nothing records that the month went in, or warns when a filed month's bill changes |

## What to build, in order

1. **Mark the month filed, and guard it.** Add a "Filed" step on the month page that takes the ARN and date. After that, editing or cancelling a bill in that month warns: "GSTR-1 for October is filed. This change has to go in the next return as an amendment (GSTR-1A or Table 9A)." The month page then shows "Filed on 11 Nov, ARN …", and the dashboard shows which months are pending. This closes BUSY's "what if books and portal don't match" problem at the source, and costs no GSP fees.
2. **Reconcile with the portal by file.** Let the owner (or their CA) upload the GSTR-1 JSON downloaded from the portal, and compare it invoice by invoice with our books: matched, amount differs, on the portal but not in our books, in our books but not on the portal. It works like our GSTR-2B match, with no portal login needed.
3. **Quarterly filers (QRMP).** Add a setting for monthly or quarterly filing. Quarterly shops get an IFF JSON with only B2B invoices for months 1 and 2, and a full GSTR-1 at the quarter's end. Most small shops file quarterly, so this matters more to our users than to BUSY's.
4. **Nil return prompt.** When a month has no sales, say so, and give the two ways to file it: by SMS (send "NIL R1 GSTIN MMYYYY" to 14409, then confirm with the code) or on the portal.
5. **Upload options.** Add switches for the HSN summary, the document summary, and exempt supplies shown apart, plus a "check before upload" list that blocks the download while a check is still red.
6. **Later, only with a GSP partner:** direct upload, download from the portal, reset, and EVC filing. These need a GSP agreement, API costs, and the signatory's portal session/OTP. Until then, files plus clear steps do the job.

## Where we can be better than BUSY

- **One clear path, not 9 buttons:** Check → Fix → Download → Mark filed, with the next step lit up. Shown in Hindi, Gujarati and English on a phone.
- **Due-date nudges:** remind the owner before the 11th (monthly) or the 13th (quarterly), with the count of red checks still open.
- **The CA as a guest:** our accountant access already lets the CA see the month. Let them mark it filed and enter the ARN themselves.
- **Fix it at the source:** our checks run when a bill is saved (HSN, GSTIN), so less is left to fix at month end.

Suggested first piece: **1 + 4** (mark filed, guard filed months, nil prompt). Then 2, then 3.

## Built: items 1 and 4 (11 Dec 2026)

- **Mark the month filed:** the GST screen has a "Filed GSTR-1 on the portal? Mark it here" box, with the ARN and the date filed. It shows only for shops with a GSTIN. Once marked, the month shows "GSTR-1 filed on … · ARN …", with an undo.
- **Guard the filed month:** cancelling a bill from a filed month asks first, as the change must go in a later return as an amendment. The month also counts the bills changed after filing and says to show them in Table 9A or 9C.
- **Nil return:** a month with no sales shows the exact SMS ("NIL R1 <GSTIN> <MMYYYY>" to 14409) and the portal path, and the button reads "Mark nil return filed".
- Test: `GstFilingTests`.

| Marked filed | Nil return prompt | Warning before cancelling a bill of a filed month |
|---|---|---|
| ![](busy-gstr1/ours-01-filed.jpg) | ![](busy-gstr1/ours-02-nil-return.jpg) | ![](busy-gstr1/ours-03-cancel-warning.jpg) |

Not covered yet: a new bill back-dated into a filed month doesn't warn when it is saved. It is still counted as "changed after filing" on the month.
