# Proposal

## Why

Story 06 creates AI-extracted DRAFT expenses, but the user can neither see nor correct them: the Scan Ticket screen only shows "Receipt scanned". AI output is fallible (wrong amounts, missing categories, no payment method), and the domain invariant is that nothing unapproved reaches the ledger (PRD FR-1.5). A human-in-the-loop review and editing screen is the prerequisite for approval (Story 08) and manual entry (Story 07b).

## What Changes

- Add a **Drafts list** route (`/drafts`) listing the user's DRAFT expenses in real time (merchant, date, total in cents, source label), and a **Draft review** route (`/drafts/:expenseId`).
- Add a responsive review screen: split pane (receipt image beside the editor) on `md+`; stacked layout on `xs/sm` with the receipt image in a zoomable `v-dialog` opened from a thumbnail above the item cards. The image pane is omitted when `receiptImageUrl` is `null`.
- Allow editing merchant, date, payment method, and per item: description, amount, category; add and delete items.
- Payment method selection: Cash, Debit Card, Credit Card; Credit Card requires choosing an active card via the existing `CreditCardSelector`. Switching away from Credit Card clears `creditCardId`.
- Recompute `totalAmount` as the exact sum of item amounts in integer cents on every edit; `monthKey` follows `date`.
- Persist edits to the draft document only (`status` stays `DRAFT`); no budget or card balance is touched.
- Expose an Approve button whose enabled state reflects draft validity (items present, every item has a category and a positive amount, payment method chosen, card chosen when Credit Card). The approval transaction itself is Story 08 and is NOT implemented here.
- After a successful extraction on Scan Ticket, link to the new draft's review screen. Add a "Drafts" button on Scan Ticket (primary navigation stays at four destinations, as with Categories and Templates).
- Phase: **2 (AI Receipt Capture & Drafts)**.

## Capabilities

### New Capabilities
- `expense-draft-review`: listing DRAFT expenses, reviewing the receipt image, editing draft fields/items/payment method with exact integer-cent totals, and the approval-readiness rules.

### Modified Capabilities

(none; `receipt-extraction` requirements are unchanged, only the Scan Ticket success card gains a link covered by the new spec)

## Impact

- **Firestore data model**: no new collections or fields. Writes `users/{uid}/expenses/{expenseId}` fields already defined by Story 06 (`merchant`, `date`, `monthKey`, `paymentMethod`, `creditCardId`, `items[]`, `totalAmount`, `updatedAt`). `items[].categoryId` may be `null` in a draft (not yet in an approved expense). No migration needed.
- **Security rules**: existing owner-only wildcard on `users/{userId}/**` already covers draft read/write; add emulator tests proving a non-owner cannot read or write drafts. Approved-expense validation remains Story 12.
- **Cloud Functions**: none; no callable contract changes.
- **Frontend**: new `domain/draft.ts` (pure edit/validation logic), `expenseDraftService` + Firebase implementation, `drafts` Pinia store, `DraftsView`, `DraftReviewView`, router and navigation updates, `ScanTicketView` link. No new dependencies (Vuetify only).
- **Affected teams**: frontend (UI/state), QA (emulator rules tests), product (review UX).
- **Rollback plan**: the change is additive and client-only. Revert the commit (routes, views, store, service); drafts in Firestore are untouched in shape, so no data rollback is needed. Edited drafts remain valid under the Story 06 shape.
