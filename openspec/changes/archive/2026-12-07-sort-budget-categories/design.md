# Design

## Context

`BudgetDetailView.vue` renders `store.categories` (from the `monthlyBudgets` store snapshot) as one `v-card` per category and resolves names via `categories.resolve(id)` from the cached categories store. The detail view is card-based on all breakpoints (no `v-data-table`), so story 09c's table default-sort clause does not apply. Requirements: see `specs/monthly-budgets/spec.md`.

## Goals / Non-Goals

**Goals:**
- A pure, Firebase-free comparator/sort helper, fully unit-tested.
- Reactive ordering driven by both the budget categories and the categories store.

**Non-Goals:**
- Sorting the list of months at `/budgets` (stays newest first).
- User-selectable sort, drag ordering, or a persisted `order` field.

## Decisions

- **Helper `sortBudgetCategories(items, nameOf)` in `src/domain/monthlyBudget.ts`**: returns a new array; compares names with `Intl.Collator(undefined, { sensitivity: 'base' })`, then by `categoryId`. Unresolved ids (not in `categories.byId`) sort after resolved ones, by id. Alternative: sort in the store; rejected because the store should keep raw snapshot order and the name source is another store.
- **View uses a `computed` `sortedCategories`** reading `store.categories` and `categories.byId`, so renames, additions and removals reorder live. Row keys remain `categoryId`, so editing a draft input does not remount or reorder rows (amounts are not a sort key).
- **Unresolved detection** via `categories.byId.has(id)` rather than comparing against the placeholder name.
- No Firestore schema, index, or security rule change; client-side only.

## Risks / Trade-offs

- [Collator ordering varies by browser locale] → use default locale with base sensitivity; tests use names whose order is locale-stable.
- [Categories store not yet loaded makes all rows "unresolved" briefly] → order is id-based until it loads, then re-sorts reactively; acceptable.
