# Proposal

## Why

Inside a monthly budget (`/budgets/:month`) the category cards appear in Firestore document order, so users cannot scan for a category quickly. Sorting alphabetically gives a predictable order. Source story: `sdd-stories/09c-sort-budget-list.md`.

## What Changes

- The month detail view lists categories sorted A–Z by resolved category name, case- and accent-insensitive, with category id as tiebreaker.
- Categories whose name cannot be resolved from the cached categories store sort last, ordered by id.
- Order is computed in the view layer only; editing an allocation never reorders rows, while adding, removing or renaming a category updates the order live.
- No data model, query, security rule or Cloud Function changes. No stored `order` field.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `monthly-budgets`: adds a requirement that the month detail lists categories alphabetically by name.

## Impact

- **Delivery phase**: Phase 1 (Foundation & Budgets).
- **Code**: new pure comparator/sort helper in `src/domain/monthlyBudget.ts` (with unit tests); `src/views/BudgetDetailView.vue` renders the sorted array (with component tests).
- **Firestore data model / security rules / Cloud Functions**: no impact; no migration note needed.
- **Affected teams**: frontend only.

## Rollback plan

Revert the view to iterate `store.categories` directly and remove the helper; no data to restore.
