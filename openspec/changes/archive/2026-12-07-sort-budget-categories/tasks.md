# Tasks

## 1. Sort helper (pure unit tests)

- [x] 1.1 Write failing unit tests in `src/domain/monthlyBudget.test.ts` for alphabetical order, case-insensitive, accent-insensitive, id tiebreak, and unresolved-last (specs: Sorted by name, Case-insensitive, Accent-insensitive, Unresolved category last); run `npm run test -- monthlyBudget` and confirm they fail
- [x] 1.2 Implement `sortBudgetCategories` in `src/domain/monthlyBudget.ts` (returns a new array, no mutation) and verify the 1.1 tests pass
- [x] 1.3 Refactor for clarity and verify `npm run test -- monthlyBudget` stays green

## 2. Detail view

- [x] 2.1 Write failing component tests in `src/views/BudgetDetailView.test.ts` for sorted rows, adding a category, renaming a category, and unchanged order after saving an allocation (specs: Sorted by name, Added category appears in position, Renamed category moves, Editing an allocation keeps the order); confirm they fail
- [x] 2.2 Add `sortedCategories` computed to `src/views/BudgetDetailView.vue` and render it instead of `store.categories` in the `v-for`; verify the 2.1 tests pass
- [x] 2.3 Add a test asserting no store/Firestore write occurs on render (spec: No writes) and verify it passes
- [x] 2.4 Refactor and run `npm run test` plus the type check to confirm everything is green
