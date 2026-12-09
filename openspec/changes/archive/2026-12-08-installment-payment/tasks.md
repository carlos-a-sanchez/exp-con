## 1. Types and category eligibility (pure unit tests, no Firebase)

- [x] 1.1 Write failing tests in `src/domain/category.test.ts` for the `isInstallment` default and legacy handling, and for an eligibility helper (spec: category-catalog "Legacy category", "Default is off"); confirm they fail
- [x] 1.2 Add `isInstallment?: boolean` to `Category`, `'INSTALLMENT'` to `ExpenseSource` and `installmentPlanId?: string` to `Expense` in `shared/types.ts`; implement the helper in `src/domain/category.ts`; verify 1.1 passes and `npm run typecheck` is clean
- [x] 1.3 Write failing tests for regular-path rejection in `src/domain/approval.test.ts` (spec: expense-approval "Approval blocked", "Unflagged categories approve normally"); confirm failure reason
- [x] 1.4 Implement the `INSTALLMENT_CATEGORY` guard in `computeApproval`; verify `approval.test.ts` passes

## 2. Installment payment domain (pure unit tests, no Firebase)

- [x] 2.1 Write failing tests in `src/domain/installmentPayment.test.ts` for `validateInstallmentPayment` (decimal to cents, invalid amounts, missing plan/date/method, CREDIT_CARD rejected) and `defaultPaymentAmount` incl. final installment 33334 (spec: installment-payments validation, payment method, defaults)
- [x] 2.2 Implement `src/domain/installmentPayment.ts` validation and default amount; verify 2.1 passes
- [x] 2.3 Write failing tests for `computeInstallmentPayment`: expense shape, spent +50000, totals, reservation release floored at 0, missing budget/row, inactive plan, non-flagged category (spec: "Payment creates an approved installment expense atomically")
- [x] 2.4 Implement `computeInstallmentPayment` reusing `recomputeCategory`/`ragFlag`; verify 2.3 passes
- [x] 2.5 Refactor shared deduction code between `approval.ts` and `installmentPayment.ts` if duplicated; verify all domain tests stay green

## 3. Category UI and pickers (component tests)

- [x] 3.1 Write failing tests: category form switch persists `isInstallment`, catalog shows the "Installment" chip (spec: category-catalog "Flag a category", "Unflagging") in `CategoriesView.test.ts`/store tests
- [x] 3.2 Add the switch and chip to `CategoriesView.vue` and persist the field in the category service/store; verify 3.1 passes
- [x] 3.3 Write failing tests in `CategorySelector.test.ts` for the exclusion filter, selected-value display and default behavior (spec: "Hidden from the draft editor", "Still shown when already selected", "Budgets and plans are unaffected")
- [x] 3.4 Add the filter prop to `CategorySelector.vue` and enable it in `DraftItemCard.vue` and the manual editor; verify 3.3 and existing draft view tests pass
- [x] 3.5 Write failing test then update `DraftReviewView.vue` to disable approval with a message when an item uses a flagged category (spec: expense-approval "Readiness feedback"); verify it passes
- [x] 3.6 Restrict the plan form's category selector to installment categories with guidance when none exist; verify `CategorySelector.test.ts` and `InstallmentPlansView.test.ts` pass (spec: category-catalog "Plan form lists installment categories only")

## 4. Payment service and store (mocked service, component/store tests)

- [x] 4.1 Define `InstallmentPaymentService` interface in `src/services/installmentPaymentService.ts` (`pay(uid, input)`) and write failing store tests in `src/stores/installmentPayments.test.ts` for active plans across cards, submit success, and error surfacing
- [x] 4.2 Implement the store (per-card plan subscriptions, submit state, error message); verify 4.1 passes

## 5. Expenses screen UI (component tests)

- [x] 5.1 Write failing tests in `ExpensesView.test.ts`/new dialog test: button visible, only Cash/Debit offered, amount default, blocking messages for no installment category and unflagged plan category, no active plans (spec: "Pay installment action", "Installment category is required")
- [x] 5.2 Implement `InstallmentPaymentDialog.vue` (full-screen on xs/sm, Vuetify `v-dialog`/`v-select`/`v-text-field`) and the toolbar button; verify 5.1 passes
- [x] 5.3 Write failing tests for the Installment source filter, chip, no edit/approve/delete on installment rows, read-only detail, footer total including payments (spec: expenses-list "Installment rows", "Installment source")
- [x] 5.4 Implement list filter option, chip and read-only detail handling (plan description when resolvable); verify 5.3 and existing list tests pass

## 6. Firebase services, rules and emulator tests

- [x] 6.1 Write failing emulator tests in `rules-tests/installmentPayments.rules.test.ts`: owner can create valid INSTALLMENT expense; CREDIT_CARD, missing `installmentPlanId`, DRAFT status denied; update/delete denied; other user and unauthenticated denied (spec: "Rules reject credit card", "Update or delete is denied", "Another user is denied")
- [x] 6.2 Extend `firestore.rules` for INSTALLMENT expenses; verify `npm run test:emulator` passes for the rules tests
- [x] 6.3 Write failing emulator tests for `pay` transaction: expense and budget updated, reservation released, DEBIT leaves statements untouched, atomic failure on missing budget row or inactive plan (spec: "Cash payment of a 500.00 installment", "Transaction failure is atomic")
- [x] 6.4 Implement `src/services/firebaseInstallmentPaymentService.ts` with `runTransaction` and wire it in `src/main.ts`; verify 6.3 passes
- [x] 6.5 Update `firebaseExpenseApprovalService.ts` to read item category docs and pass flags to `computeApproval`; add emulator test that approval of a flagged-category draft changes nothing (spec: "Approval blocked"); verify pass

## 7. Integration checks

- [x] 7.1 Run `npm run test`, `npm run test:emulator` and `npm run typecheck`/lint; all green
- [x] 7.2 Manually verify end to end with `npm run dev`: flag a category, link a plan, pay with cash, see the Installment row and budget spent change; document any limitation found in the change notes

## 8. Follow-up UI refinements (component tests)

- [x] 8.1 Add a back arrow to the draft review screen with test (spec: expense-draft-review "Back with history", "Back without history"); verify `DraftReviewView.test.ts` passes
- [x] 8.2 Add a back arrow to the Expenses screen with test (spec: expenses-list "Back without history"); verify `ExpensesView.test.ts` passes
- [x] 8.3 Add `percentSpent` with unit tests and show it on the month detail rows and summary (spec: monthly-budgets "Percentage per category", "Overspent and zero allocation"); verify `dashboard.test.ts` and `BudgetDetailView.test.ts` pass
- [x] 8.4 Sort Dashboard category cards alphabetically with test (spec: budget-dashboard "Alphabetical order", "Unresolved category last"); verify `DashboardView.test.ts` passes
- [x] 8.5 Add the collapsed-by-default `CreditCardBalances` Dashboard section with tests (spec: budget-dashboard "Collapsed by default", "Expand to see each card", "Card without a statement", "No cards", "Load failure"); verify `CreditCardBalances.test.ts` and `DashboardView.test.ts` pass
