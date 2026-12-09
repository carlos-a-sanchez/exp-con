# Proposal

## Why

Many card purchases in Mexico are paid as 0% APR "Meses Sin Intereses" installments. Today the app only tracks revolving charges (`currentRevolvingCharges`), so a card's `totalInstallmentsDue` is always 0 and the committed monthly obligation is invisible in both the card statement and the budget. Users need to register installment plans per card, have each month's installment added to that card's statement, and see the obligation reserved against the budget category it belongs to (PRD FR-3.2.1, Story 10).

## What Changes

- **Delivery phase: 3** (CC Debt Analytics: installment-to-category linking). Depends on stories 02 (categories), 04 (monthly budgets) and 05 (credit card catalog).
- New subcollection `users/{uid}/creditCards/{cardId}/installmentPlans/{planId}` with `description`, `totalAmount`, `monthlyAmount`, `remainingMonths`, `linkedCategoryId`, `active`, plus additive bookkeeping fields `totalMonths`, `lastProcessedMonth`, `createdAt`.
- Pure domain module for installment arithmetic in integer cents (monthly amount, exact final-installment remainder) and plan validation.
- Per-card plans UI (list, create, edit, archive) on a new route `/cards/:cardId/installments`, with a category selector for the linked category. Entry point from the Cards screen.
- Idempotent monthly processing, run as a single Firestore transaction per card and month: adds each due plan's amount to `monthlyStatements/{YYYY-MM}.totalInstallmentsDue` and `totalStatementBalance`, decrements `remainingMonths`, sets `active: false` at 0, and attributes the amount to the linked category in that month's budget.
- Monthly budget category rows gain an optional `installmentsAmount` (default 0). `remainingAmount` and the RAG flag treat it as committed, and the budget detail shows it per category. `totalSpent` keeps meaning "approved expenses only".
- Firestore rules: `installmentPlans` is covered by the existing owner-only wildcard rule; add rules tests proving it. No new Cloud Function and no callable contract change.
- **Migration note**: all new fields are additive and optional on read; existing documents (no `installmentsAmount`, no `installmentPlans`) behave as 0 / empty. No backfill needed.
- **Rollback plan**: the change is additive. Revert the client code; the extra fields and the `installmentPlans` subcollection are ignored by older code. To undo already-processed data, set `totalInstallmentsDue` back to 0 (and subtract it from `totalStatementBalance`) and `installmentsAmount` to 0 through a one-off script; plans can simply be left archived.

## Capabilities

### New Capabilities
- `installment-plans`: per-card 0% APR installment plans: storage shape, validation, cents arithmetic, CRUD/archive UI, idempotent monthly processing into card statements, owner-only access.

### Modified Capabilities
- `monthly-budgets`: category rows carry an installment obligation attributed to their linked category, which counts against remaining and the RAG flag and is shown in the month detail.

## Impact

- **Firestore data model**: new `installmentPlans` subcollection; new optional `installmentsAmount` on `monthlyBudgets/{m}/categories/{id}`. Month-level documents are unchanged (month totals are derived from category rows in the UI). Existing `monthlyStatements` shape is unchanged (`totalInstallmentsDue` already exists).
- **Security rules**: the existing `users/{userId}/{collectionId}/{rest=**}` owner-only rule already covers the subcollection; verified by new emulator rules tests (no rule text change required).
- **Cloud Functions contracts**: none. Processing is a client-invoked transaction (see design), so `approveExpense` and the extraction callable are untouched.
- **Code**: `shared/types.ts`, new `src/domain/installments.ts`, `src/domain/monthlyBudget.ts` (`recomputeCategory`), new service/store/view/route for plans, `CardsView.vue` (entry link), `BudgetDetailView.vue` (show installments), `src/domain/approval.ts` (keep installments when recomputing rows).
- **Dependencies**: none added.
- **Affected teams**: the single app team (frontend, Firebase data/rules); QA for emulator-backed tests.
