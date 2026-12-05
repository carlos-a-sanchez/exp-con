# Proposal

## Why

Some expenses have no usable receipt: cash purchases without a ticket, blurry photos, AI extraction failures, or one-off spends such as tips. Users cannot record them today because every DRAFT is created by the AI extraction path. Manual entry reuses the existing human-in-the-loop draft editor and the `approveExpense` transaction (Story 07b; extends PRD FR-1.4, FR-1.5, FR-1.7).

## What Changes

- Add a "Manual expense" action beside Scan Ticket: a secondary FAB/menu on xs/sm and a button on md+. It creates an empty DRAFT (`source: "MANUAL"`, `receiptImageUrl: null`, today's date, `monthKey` of today, no items, `paymentMethod: null`, `creditCardId: null`, `totalAmount: 0`) and opens its review screen.
- Reuse the Story 07 draft editor unchanged for merchant, date, items, categories and payment method. The image pane is already hidden when `receiptImageUrl` is `null`; this change verifies it for manual drafts and ensures no "Try Again" action exists on them.
- Add `ExpenseDraftService.createManual(uid)` (client-side `addDoc`) returning the new expense id.
- Tighten Firestore rules so an expense written with `status: "APPROVED"` must have a valid `paymentMethod` and non-empty `items`, regardless of `source`. Today `firestore.rules` only blocks edits of already-APPROVED expenses.
- `approveExpense` (Story 08) is reused unchanged.
- Nothing is removed. No **BREAKING** changes.

Delivery phase: 2 (AI Receipt Capture & Drafts), as a non-AI entry into the draft flow.

## Capabilities

### New Capabilities
- `manual-expense-entry`: Creating an empty manual DRAFT from the shell, its `source: "MANUAL"` shape, absence of receipt image and "Try Again", and the no-balance-effect guarantee until approval.

### Modified Capabilities
- `expense-approval`: Adds the data-layer guarantee that an APPROVED expense write requires a valid payment method and non-empty items.

## Impact

- **Firestore data model**: `source` and nullable `receiptImageUrl` already exist in `shared/types.ts` and are used by `DraftsView`. No new fields, collections or indexes. Migration note: no migration; existing docs are already `source: "AI"` (docs missing `source` are rendered as Manual by `DraftsView`, so verify none exist).
- **Security rules**: new validation on writes with `status == "APPROVED"` in `firestore.rules`; new emulator tests. Owner-only access unchanged.
- **Cloud Functions**: none; callable contracts unchanged.
- **Code**: `src/services/expenseDraftService.ts` + Firebase impl, `src/stores/drafts.ts`, `src/components/AppShell.vue` (action), `src/domain/draft.ts` (empty-draft factory, pure), `src/views/DraftReviewView.vue` (verification only), `rules-tests/`.
- **Affected teams**: frontend (app shell and drafts), platform/security (Firestore rules).

## Rollback plan

Revert the UI action (the draft editor already tolerates manual drafts) and the rules change; both are additive. Existing MANUAL drafts remain valid documents and can still be edited, approved or deleted. If the rules change blocks legitimate approvals, revert `firestore.rules` alone and redeploy.
