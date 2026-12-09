## Why

Story 10 tracks 0% APR installment plans and reserves each month's installment against a linked budget category, but users cannot record the actual payment of an installment when it is made in cash or by debit card. Without it the reservation never turns into spending, and the category flagged for installments gets mixed with regular spending (extends PRD FR-3.2.1; story `sdd-stories/10b-installment-payment.md`).

## What Changes

- Add an `isInstallment` flag (default `false`) to Budget Categories, with an "Installment category" switch in the category form and a chip in the catalog.
- A category flagged `isInstallment` accepts only installment payments: it is hidden from the regular draft/manual editors' category pickers and rejected for regular expense items at approval.
- Add a "Pay installment" button and dialog on the Expenses screen: active plan, amount (defaults to the plan's installment due, integer cents), date, payment method (`CASH` or `DEBIT_CARD` only).
- Confirming creates an APPROVED expense (`source: "INSTALLMENT"`, `installmentPlanId`, one item in the plan's linked installment category) in a single Firestore transaction that deducts the amount from that category's monthly budget, reusing the `approveExpense` deduction logic.
- Expenses list shows an "Installment" source chip, offers it in the source filter, and keeps these rows read-only.
- The installment plan form offers only categories flagged `isInstallment` (guidance when none exist); an already-linked category is still shown by name.
- Follow-up UI refinements delivered with this change: back arrows on the Expenses and draft review screens; percentage spent on the month detail; Dashboard category cards sorted alphabetically; a collapsed-by-default "Credit cards" balances section on the Dashboard.
- Data model: `expenses.source` adds `"INSTALLMENT"`; `expenses.installmentPlanId` optional; `categories.isInstallment` optional boolean (absent = false, no migration of existing docs).
- Security rules: reject `CREDIT_CARD` on INSTALLMENT expenses and require `installmentPlanId`.

## Capabilities

### New Capabilities
- `installment-payments`: paying an installment by cash or debit card, producing an approved installment expense that consumes the installment category's budget.

### Modified Capabilities
- `category-catalog`: categories gain the `isInstallment` flag and its form switch, catalog chip, exclusion from regular pickers, and the plan form lists only installment categories.
- `expense-approval`: regular expense items pointing to an installment category are rejected with no budget change.
- `expenses-list`: Pay installment action, Installment source chip/filter, read-only installment rows, back arrow.
- `expense-draft-review`: back arrow on the review screen.
- `monthly-budgets`: percentage spent on the month detail.
- `budget-dashboard`: alphabetical category cards and a collapsible credit card balances section.

## Impact

- **Phase**: 3 (Dashboard & CC Debt Analytics; follows Story 10).
- **Firestore data model**: `categories.isInstallment`; `expenses.source` += `INSTALLMENT`; `expenses.installmentPlanId`. Additive and optional, so existing documents stay valid. Migration note: readers treat a missing `isInstallment` as `false`.
- **Security rules**: INSTALLMENT expenses must be APPROVED-valid with `paymentMethod` in `CASH`/`DEBIT_CARD` and a string `installmentPlanId`; owner-only access unchanged.
- **Cloud Functions**: none; the transaction runs client-side like `approveExpense`.
- **Code**: `CreditCardBalances.vue`, `DashboardView`, `BudgetDetailView`, `DraftReviewView`, `shared/types.ts`, `src/domain` (category eligibility, payment validation, payment computation, approval guard), a new payment service, categories store/view/form, `CategorySelector` consumers, `ExpensesView`, `firestore.rules`, rules tests.
- **Affected teams**: frontend (Vue/Vuetify), backend/Firebase (rules), QA.
- **Rollback**: revert the change. Created INSTALLMENT expenses are APPROVED and immutable; before rollback they stay valid documents (extra fields ignored by older code, though older UI would label an unknown source generically). The `isInstallment` field is ignored by older code. No data migration is required either way.
