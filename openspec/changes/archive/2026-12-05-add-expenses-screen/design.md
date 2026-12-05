# Design

## Context

Expenses live at `users/{uid}/expenses` with owner-only read rules. Existing code already provides: `ExpenseDraftService.subscribeDrafts` (DRAFT-only query), `useDraftsStore`, `firebaseCardChargesService` (APPROVED by card + month), `formatCents`/`sumCents` in `src/domain/money.ts`, a cached categories store, a credit cards store, and primary destinations in `src/components/navigation.ts` rendered by `AppShell.vue` (bottom nav xs/sm, drawer md+). No `firestore.indexes.json` exists. See proposal.md for scope.

## Goals / Non-Goals

**Goals:**
- One real-time listener feeding pure filter/sort/total functions.
- No data model, rules or index changes.

**Non-Goals:**
- Editing, deleting or approving from this screen (story 07d covers deletion).
- Pagination or server-side search; text search.
- Changing the Drafts screen.

## Decisions

1. **Single unfiltered listener, client-side filtering.** Subscribe to the whole `users/{uid}/expenses` collection and apply status/month/payment/source filters in pure functions. Rationale: filters change instantly, approvals move rows between filters without re-subscribing, and no composite index (`status`+`monthKey`) or migration is needed. Alternative: per-filter Firestore queries with an index; rejected for index maintenance and listener churn. Trade-off: reads grow with total expenses (acceptable for a personal app; revisit with pagination).
2. **Pure domain module `src/domain/expenseList.ts`**: `filterExpenses(list, filters)`, `sortExpenses` (date desc, then `createdAt` seconds desc, missing `createdAt` last-resort stable), `totalOf` using `sumCents`, `monthOptions`. Plain unit tests, no Firebase.
3. **New `ExpenseListService` + `useExpensesStore`** (own listener, `start/stop/init` keyed on `auth.uid` like `useDraftsStore`), rather than reusing the DRAFT-only drafts listener. Firestore implementation mirrors `firebaseExpenseDraftService`. Filter state lives in the store/composable; the view stays thin.
4. **Display data resolved, never copied**: category name/icon/color from the categories store; card name from the credit cards store (`creditCardId`), falling back to "Card" if unresolved.
5. **Routes**: `/expenses` (`expenses`) and `/expenses/:expenseId` (`expense-detail`) under the shell. The detail view reads the already-subscribed store entry (opening directly on the URL waits for the first snapshot); a DRAFT or missing id shows not-found. DRAFT rows route to the existing `/drafts/:expenseId`.
6. **Navigation**: add `{ key: 'expenses', label: 'Expenses', icon: 'mdi-receipt-text', to: '/expenses' }` to `destinations` between Dashboard and Cards. Existing tests asserting exactly four destinations are updated to five. Bottom nav on xs now holds four items plus the Scan FAB; verify layout does not overflow at 320px.
7. **Layout**: `v-data-table` on `mdAndUp`, `v-list` otherwise (via `useDisplay`); filters in `v-expansion-panels` on xs/sm and a toolbar (`v-btn-toggle` + `v-select`) on md+. Footer total below both layouts.
8. **Runs client-side only**: no Cloud Function or transaction involvement; the screen performs no writes.

## Risks / Trade-offs

- [Reading all expenses scales linearly] → acceptable now; document and add pagination/month-scoped queries if the collection grows.
- [Bottom nav crowding with a fifth item] → verify at xs width; labels may be hidden on the smallest breakpoint if needed.
- [Changing "exactly four destinations" assertions] → update AppShell tests and the app-shell delta together.
- [Opening detail by deep link before snapshot arrives] → show skeleton until the store has loaded, then not-found if absent.

## Migration Plan

No data, rules or index migration. Deploy frontend only. Rollback: revert the frontend change.
