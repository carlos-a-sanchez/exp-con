## Why

Users can create DRAFT expenses (AI scans, manual entries) but cannot remove them, so abandoned empty manual drafts, failed or duplicate scans and mistaken entries pile up in the Drafts list. Users need to discard a draft safely, without any effect on budgets or card balances (extends PRD FR-1.4, FR-1.7).

## What Changes

- Add a "Delete" action to the draft review screen (`/drafts/:id`), to each row of the Drafts list, and to DRAFT rows of the Expenses screen (07c). APPROVED rows never show it.
- Add a confirmation `v-dialog` naming the merchant (or "(No merchant)") and total in formatted cents; Cancel is the default action.
- Add `delete(uid, id)` to the draft service (`deleteDoc` on `users/{uid}/expenses/{id}`); nothing else is read or written (no `monthlyBudgets`, `categories` or `monthlyStatements` documents).
- Add a "Delete empty drafts" bulk action on the Drafts list: after confirmation, removes every draft with no items and no merchant. Selection is a pure function.
- After deleting from the review screen: discard (do not flush) pending debounced edits, never recreate the document, navigate to the Drafts list showing "Draft deleted."
- Clear the Scan Ticket success card when it points at a deleted draft.
- Delete failures show an error and keep the draft in place.
- Receipt files in Storage are kept (possible reprocessing); orphan cleanup and multi-select delete are out of scope.
- No data model, rules or Cloud Function changes. Existing rules already allow owner deletion of non-APPROVED expenses; add emulator tests to lock this in.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `expense-draft-review`: adds draft deletion (single and bulk empty), confirmation, post-delete navigation and failure handling.
- `expenses-list`: DRAFT rows offer Delete; APPROVED rows never do.

## Impact

- **Delivery phase**: Phase 2 (AI Receipt Capture & Drafts).
- **Code**: `src/domain/draft.ts` (pure `selectEmptyDrafts`), `src/services/expenseDraftService.ts` and `firebaseExpenseDraftService.ts` (`delete`), `src/stores/drafts.ts` (`remove`, `removeEmpty`, pending-save cancellation), `src/stores/receipts.ts` (clear on delete), `src/views/DraftReviewView.vue`, `src/views/DraftsView.vue`, `src/views/ExpensesView.vue`, a new shared confirm-delete dialog component.
- **Firestore data model**: none. **Security rules**: none changed; new emulator tests only. **Cloud Functions contracts**: none.
- **Dependencies**: none new (Vuetify `v-dialog`, `v-menu`, `v-snackbar`).
- **Affected teams**: frontend (expense/draft screens); QA for emulator rule tests.

## Rollback plan

Purely additive client change with no schema migration. Revert the change commit (or hide the Delete buttons); deleted drafts are not recoverable, but no budget or statement data is ever touched, so no data repair is needed.
