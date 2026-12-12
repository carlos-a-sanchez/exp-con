# 0020 Ticket rejected by gemini

## Original issue
A real, legible receipt (City Market) was rejected as unreadable, even though Gemini could read it. The photo showed the items, prices and total, but no purchase date.

The extractor requires a date in `YYYY-MM-DD` format. When the date is missing or malformed, `normalizeExtraction` in `shared/receipt.ts` returns `UNREADABLE`. The function then fails with `failed-precondition` and the reason `UNREADABLE`.

We first checked whether the app downsized the image. It doesn't. The photo is uploaded and sent to Gemini as is. There is no resize or compression code in `src/` or in `extractReceipt.ts`.

## Action taken
In `functions/src/geminiReceiptExtractor.ts`, the prompt now says: if no date is visible on the receipt, use today's date. The date is generated at call time in `YYYY-MM-DD` format.

## Status and notes
- Not yet confirmed against the same ticket. Restart the emulators and scan it again.
- If it still fails, the next steps are:
  - Log the raw Gemini response.
  - Relax two other strict checks in `normalizeExtraction`: amounts with more than two decimals are rejected, and one malformed line rejects the whole receipt.
- The user can still change the date in the draft review screen.
