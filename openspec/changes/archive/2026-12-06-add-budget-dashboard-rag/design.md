## Context

See proposal.md - Why. Current state observed in the repo:

- `src/domain/monthlyBudget.ts` already exports `ragFlag(spent, allocated)` (integer arithmetic, zero-allocation safe) used by `recomputeCategory`, `buildMonth` and `computeApproval`. It is the single flag implementation and satisfies the thresholds.
- `useMonthlyBudgetsStore` already exposes `items`, `sorted`, `categories`, `selected`, `loading`, `error` and `select(month)`, backed by `onSnapshot` subscriptions (`subscribeMonths`, `subscribeCategories`).
- `useCategoriesStore().resolve(id)` returns display data with an `Unknown category` fallback; `CategoryItem.active` supports the Inactive indicator.
- `BudgetsView.vue` has a local `percent` helper and `FLAG_COLOR` map (GREEN -> success, YELLOW -> warning, RED -> error); `DashboardView.vue` is a placeholder. The `/dashboard` route and auth guard exist.
- Firestore rules already deny cross-user and unauthenticated reads of `monthlyBudgets` (`rules-tests/monthlyBudgets.rules.test.ts`).

## Goals / Non-Goals

**Goals**
- Read-only dashboard built on existing stores/services; no schema, rules or Functions changes.
- Pure, unit-tested view-model logic; thin components.

**Non-Goals**
- Credit card debt analytics and installment-to-category linking (separate Phase 3 stories).
- Editing allocations from the dashboard (stays in Budgets).
- Drill-down from a category to its expenses.

## Decisions

1. **Reuse `ragFlag`; do not add a second flag utility.** The story asks for "a single shared flag calculation utility"; it already exists. Alternative: new `dashboard/flag.ts` - rejected as duplication that could drift from approval.
2. **Derive flags and available amounts at render time from stored cents** (`ragFlag(spentAmount, allocatedAmount)`), rather than trusting stored `flag`/`remainingAmount`. Rationale: guarantees UI correctness against any stale or legacy document; costs nothing. Stored values remain unchanged. Alternative: display stored `flag` - rejected since the spec scenarios are defined on spent/allocated.
3. **New `src/domain/dashboard.ts`** with pure helpers: `burnPercent(spent, allocated)` (floor, cap 100, zero-allocation rule), `availability(allocated, spent)` returning `{ label: 'Available' | 'Overspent', cents }` with a non-negative `cents`, `summarize(month)`, and `defaultMonth(ids, now)` (current `YYYY-MM` if present, else latest). Unit tested with no Firebase dependency. `BudgetsView`'s local `percent` is left alone in this change; consolidating it onto `burnPercent` is an optional refactor task.
4. **Share the `monthlyBudgets` store** (`select`, `categories`) instead of adding a store. Alternative: dedicated dashboard store with its own listeners - rejected as duplicate subscriptions. Trade-off: Dashboard and Budgets share the selected month; acceptable and arguably desirable. The Dashboard sets the default month only when `selected` is null or no longer exists.
5. **Components**: `BudgetSummaryBanner.vue` (v-card + v-chip + totals) and `CategoryBudgetCard.vue` (v-card, `v-progress-linear`, `v-chip`), composed in `DashboardView.vue`. Category display data via `categories.resolve(id)`. Layout via `v-row`/`v-col` with `cols="12" md="6" lg="4"`, giving a single column on xs/sm.
6. **Real time**: no new listeners. Updates arrive because approval (`runTransaction`) writes the category and month docs that the existing snapshots observe. All work is client-side; there are no Cloud Function or transaction changes.
7. **Accessibility**: chip text labels ("On track", "Warning", "Over budget") accompany color; progress bars carry `aria-label` with category and percent.

Firestore/index/rules impact: none (no new queries beyond existing subscriptions, no composite index).

## Risks / Trade-offs

- [Dashboard and Budgets share the selected month, so switching in one affects the other] -> Intentional; document in the view tests.
- [Stored `flag` and derived flag diverge] -> Both come from `ragFlag`; a domain test pins thresholds, and approval tests already cover the stored value.
- [Many categories render many cards] -> Month budgets are small (tens of rows); no virtualization needed.
- [Month defaulting races with the first snapshot] -> Defaulting runs in a watcher on `store.sorted` and only when `selected` is not in the list; loading state shows a skeleton until the first snapshot.

## Migration Plan

None; no data or contract changes. Rollback: revert the commit to restore the placeholder Dashboard.
