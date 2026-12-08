# Tasks

## 1. Domain guard (pure unit tests, no Firebase)

- [x] 1.1 Write failing tests in `src/domain/monthlyBudget.test.ts` for `canDeleteMonth` (spent 0 + no approved -> true; `totalSpent` 200000 -> false; approved expense present -> false) and confirm they fail (scenarios "Month with spending is blocked", "Drafts do not block deletion")
- [x] 1.2 Implement `canDeleteMonth` in `src/domain/monthlyBudget.ts` and verify `npx vitest run src/domain/monthlyBudget.test.ts` passes

## 2. Store and service contract

- [x] 2.1 Write failing tests in `src/stores/monthlyBudgets.test.ts` using a fake service: `remove(month)` calls `deleteMonth`, a `MonthHasSpendingError` sets the "cannot be deleted" message, success clears the error (scenarios "Delete a month without spending", "Month with spending is blocked")
- [x] 2.2 Add `MonthHasSpendingError` and `deleteMonth(uid, month)` to `src/services/monthlyBudgetService.ts`; add `remove` and the error mapping to `src/stores/monthlyBudgets.ts`; verify store tests pass
- [x] 2.3 Refactor: remove duplication between `run` error mapping and the new message entry; verify store tests still pass

## 3. Budgets list page (component tests)

- [x] 3.1 Move the editor tests from `src/views/BudgetsView.test.ts` into a new `src/views/BudgetDetailView.test.ts` (failing, since the view does not exist yet), covering "Edit an allocation from the detail", "Renamed or deactivated category" and "Unknown month"
- [x] 3.2 Write failing list tests in `src/views/BudgetsView.test.ts` for "List months" (order, allocated/spent/remaining in cents, flag chip), "Empty state", "Loading failure", "Select a month" (navigates to `/budgets/2026-11`), "Add a budget from the list", "Manage shortcuts", delete confirm/cancel, and blocked delete message
- [x] 3.3 Add the `budget-detail` route in `src/router/index.ts` with a failing-then-passing case in `src/router/router.test.ts`
- [x] 3.4 Create `src/views/BudgetDetailView.vue` by extracting the editor markup and script from `BudgetsView.vue` (select on mount, deselect on unmount, back link, not-found state); verify `BudgetDetailView.test.ts` passes
- [x] 3.5 Rewrite `src/views/BudgetsView.vue` as the list (`v-list` xs/sm, `v-data-table` md+, add-budget dialog kept, delete confirmation dialog, Manage templates/categories buttons); verify `BudgetsView.test.ts` passes including the "Responsive layout" scenario
- [x] 3.6 Verify the Budgets nav item stays active on `/budgets/:month` (extend `src/components/AppShell.test.ts` if needed)
- [x] 3.7 Refactor: share the month-row summary (formatting, flag chip) between list layouts; verify `npx vitest run src/views src/router src/components` passes

## 4. Firebase service and rules (Emulator Suite)

- [x] 4.1 Write failing emulator tests for `deleteMonth` (deletes month and category docs; rejects when `totalSpent > 0`; rejects when an APPROVED expense has the `monthKey`; succeeds with only DRAFT expenses; expenses unchanged) in a new emulator test next to the other service tests
- [x] 4.2 Implement `deleteMonth` in `src/services/firebaseMonthlyBudgetService.ts` (approved-expense query, then transaction with `totalSpent` recheck and deletes); verify the emulator tests pass
- [x] 4.3 Add rules tests in `rules-tests/monthlyBudgets.rules.test.ts` for owner delete allowed and non-owner / unauthenticated delete denied of month and `categories` (scenario "Unauthorized delete"); verify with `npm run test:emulator`

## 5. Integration check

- [x] 5.1 Run `npm run test` and `npm run test:emulator` and confirm both are green
- [x] 5.2 Manual check with `npm run dev:emulators` and `npm run dev`: create, open, edit, delete (blocked and allowed), manage buttons, on xs and md widths

## Workflow follow-up

- Update `sdd-stories/09b-list-budget.md` if scope changes during apply.
- Archive the change after review.
