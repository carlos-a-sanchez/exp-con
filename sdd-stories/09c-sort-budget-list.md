# Story 09c: Sort Budget Content Alphabetically

## Why
Inside a monthly budget (`/budgets/:month`) the category rows appear in an arbitrary (insertion/Firestore) order, which makes it hard to find a category. Sorting them alphabetically by category name gives a predictable, scannable list (extends PRD FR-2.2; builds on Stories 04 and 09b).

## Scope
- In the budget detail view (`/budgets/:month`, route `budget-detail`), the budget's categories are displayed **sorted alphabetically by category name**, ascending (A–Z).
- Sorting is **case-insensitive and accent-insensitive** (locale-aware, e.g. `localeCompare` with `{ sensitivity: 'base' }`), so "école" sorts with "e" and "apple" sorts with "Apple".
- Category name is resolved from the cached categories store (never copied into the budget); sorting uses the resolved name. Categories whose name cannot be resolved sort last, ordered by id for stability.
- Ties on name are broken by category id for a deterministic order.
- The order is applied in the view layer only; it updates live when a category is added, renamed or removed, and when allocations are edited (editing an amount never reorders rows).
- Applies to both layouts: `v-list`/cards on xs/sm and `v-data-table` on md+ (the table's default sort is Category name ascending; other columns stay non-sortable unless already sortable).
- No data model changes and no Firestore writes; no stored `order` field.

## Acceptance Criteria (Given/When/Then)
- Given a budget with categories "Transport", "Groceries" and "Dining", when the user opens `/budgets/2026-12`, then rows appear as Dining, Groceries, Transport.
- Given categories "apple" and "Banana", then "apple" is listed before "Banana" (case-insensitive).
- Given categories "Éclair" and "Eggs" and "Fruit", then the order is Éclair/Eggs (by base letters, ties by id), then Fruit.
- Given the user adds a category "Bills" to the budget, then it appears in its alphabetical position without a reload.
- Given the user renames a category in the catalog, then the budget view reflects the new alphabetical position.
- Given the user edits an allocation amount, then the row order does not change.
- Given a category whose name cannot be resolved, then it is listed last.
- Given xs and md+ viewports, then both layouts show the same alphabetical order.

## Dependencies
01, 02, 04, 09b.

---

## Tech Stack

### **Frontend: Vuetify 3 (Responsive Web UI)**
* **Mobile (xs / sm):** `v-list` rows rendered from the sorted array.
* **Tablet & Desktop (md+):** `v-data-table` with `sort-by` defaulting to category name ascending.
* **Key components:** `v-list`, `v-data-table`.

### **Backend: Firebase**
* None. No schema, query or security rule changes.

- Tests: Vitest + Vue Test Utils for the detail view ordering.
- Runtime: `npm run dev` must start both frontend and backend concurrently.

## TDD Discipline (non-negotiable)
- Follow Red–Green–Refactor.
- For every behavior in the specs, write failing tests FIRST, then implement.
- Task lists must explicitly sequence: tests → implementation → refactor.
- The sort comparator (case/accent-insensitive, unresolved last, id tiebreak) is a pure function with plain unit tests (no Firebase, no Vue).
