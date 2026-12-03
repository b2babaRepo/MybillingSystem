# AI accuracy samples

A golden set for checking the app's AI readers before a prompt or model change ships. Each sample is a real
customer list or supplier bill, with the right answer written next to it.

```
ai-samples/
  lists/   customer lists: name.txt (typed or a voice note written out) or name.jpg/.png/.webp (a photo)
  bills/   supplier bills: name.jpg/.png/.webp/.pdf
           each sample has name.expected.json beside it
```

Run it from the repository root:

```
dotnet run --project backend/tools/GroceryKhata.AiCheck -- ai-samples --report ai-report.md --min 90
```

- With `ANTHROPIC_API_KEY` set, the Claude readers run with the app's own prompts and models. Pick other models with
  `Ai__Model`, `Ai__PhotoModel` and `Ai__QuickPhotoModel` to compare them on the same set.
- Without a key, typed lists run through the free rules reader and photos are skipped.
- The exit code is 1 when the overall score is under `--min`.

## Writing an answer

Only the fields you write are checked, so an answer can be as short as names and quantities. A line's `name` can
hold several words people use for it ("aata atta आटा"); a read line counts as that item when they share a word.

A list (`unit`: Kg, G, Litre, Ml, Packet, Piece, …):

```json
{ "lines": [ { "name": "aata atta", "quantity": 2, "unit": "Kg" } ] }
```

A bill (`medical` reads it as a medical shop's bill, with batch and expiry):

```json
{ "medical": true, "supplierName": "Shree Pharma", "billNo": "SP/1234", "grandTotal": 1543.50,
  "lines": [ { "name": "Dolo 650 Tablet", "quantity": 10, "rate": 24.50, "mrp": 34, "gstRate": 5,
               "batchNo": "DOBS3975", "expiryMonth": "11/2027" } ] }
```

Numbers must match to the paisa; text ignores case, spaces and punctuation; expiry dates match in any form
("11/2027", "NOV-27").

## What to collect

Aim for 100–200 real samples per kind, across Hindi, Gujarati, English and Hinglish, neat and messy handwriting,
printed and handwritten bills, and phone photos taken in shop light. Remove customers' phone numbers before
saving a photo here. `bills/example-medical.expected.json` shows the format and has no photo yet, so it is skipped.
