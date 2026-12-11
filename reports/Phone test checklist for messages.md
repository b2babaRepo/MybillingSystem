# Phone test: success and failure messages

Use a real Android phone with Chrome, signed in to **apnakaarobar.com** as a test shop (not a real shop's data). Set the app language to **हिंदी**. If the old screens still show, close the app fully and open it again once.

For each line, tick ✅ or write what you saw. A screenshot helps for anything that looks wrong.

## 1. Messages show and are readable

| # | Do this | You should see | ✅ / notes |
|---|---|---|---|
| 1 | Bill → add any item → **बिल सेव करें** | Green "✓ बिल सेव हुआ: ₹…" just above the bottom tabs; goes away by itself in about 4 seconds | |
| 2 | Khata → **+ ग्राहक जोड़ें** → name → save | Green "ग्राहक जुड़ गया: <name>" | |
| 3 | Open that customer → **उधार दें** → ₹10 → save | The khata's own bar "सेव हो गया ₹10 · वापस लें" (no second message on top of it) | |
| 4 | On that entry → **हटाएँ** → confirm | Green "<name> की ₹10 की एंट्री हटा दी" | |
| 5 | Suppliers → **सप्लायर जोड़ें** → name → add | Green "सप्लायर जुड़ गया: <name>" | |
| 6 | Items → open any item → change price → save | Green "<item> सेव हो गया" | |
| 7 | Expenses → type "चाय 20" → पढ़ें → save | Green "हो गया" | |
| 8 | Settings → change anything → save | Green "सेव हो गया" (or the setting's own words) | |
| 9 | On any green message, tap **×** | It closes at once | |
| 10 | Is the text big enough to read at arm's length? Does the message cover a button you needed? | Readable; nothing needed is hidden for long | |

## 2. Failures say why, in Hindi

| # | Do this | You should see | ✅ / notes |
|---|---|---|---|
| 11 | Suppliers → add with the name empty (or another required box empty) → add | Red "✕ भरी गई जानकारी ठीक नहीं — …"; it **stays** until you tap × | |
| 12 | Profile → email → type an email another test account already verified → send code | Red "यह ईमेल किसी दूसरे खाते पर पहले से है।" | |
| 13 | Any red message | Starts in Hindi; no long English-only error | |

## 3. No internet (aeroplane mode)

| # | Do this | You should see | ✅ / notes |
|---|---|---|---|
| 14 | Turn on **aeroplane mode** → Bill → save a small bill | Grey "फ़ोन में सेव हो गया। इंटरनेट आते ही अपने-आप भेज देंगे।"; header shows **🕐 1 सिंक बाकी** in amber | |
| 15 | Still offline → write ₹5 udhaar for a customer | Header **🕐 2 सिंक बाकी** | |
| 16 | Turn aeroplane mode **off**, wait up to a minute (or tap the header pill) | Green "रुकी हुई 2 एंट्री भेज दी गईं।"; header back to "सब सिंक" | |
| 17 | Close the app while offline with entries waiting, reopen with internet | Entries are sent; nothing lost | |

## 4. Back button

| # | Do this | You should see | ✅ / notes |
|---|---|---|---|
| 18 | Tap your initial (top right) → press the phone's **Back** | The menu closes; you stay on the same page | |
| 19 | Open any bottom panel (e.g. add customer) → **Back** | The panel closes | |
| 20 | Open the menu → **My profile** → **Back** | Back on the page you started from, in one press | |

## 5. Note anything else

- A message in English where Hindi was expected (copy the words).
- A save that worked but said nothing, or said "done" when it didn't save.
- A message that stayed too short to read, or would not go away.
