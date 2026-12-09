# Story 09b: Budgets List Page (List, Add, Edit, Delete)

## Why
Today the Budgets screen (`/budgets`) is a single-month selector with the category editor inline: users cannot see all their months at once, and a month cannot be deleted. A list-first page gives an overview of every monthly budget and a clear path to add, edit or delete one, with shortcuts to the supporting catalogs (extends PRD FR-2.1, FR-2.2; builds on Story 04).

## Scope
- `/budgets` becomes a **list page** of the user's monthly budgets, real-time, newest month first. Reachable from the primary navigation as today.
- Each row/card shows the month (`YYYY-MM`, displayed as month name + year), `totalAllocated`, `totalSpent`, remaining (`totalAllocated - totalSpent`), and a RAG chip from `statusFlag` (integer cents, no floating point).
- **Add**: "Add budget" button opens the existing create flow (from Template / Clone a month / Blank) as a dialog (`fullscreen` on xs). Creating an existing month is rejected with a clear message (Story 04 behavior preserved).
- **Edit**: selecting a row opens the budget editor at `/budgets/:month` with the existing per-category allocation editing (edit allocation, add category, remove category without spending). Back navigation returns to the list.
- **Delete**: per-row delete action with a confirmation dialog naming the month. Deletes `monthlyBudgets/{YYYY-MM}` and its `categories` subcollection. If the month has spending (`totalSpent > 0`) or approved expenses reference its `monthKey`, deletion is blocked with a clear message (expenses are never orphaned or deleted).
- **Manage templates** button navigates to `/templates`; **Manage categories** button navigates to `/categories` (both already exist; they move into the list page toolbar).
- Empty state ("No budgets yet") with the Add budget call to action.
- Responsive: `v-list`/cards on xs/sm, `v-data-table` on md+.
- Existing inline single-month editor logic is extracted into the `/budgets/:month` view (route `budget-detail`), not rewritten.
- No data model changes. Category name, icon and color are resolved from the cached categories store, never copied.

## Acceptance Criteria (Given/When/Then)
- Given the user has budgets for 2026-10, 2026-11 and 2026-12, when they open Budgets, then three rows are listed newest first, each with allocated, spent, remaining and a RAG chip.
- Given no budgets exist, then an empty-state message and an Add budget button are shown.
- Given the user taps Add budget and creates 2026-12 from a template, then the new month appears in the list without a reload; creating 2026-12 again is rejected with a clear message.
- Given the user selects a row, then `/budgets/2026-12` opens with its categories and allocation editing; saving an allocation recalculates `remainingAmount` and `totalAllocated`, and the list reflects the new totals on return.
- Given a month with no spending, when the user confirms delete, then the month and its category subdocuments are removed and the row disappears.
- Given a month with `totalSpent > 0` or referencing expenses, when the user tries to delete, then it is blocked with an explanatory message and nothing is removed.
- Given the user cancels the delete confirmation, then nothing is removed.
- Given the user taps Manage templates, then `/templates` opens; given Manage categories, then `/categories` opens.
- Given another user, when they try to read or delete `users/{A}/monthlyBudgets/*`, then access is denied.
- Given an xs viewport, then the list layout is used; given md+, then the data table layout is used.

## Dependencies
01, 02, 03, 04, 09.

---

## Tech Stack

### **Frontend: Vuetify 3 (Responsive Web UI)**
* **Mobile (xs / sm):** `v-list` / `v-card` rows with `v-chip` RAG status, swipe-free explicit delete icon button; create dialog is fullscreen.
* **Tablet & Desktop (md+):** `v-data-table` with row actions (edit, delete) and a toolbar holding Add budget, Manage templates and Manage categories.
* **Key components:** `v-list`, `v-data-table`, `v-chip`, `v-dialog` (create, delete confirmation), `v-btn`, `v-snackbar` for error messages.

### **Backend: Firebase**
* Cloud Firestore `onSnapshot` on `users/{uid}/monthlyBudgets`; month delete implemented in `MonthlyBudgetService` (batched delete of the `categories` subcollection plus the month document); owner-only security rules (verify delete is covered).

- Tests: Vitest + Vue Test Utils for the list view, delete guard and navigation; Firebase Emulator Suite for rules (`rules-tests/monthlyBudgets.rules.test.ts`).
- Runtime: `npm run dev` must start both frontend and backend concurrently.

## TDD Discipline (non-negotiable)
- Follow Red–Green–Refactor.
- For every behavior in the specs, write failing tests FIRST, then implement.
- Task lists must explicitly sequence: tests → implementation → refactor.
- The "can delete month" guard and remaining-amount calculation are pure functions with plain unit tests (no Firebase).
