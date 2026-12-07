# Tasks

## 1. Domain: empty draft selection (pure unit tests)

- [x] 1.1 Write failing tests in `src/domain/draft.test.ts` for `selectEmptyDrafts`: no items + blank/whitespace merchant selected; items present or merchant set not selected (spec: Delete empty drafts / Only empty drafts are removed)
- [x] 1.2 Implement `selectEmptyDrafts` in `src/domain/draft.ts` and make 1.1 pass
- [x] 1.3 Refactor: reuse the predicate wherever "empty draft" is checked (e.g. enable state of the bulk action)

## 2. Store and service (unit tests with fake service)

- [x] 2.1 Add `delete(uid, id)` to the `ExpenseDraftService` interface and update fake services in existing store/view tests
- [x] 2.2 Write failing `drafts.test.ts` tests for `remove(id)`: calls service delete with uid and id; success returns true (spec: Confirmed delete from the list)
- [x] 2.3 Write failing tests: removing the open draft cancels the pending debounce timer without saving, never calls `save`, and does not set `notFound` (spec: Pending edits are discarded)
- [x] 2.4 Write failing tests: delete failure sets `deleteError`, returns false, and keeps the item listed; for an open draft it is re-opened (spec: Delete failure)
- [x] 2.5 Write failing tests: successful delete resets `receipts.result` only when `expenseId` matches (spec: Scan Ticket card cleared)
- [x] 2.6 Write failing tests for `removeEmpty()`: deletes only drafts from `selectEmptyDrafts`; partial failure sets an error and reports remaining (spec: Partial bulk failure)
- [x] 2.7 Implement `remove` and `removeEmpty` in `src/stores/drafts.ts` (`allSettled` for bulk) and make 2.2-2.6 pass
- [x] 2.8 Write failing `src/services/firebaseExpenseDraftService.test.ts` test that `delete` calls `deleteDoc` on `users/{uid}/expenses/{id}` only
- [x] 2.9 Implement `delete` in `src/services/firebaseExpenseDraftService.ts` and make 2.8 pass
- [x] 2.10 Refactor store delete helpers for duplication; run `npm run test` for the touched files

## 3. UI components (Vue Test Utils)

- [x] 3.1 Write failing tests for `ConfirmDeleteDialog.vue`: shows merchant (or "(No merchant)") and formatted total, Cancel emits cancel without delete, Confirm emits confirm (spec: Dialog names the draft, Cancel keeps the draft)
- [x] 3.2 Implement `src/components/ConfirmDeleteDialog.vue` and make 3.1 pass
- [x] 3.3 Write failing `DraftReviewView.test.ts` tests: Delete shown for a draft; confirm calls `remove`, then navigates to drafts with the deleted notice; cancel does nothing (spec: Navigate after delete)
- [x] 3.4 Implement Delete in `DraftReviewView.vue` (app bar icon on xs/sm, button next to Approve on md+) and make 3.3 pass
- [x] 3.5 Write failing `DraftsView.test.ts` tests: per-row delete with confirmation removes the row action target; click on the action does not navigate; "Draft deleted." notice from the query; "Delete empty drafts" confirm/cancel and disabled when none empty (spec: Delete empty drafts)
- [x] 3.6 Implement row action (`v-menu` on xs/sm, icon on md+), notice and bulk button in `DraftsView.vue` and make 3.5 pass
- [x] 3.7 Write failing `ExpensesView.test.ts` tests: Delete shown on DRAFT rows only, APPROVED rows have none; confirm calls `remove` (spec: Delete drafts from the list)
- [x] 3.8 Implement Delete on DRAFT rows in `ExpensesView.vue` (list and table layouts) and make 3.7 pass
- [x] 3.9 Write a failing test that `ExpenseDetailView` (APPROVED) renders no delete action, then confirm it passes (spec: Approved expenses cannot be deleted)
- [x] 3.10 Refactor views to share the dialog wiring; run view tests

## 4. Firebase emulator rules tests

- [x] 4.1 Add to `rules-tests/drafts.rules.test.ts`: owner deletes a DRAFT and `monthlyBudgets`/`monthlyStatements` docs remain identical (spec: Draft deletion does not affect balances)
- [x] 4.2 Add: owner delete of an APPROVED expense is denied (spec: Approved expenses cannot be deleted)
- [x] 4.3 Confirm another user and unauthenticated client are denied delete of `users/{A}/expenses/{id}` (spec: Unauthorized delete)
- [x] 4.4 Run `npm run test:emulator`; no rules changes expected, so any failure signals a regression

## 5. Verification

- [x] 5.1 Run `npm run test`, type-check and lint; fix failures
- [x] 5.2 Manual check with `npm run dev`: delete from review and list on mobile and desktop widths, bulk delete, Scan Ticket card cleared, APPROVED rows have no delete
