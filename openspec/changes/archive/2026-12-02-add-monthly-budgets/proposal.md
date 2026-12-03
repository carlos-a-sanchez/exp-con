## Why

Each calendar month must be an isolated budget instance (PRD FR-2.1, FR-2.2), but today the Budgets screen is only a pair of links and nothing creates `monthlyBudgets` documents. Without them, approved expenses (Phase 2) and the RAG dashboard (Phase 3) have nothing to deduct from. Templates and the category catalog already exist, so this is the next Phase 1 step (story 04).

## What Changes

- Add `users/{uid}/monthlyBudgets/{YYYY-MM}` documents `{ month, totalAllocated, totalSpent, statusFlag }` with a `categories/{categoryId}` subcollection `{ categoryId, allocatedAmount, spentAmount, remainingAmount, flag }` (doc ID equals `categoryId`). All amounts are integer cents.
- Create a month in three ways: from a budget template, by cloning any existing month (allocations copied, `spentAmount` reset to 0), or blank.
- Reject creating a month that already exists, with a clear message, and never overwrite it.
- Edit a category's `allocatedAmount` and recompute `remainingAmount`, `flag`, and the month's `totalAllocated`/`statusFlag`.
- Replace the placeholder Budgets view with a month list/selector, a "create month" dialog (template / clone / blank), and a per-month category allocation editor.
- Add pure domain helpers (month key validation, cents recompute, RAG flag, template/clone mapping) with no Firebase dependency.
- Month creation and allocation edits run as atomic Firestore transactions/batches so a month is never half-created.
- No changes to existing template, category, or auth behavior. **No breaking changes.**

Delivery phase: **Phase 1 – Foundation & Budgets**.

## Capabilities

### New Capabilities
- `monthly-budgets`: per-user monthly budget documents and category subdocuments, creation from template / clone / blank, duplicate-month rejection, allocation editing with recomputed totals, and the month list/selector UI.

### Modified Capabilities
<!-- None. budget-templates, category-catalog and user-auth requirements are unchanged; they are only read. -->

## Impact

- **Firestore data model**: new `monthlyBudgets` collection and `categories` subcollection (additive; no migration of existing documents). Shared types added to `shared/types.ts` (`MonthlyBudget`, `MonthlyBudgetCategory`, `RagFlag`). Existing `MonthKey` type is reused.
- **Security rules**: the existing owner-only wildcard `match /users/{userId}/{document=**}` already covers the new paths; tests are added to prove it, including an unauthorized-access case. No rule loosening. Stronger shape validation (e.g. `spentAmount` immutability by clients) is deferred to story 12.
- **Cloud Functions contracts**: none. Month creation is client-side via Firestore transaction; `approveExpense` (story 08) will later write `spentAmount`/`remainingAmount`/`flag` on these documents, so field names are fixed here.
- **Code**: new `src/domain/monthlyBudget.ts`, `src/services/monthlyBudgetService.ts` + Firebase implementation, `src/stores/monthlyBudgets.ts`, updates to `src/views/BudgetsView.vue`, wiring in `src/main.ts`, rules tests in `rules-tests/`.
- **Dependencies**: none added; Vuetify components only.
- **Affected teams**: frontend (Budgets UI), backend/Firebase (rules + data model), and the Phase 2 owners of `approveExpense` who consume the schema.
- **Dev/test**: unit tests with Vitest; transaction and rules tests against the Firebase Emulator (`npm run test:emulator`).

## Rollback Plan

The change is additive. Roll back by reverting the commit(s): the Budgets view returns to its placeholder and the new service/store/domain files are removed. Created `monthlyBudgets` documents are inert without the UI and can be left in place or deleted per user; no existing collection is modified, so no data migration is required.

## Assumptions

- Flag values are `GREEN | YELLOW | RED` using the project thresholds (<75%, 75–99%, >=100% spent). With `allocatedAmount = 0` and `spentAmount = 0` the flag is GREEN; with `spentAmount > 0` and `allocatedAmount = 0` it is RED.
- A template or cloned category that has been deactivated is still copied (history is preserved) and shown flagged inactive, consistent with templates.
- Clone copies only category allocations; deleting categories or months is out of scope.
- Month keys are `YYYY-MM` with month 01–12; the selector offers any valid month, past or future.
