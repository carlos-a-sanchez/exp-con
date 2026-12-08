## 1. Domain helpers (pure unit tests, no Firebase)

- [x] 1.1 Write failing tests in `src/domain/dashboard.test.ts` for `burnPercent`: 7550/10000 -> 75, 15000/10000 -> 100, zero allocation with spent 500 -> 100 and spent 0 -> 0 (spec: Burn bar reflects utilization)
- [x] 1.2 Write failing tests for `availability`: positive remainder -> `Available`, negative -> `Overspent` with absolute cents (12550 vs 10000 -> 2550) (spec: Overspent category shows overspent amount)
- [x] 1.3 Write failing tests for `summarize` (allocated, spent, availability, overall flag via `ragFlag`) including zero total allocation (spec: Dashboard shows a global summary)
- [x] 1.4 Write failing tests for `defaultMonth(ids, now)`: current month present, current month missing -> latest, empty -> null (spec: Default month, Current month missing)
- [x] 1.5 Write failing boundary tests in `src/domain/monthlyBudget.test.ts` only if missing: 7400/7500/10000 of 10000 -> GREEN/YELLOW/RED and zero allocation (spec: Threshold boundaries, Zero allocation)
- [x] 1.6 Implement `src/domain/dashboard.ts` with `burnPercent`, `availability`, `summarize`, `defaultMonth` using integer cents and the existing `ragFlag`; confirm 1.1-1.5 pass
- [x] 1.7 Refactor: make `BudgetsView.vue` reuse `burnPercent` instead of its local `percent` (optional; keep `BudgetsView` tests green)

## 2. Components and view (Vitest + Vue Test Utils)

- [x] 2.1 Write failing tests for `BudgetSummaryBanner.vue`: within budget (200000/50000 -> 2,000.00 / 500.00 / 1,500.00, GREEN), overspent ("Overspent" 500.50, RED), zero allocation GREEN (spec: Summary within budget, Summary overspent, Zero total allocation)
- [x] 2.2 Implement `src/components/BudgetSummaryBanner.vue` (v-card, v-chip with text label); confirm 2.1 passes
- [x] 2.3 Write failing tests for `CategoryBudgetCard.vue`: Allocated/Utilized/Available values, "Overspent" label without negative sign, flag chip text and color per flag, `v-progress-linear` value and color, "Inactive" indicator, unknown-category fallback (spec: category amounts, RAG flags, Burn bar, Inactive category)
- [x] 2.4 Implement `src/components/CategoryBudgetCard.vue`; confirm 2.3 passes
- [x] 2.5 Write failing `DashboardView.test.ts` tests with a fake `MonthlyBudgetService`: default month selection, no months empty state with Budgets link, skeleton while loading, empty-category message, visible error on subscription failure (spec: Dashboard month selection and empty states, Subscription error)
- [x] 2.6 Write failing `DashboardView.test.ts` tests for real time: emitting a new category snapshot (Groceries spent 20000 -> 35000 of 45000) updates card, chip YELLOW and banner totals without remount; a DRAFT-only change emits nothing and values stay the same (spec: Approval updates the dashboard, Draft does not affect the dashboard)
- [x] 2.7 Write failing `DashboardView.test.ts` tests for layout: md+ renders cards in `v-col` with `md=6`/`lg=4` and xs renders `cols=12` (mock `useDisplay` as in `BudgetsView.test.ts`) (spec: Desktop grid, Mobile single column)
- [x] 2.8 Implement `src/views/DashboardView.vue` using `useMonthlyBudgetsStore`, `useCategoriesStore().resolve`, month `v-select`, banner and cards; confirm 2.5-2.7 pass
- [x] 2.9 Refactor: remove duplicated flag-color map by exporting one `FLAG_COLOR`/label constant shared by `BudgetsView` and the new components; run `npm run test`

## 3. Route and access (unit tests)

- [x] 3.1 Confirm in `src/router/router.test.ts` that an unauthenticated visit to `/dashboard` redirects to login; add the test only if absent (spec: Unauthenticated user)
- [x] 3.2 Run `npm run test` and `npx vue-tsc --noEmit` (or the project's typecheck script) and fix regressions

## 4. Emulator-backed security rules

- [x] 4.1 Confirm `rules-tests/monthlyBudgets.rules.test.ts` already asserts that another user and an unauthenticated client cannot read `users/{A}/monthlyBudgets/2026-12` or its `categories`; add a failing test for the `categories` subcollection read if missing (spec: Unauthorized read denied)
- [x] 4.2 Run `npm run test:emulator` and confirm the rules tests pass (no rules changes expected)

## 5. Wrap-up

- [ ] 5.1 Manually verify in `npm run dev`: approve a draft and watch the dashboard update without refresh; check mobile and desktop widths
- [x] 5.2 Run `openspec validate add-budget-dashboard-rag` and fix any findings
