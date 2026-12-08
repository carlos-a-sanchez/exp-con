# Proposal

## Why

The Dashboard route is an empty placeholder (`DashboardView.vue` renders only a heading). Users have no at-a-glance view of how fast each category budget is burning (PRD FR-2.4), even though approval already maintains `spentAmount`, `remainingAmount` and RAG `flag` per category and `totalSpent`/`statusFlag` per month. This is Story 09 and closes the loop on the Phase 2 approval flow.

## What Changes

- Replace the Dashboard placeholder with a budget dashboard for a selected month (`YYYY-MM`):
  - Global summary banner: total allocated, total spent, available or overspent, and the overall RAG chip.
  - One card per budget category: category name/icon/color (resolved from the categories listener), Allocated, Utilized, Available (or "Overspent" with the absolute amount when negative), a `v-progress-linear` burn bar and a `v-chip` RAG flag.
  - Multi-column grid (`v-row`/`v-col`) on md+, single column on xs/sm.
  - Month selector; defaults to the current calendar month when it exists, otherwise the most recent month; empty state when no months exist.
- Real-time: the view reads the already-existing `onSnapshot` listeners (`subscribeMonths`, `subscribeCategories`), so an expense approval updates the dashboard without refresh.
- RAG: reuse the existing single `ragFlag` utility (Green < 75%, Yellow 75-99%, Red >= 100%, zero allocation never divides). Add pure dashboard view-model helpers (burn percent, available/overspent presentation) in the domain layer. No second flag implementation is introduced.
- No stored data changes; flags shown are derived from stored cents via `ragFlag` so the UI never disagrees with the stored threshold logic.

Assumptions: the dashboard shares the `monthlyBudgets` store (selected month and listeners) with the Budgets view; progress bar value is capped at 100 while the label shows the true percentage; "Available" for an overspent category is displayed as "Overspent" plus the positive overspent amount.

## Capabilities

### New Capabilities
- `budget-dashboard`: Per-month dashboard showing global summary and per-category allocated/utilized/available-or-overspent, burn bar and RAG chip, updating in real time, responsive layout.

### Modified Capabilities
<!-- None. `monthly-budgets` already defines flag thresholds and `app-shell` already provides the Dashboard route; only the route content changes. -->

## Impact

- **Delivery phase**: 3 (Dashboard & CC Debt Analytics, RAG dashboard). Depends on stories 04 (monthly budgets) and 08 (approval).
- **Code**: `src/views/DashboardView.vue` (rewrite), new `src/domain/dashboard.ts` (+ test), possibly a small `src/components/CategoryBudgetCard.vue` and `BudgetSummaryBanner.vue`; `src/stores/monthlyBudgets.ts` unchanged apart from, at most, a default-month helper.
- **Firestore data model**: none. Read-only on `monthlyBudgets/{YYYY-MM}` and its `categories` subcollection, plus `categories` for display data.
- **Security rules**: none; existing owner-only rules cover these reads. A rules test confirms another user cannot read a user's `monthlyBudgets`.
- **Cloud Functions contracts**: none.
- **Dependencies**: none added (Vuetify components only).
- **Affected teams**: frontend (UI), QA (new view tests).
- **Rollback plan**: the change is additive and read-only; revert the commit to restore the placeholder Dashboard. No data migration or cleanup is needed.
