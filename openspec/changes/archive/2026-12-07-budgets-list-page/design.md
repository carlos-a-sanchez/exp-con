# Design

## Context

`BudgetsView.vue` currently renders month selector, totals, category editor and the create dialog in one view, driven by `useMonthlyBudgetsStore` (`items`, `sorted`, `selected`, `categories`, `create`, `setAllocation`, `addCategory`, `removeCategory`). `store.select(month)` subscribes to the month's categories. Rules already allow owner delete under `users/{uid}/monthlyBudgets/**` (catch-all rule, `collectionId != 'expenses'`). See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- List view plus detail route with minimal change to proven editor code.
- Safe month deletion that can never orphan approved spending.

**Non-Goals:**
- Editing the month key, bulk delete, undo/restore, archiving months.
- Changing approval, RAG, or any Firestore document shape.

## Decisions

1. **Split into two views, reuse the store.** `BudgetsView.vue` becomes the list; the editor markup moves to `BudgetDetailView.vue` at `/budgets/:month`, which calls `store.select(route.params.month)` on mount and `store.select(null)` on unmount. The create dialog stays in the list. Alternative (keep one view with a list/detail toggle) rejected: not deep-linkable, harder back navigation.
2. **Delete guard runs in the service transaction path.** A pure `canDeleteMonth(month, hasApprovedExpenses)` in `domain/monthlyBudget.ts` (unit-tested, no Firebase) returns false when `totalSpent > 0` or approved expenses exist. `firebaseMonthlyBudgetService.deleteMonth` first queries `expenses` with `monthKey == m` and `status == 'APPROVED'` (`limit(1)`; equality filters only, so no composite index), then runs a `runTransaction` that re-reads the month, rechecks `totalSpent`, and deletes the category docs and month doc. The store disables the delete action up front when `totalSpent > 0` for fast feedback, but the service is authoritative and throws `MonthHasSpendingError`, mapped to a visible message. Alternative (Cloud Function) rejected: no server-only data involved and it would add a callable contract.
3. **Approved-expense check is not transactional with the query.** Firestore client transactions cannot run queries, so an expense approved between the query and the delete could slip through. Approval itself requires the month to exist and throws `BUDGET_MISSING` otherwise, so the worst case is a month deleted just before approval fails safely; mitigated further because `totalSpent` is rechecked inside the transaction (approval increments it atomically).
4. **Batching.** Category docs are read before the transaction (`getDocs`) and deleted inside it; a month holds a small number of categories (well under the 500-write limit).
5. **Presentation.** `v-list` on xs/sm and `v-data-table` on md+ via `useDisplay`, chips colored through existing `FLAG_COLOR`; remaining = `totalAllocated - totalSpent` in integer cents through `formatCents`. Delete uses a `v-dialog` confirmation naming the month. Toolbar keeps the existing Manage templates / Manage categories buttons (`data-testid` preserved).
6. **Routing.** Add `{ path: 'budgets/:month', name: 'budget-detail' }`; unknown months show not-found inside the detail view once `store.loading` is false. Primary nav stays `/budgets`; the nav item should remain active on child routes (verify in `AppShell`).

Firestore schema/index: none. Security-rule implication: none; add a rules test covering owner delete and non-owner/unauthenticated denial.

## Risks / Trade-offs

- [Race between approved-expense query and delete] → `totalSpent` recheck inside the transaction; approval fails safe with `BUDGET_MISSING`.
- [Existing `BudgetsView.test.ts` assumes selector + editor on one page] → split tests: list tests stay, editor tests move to a `BudgetDetailView.test.ts`.
- [Irreversible delete] → confirmation naming the month; spending guard; month can be recreated from template/clone.
- [Deep-link before store loads] → detail view waits for `store.loading` before deciding not-found.
