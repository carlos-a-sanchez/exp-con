# Proposal

## Why

The Budgets screen (`/budgets`) shows one month at a time behind a selector with the category editor inline. Users cannot see every month at once, and there is no way to delete a month created by mistake. A list-first page gives an overview and a clear add / edit / delete path (Story 09b).

## What Changes

- `/budgets` becomes a list of monthly budgets, newest first, each showing allocated, spent, remaining (integer cents) and a RAG chip; `v-list` on xs/sm, `v-data-table` on md+.
- New route `/budgets/:month` (`budget-detail`) hosts the existing per-category editor, extracted from `BudgetsView.vue` without behavior changes; back navigation returns to the list.
- "Add budget" opens the existing create dialog (template / clone / blank); selecting a row edits; a per-row delete with confirmation removes a month and its `categories` subcollection.
- New `deleteMonth` operation, blocked when `totalSpent > 0` or any APPROVED expense has that `monthKey`. DRAFT expenses do not block deletion.
- "Manage templates" and "Manage categories" buttons stay in the list toolbar (already present, link to `/templates` and `/categories`).
- Empty state, loading and error states preserved.
- Phase: **1 - Foundation & Budgets** (extends Story 04; the RAG chip reuses Story 09 flag colors).

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `monthly-budgets`: the "Budgets list and month selector" requirement becomes a list page with per-month totals and row navigation to a detail editor; adds requirements for deleting a month (with guard) and for the month detail route.

## Impact

- **Frontend**: `src/views/BudgetsView.vue` (becomes list), new `src/views/BudgetDetailView.vue`, `src/router/index.ts`, `src/stores/monthlyBudgets.ts` (`remove`), pure guard in `src/domain/monthlyBudget.ts`; update `BudgetsView.test.ts`, `router.test.ts`.
- **Services**: `MonthlyBudgetService.deleteMonth` (+ `MonthHasSpendingError`) in the interface and `firebaseMonthlyBudgetService.ts`.
- **Firestore data model**: no shape changes, no migration. No new index (equality-only query on `monthKey` + `status`).
- **Security rules**: no change; the catch-all `users/{userId}/{collectionId}/{rest=**}` rule already permits owner delete of `monthlyBudgets` and its subcollection. A rules test for owner/non-owner delete is added.
- **Cloud Functions**: none; callable contracts unchanged.
- **Affected teams**: frontend and QA (no backend/functions team impact).
- **Rollback**: revert the change; data is untouched by the UI restructure. Months deleted via the new action cannot be restored (recreate from template or clone).
