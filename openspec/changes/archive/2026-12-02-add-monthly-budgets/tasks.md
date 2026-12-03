# Tasks

## 1. Shared types and domain (pure unit tests)

- [x] 1.1 Add `MonthlyBudget`, `MonthlyBudgetCategory`, `RagFlag` to `shared/types.ts`; verify `npm run build` type-checks
- [x] 1.2 RED: write `src/domain/monthlyBudget.test.ts` for `isValidMonthKey` (spec "Invalid month key is rejected"); confirm failing, then implement and verify passing
- [x] 1.3 RED: tests for `ragFlag` boundaries 7499/7500/9999/10000 and zero-allocation cases (spec "RAG flags"); implement with integer math; verify passing
- [x] 1.4 RED: tests for `buildFromTemplate` and `buildFromClone` (spent reset to 0, remaining = allocated, totals exact, source untouched) (specs "Create from template", "Clone resets spending"); implement; verify passing
- [x] 1.5 RED: tests for `recomputeCategory`/`recomputeMonth` incl. over-allocation RED and negative `remainingAmount` and allocation validation reuse of `parseCents` (specs "Edited allocation recalculates", "Over-allocation spending turns RED", "Invalid allocation rejected"); implement; verify passing
- [x] 1.6 Refactor domain module for duplication; verify `npm run test -- monthlyBudget` still passes

## 2. Service contract and store (unit tests with a fake service)

- [x] 2.1 Define `MonthlyBudgetService` interface, creation `source` union and `MonthExistsError`/`SourceMonthNotFoundError` in `src/services/monthlyBudgetService.ts`; verify `npm run build` type-checks
- [x] 2.2 RED: write `src/stores/monthlyBudgets.test.ts` covering subscription lifecycle on login/logout, load error message, newest-first ordering (specs "Select a month", "Loading failure"); implement store `src/stores/monthlyBudgets.ts` (`setMonthlyBudgetService`, `init`); verify passing
- [x] 2.3 RED: store tests for create from template/clone/blank, invalid key rejected before service call, duplicate month shows "already exists" message with nothing written, clone source missing (specs "A month cannot be created twice", "Clone source must exist"); implement; verify passing
- [x] 2.4 RED: store tests for set allocation (valid/invalid), add category once, refuse remove when spent > 0 (spec "Edit category allocations"); implement; verify passing
- [x] 2.5 Refactor store error handling to mirror `budgetTemplates` store; verify store tests pass

## 3. Firebase service (Firebase Emulator Suite)

- [x] 3.1 RED: add `rules-tests/monthlyBudgets.rules.test.ts` access tests: owner allowed, other user and unauthenticated denied on month and `categories` (spec "Monthly budget data is owner-only"); verify they pass against unchanged `firestore.rules` via `npm run test:emulator`
- [x] 3.2 RED: emulator tests for `createFirebaseMonthlyBudgetService.createMonth` from template, clone, blank asserting stored shape and no name/icon/color fields (specs "Month document shape", "Create a blank month"); implement `src/services/firebaseMonthlyBudgetService.ts` using `runTransaction`; verify passing
- [x] 3.3 RED: emulator tests for duplicate month rejection leaving the existing month unchanged, concurrent creation (exactly one wins), and no partial month on write failure (specs "Duplicate month", "Concurrent creation", "Failure leaves nothing behind"); make them pass
- [x] 3.4 RED: emulator tests for `setAllocation`, `addCategory`, `removeCategory` recomputing `remainingAmount`, `flag`, `totalAllocated`, `statusFlag` atomically and leaving `totalSpent` untouched (specs "Edited allocation recalculates", "Add or remove a category"); implement; verify passing
- [x] 3.5 Add a test that DRAFT-related data is never read or written by this service (spec "Draft expenses do not count"); verify passing

## 4. UI

- [x] 4.1 Wire `setMonthlyBudgetService(createFirebaseMonthlyBudgetService(db))` and `useMonthlyBudgetsStore(pinia).init()` in `src/main.ts`; verify app boots with `npm run dev:web` and `npm run build`
- [x] 4.2 RED: write `src/views/BudgetsView.test.ts` for empty state, month selector newest first with totals/flag chips, category rows with names resolved from the category store, inactive indicator (specs "Empty state", "Select a month", "Renamed or deactivated category"); implement list/selector in `src/views/BudgetsView.vue` keeping the existing manage links; verify passing
- [x] 4.3 RED: view tests for the create-month dialog in template/clone/blank modes, invalid key and duplicate-month messages, load error banner (specs "Create from template", "Duplicate month", "Loading failure"); implement dialog with `useDisplay()` fullscreen on `xs`; verify passing
- [x] 4.4 RED: view tests for inline allocation editing, add/remove category, per-field validation messages and formatted amounts like "4,500.50" (specs "Invalid allocation rejected", "Add or remove a category"); implement with `CategorySelector` and `v-progress-linear`; verify passing
- [x] 4.5 Refactor view into small components if over ~150 lines of script and confirm `npm run test` passes

## 5. Integration checks

- [x] 5.1 Run `npm run test`, `npm run test:emulator` and `npm run build`; all pass
- [x] 5.2 Manual check with `npm run dev`: create a month from a template, clone it, attempt a duplicate, edit an allocation, on mobile and desktop widths; behavior matches `specs/monthly-budgets/spec.md`
- [x] 5.3 Run `openspec validate add-monthly-budgets` and verify it reports the change valid

## Workflow follow-up

- Archive the change after review so `monthly-budgets` is synced into `openspec/specs/`.
