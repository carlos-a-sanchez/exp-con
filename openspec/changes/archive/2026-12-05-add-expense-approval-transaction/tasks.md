# Tasks

## 1. Approval domain logic (pure unit tests, no Firebase)

- [x] 1.1 Add `MonthlyStatement` to `shared/types.ts`; verify with `npx vue-tsc --noEmit`
- [x] 1.2 RED: `src/domain/approval.test.ts` for per-item category deduction (A 1250+749, B 3000 -> A 1999/8001/GREEN, B 3500/500/YELLOW), shared-category summing, untouched other categories, and RED at 100% — spec "Per-item category budget deduction"; run `npx vitest run src/domain/approval.test.ts` and confirm failure
- [x] 1.3 GREEN: implement `computeApproval` category part in `src/domain/approval.ts` reusing `recomputeCategory`/`sumCents`; tests from 1.2 pass
- [x] 1.4 RED: tests for month aggregates (14000 + 1500 -> 15500, YELLOW of 20000) and statement effect (CREDIT_CARD increments both fields, null statement starts at zeros, CASH/DEBIT produce no statement) — specs "Monthly budget aggregates", "Credit card statement effect"
- [x] 1.5 GREEN: implement aggregates and statement output; tests pass
- [x] 1.6 RED: tests for typed errors `NOT_READY`, `ALREADY_APPROVED`, `BUDGET_MISSING` (message names the month), `CATEGORY_MISSING` (names the category) — specs "Draft not ready", "Missing budget or card handling", "Approved expenses are immutable"
- [x] 1.7 GREEN: implement error paths; REFACTOR for shared helpers; `npx vitest run src/domain` green

## 2. Service and store (unit tests with fakes)

- [x] 2.1 Define `ExpenseApprovalService` and `ApprovalError` in `src/services/expenseApprovalService.ts`; verify with `npx vue-tsc --noEmit`
- [x] 2.2 RED: extend `src/stores/drafts.test.ts` for `approve(id)`: flushes pending save first, sets `approving`, success clears working copy and removes the draft from the list, `ApprovalError` sets `approveError` and keeps the draft, double call ignored — specs "Approve action in the review screen", "Re-approval rejected"
- [x] 2.3 GREEN: implement `approve` in `src/stores/drafts.ts` with `setExpenseApprovalService`; abort if the pre-approval save failed; tests pass
- [x] 2.3a Add test and fix: approving resets the `receipts` store result when it belongs to the approved draft (Scan Ticket success card disappears) — spec "Scan Ticket result cleared"; `npx vitest run src/stores/drafts.test.ts` passes
- [x] 2.4 Implement `src/services/firebaseExpenseApprovalService.ts` (`runTransaction`: reads first, `computeApproval`, then writes; `approvedAt: serverTimestamp()`), with a mocked-SDK unit test asserting read-before-write order and write payload shapes, following `firebaseExpenseDraftService.test.ts`
- [x] 2.5 Wire the service in `src/main.ts`; verify with `npm run build`

## 3. Review screen wiring (Vitest + Vue Test Utils)

- [x] 3.1 RED: update `src/views/DraftReviewView.test.ts`: Approve click calls `drafts.approve`, shows loading and disables during approval, success navigates to `/drafts` with confirmation, failure shows the error alert and re-enables — specs "Approve success", "Approve failure"
- [x] 3.2 GREEN: replace the `onApprove` placeholder in `DraftReviewView.vue` with store call, `:loading`, error `v-alert`, snackbar and navigation; tests pass

## 4. Card itemized charges (Vitest + Vue Test Utils)

- [x] 4.1 RED: `src/domain/cardCharges.test.ts` for month total sum and filtering helper — spec "Card itemized charge list"
- [x] 4.2 GREEN: implement `src/domain/cardCharges.ts`; tests pass
- [x] 4.3 Define `CardChargesService` and `firebaseCardChargesService.ts` (equality-only query on status, creditCardId, monthKey) with a mocked-SDK unit test asserting the query constraints
- [x] 4.4 RED: `src/views/CardChargesView.test.ts` for items table/list rows, month total, empty state, category names from the categories store, and `md+` table vs `xs/sm` list — specs "Card drill-down", "No charges"
- [x] 4.5 GREEN: implement `CardChargesView.vue`, route `/cards/:cardId/charges` in `src/router/index.ts` (with router test), and a link from `CardsView.vue`; wire in `src/main.ts`; tests pass; `npm run test` green
- [x] 4.6 REFACTOR naming and error handling to match existing store/service conventions with all tests green

## 5. Firestore rules and transaction tests (Firebase Emulator Suite, `npm run test:emulator`)

- [x] 5.1 RED: `rules-tests/approveExpense.rules.test.ts` running the real service against the emulator: two-category approval updates rows, month totals and statuses atomically — spec "Atomic expense approval", "Per-item category budget deduction"
- [x] 5.2 Emulator tests for CREDIT_CARD (increments, first-of-month statement creation) and CASH/DEBIT (no card writes) — spec "Credit card statement effect"
- [x] 5.3 Emulator tests for failure atomicity: missing month, missing category row, missing card leave expense DRAFT and all docs unchanged — specs "Failure leaves no partial writes", "Missing budget or card handling"
- [x] 5.4 Emulator tests for re-approval and concurrent double approval changing balances once — spec "Re-approval rejected"
- [x] 5.5 RED then GREEN: tests that updating/deleting an APPROVED expense is denied (DRAFT updates still allowed), then update `firestore.rules`; and that another user or unauthenticated client cannot approve or write budget/statement docs — specs "Edit rejected", "Unauthorized approval"
- [x] 5.6 Run `npm run test` and `npm run test:emulator` fully green, and `npm run build`; note rules deploy step in README
