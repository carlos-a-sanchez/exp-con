# Proposal

## Why

Users can create, review and approve expenses but cannot browse them: the Drafts list shows only DRAFTs, and approved expenses surface only as budget totals or a single card's charges. A single Expenses screen lets users review everything they have recorded, approved or pending (extends PRD FR-1.4, FR-1.7; story 07c).

## What Changes

- Add an authenticated `/expenses` route inside the shell listing the user's expenses in real time, newest first by `date` then `createdAt`.
- Add **Expenses** as a primary navigation destination (bottom nav on xs/sm, drawer on md+).
- Filters: status (Approved / Draft / All, default Approved), month (`monthKey`, default all), payment method, source (AI / Manual).
- Rows show merchant (or "(No merchant)"), date, total from integer cents, status chip, source chip, and the card name for credit card expenses; a footer shows the exact total of the filtered rows.
- Selecting a DRAFT row opens `/drafts/:expenseId`; selecting an APPROVED row opens a new read-only detail view (`/expenses/:expenseId`) with items, category, amount, payment method and card, and no edit, approve or delete actions.
- Responsive layout: `v-list` on xs/sm, `v-data-table` on md+; per-filter empty state.
- Drafts screen is unchanged and remains the draft-review entry from Scan Ticket.

**Delivery phase**: Phase 2 (AI Receipt Capture & Drafts), complements Phase 3 analytics.

## Capabilities

### New Capabilities
- `expenses-list`: browsing, filtering, totalling and read-only detail of the user's DRAFT and APPROVED expenses.

### Modified Capabilities
- `app-shell`: Expenses becomes a fifth primary navigation destination and a routable shell destination; "exactly four destinations" scenarios change to five.

## Impact

- **Firestore data model**: none. Read-only on `users/{uid}/expenses`; no new fields.
- **Security rules**: unchanged (owner-only read already applies); add an emulator test that another user cannot read `users/{A}/expenses`.
- **Indexes**: none required; the query is the whole expenses collection and filtering/sorting is done client-side (see design). No migration.
- **Cloud Functions contracts**: none.
- **Code**: `src/router/index.ts`, `src/components/navigation.ts`, `AppShell.vue`/tests, new `src/domain/expenseList.ts`, new service + store, new `ExpensesView` and `ExpenseDetailView`.
- **Affected teams**: frontend (app shell, expenses UI); no backend/functions team impact.
- **Rollback plan**: remove the routes, navigation entry, view, store and service files; no data or rules changes need reverting.
