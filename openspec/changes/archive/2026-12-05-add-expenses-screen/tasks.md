# Tasks

## 1. Domain: filter, sort and total (pure unit tests)

- [x] 1.1 Write failing tests in `src/domain/expenseList.test.ts` for `sortExpenses` (date desc then `createdAt` desc) (spec: Ordering); confirm they fail for the right reason
- [x] 1.2 Write failing tests for `filterExpenses` by status (Approved default / Draft / All), month, payment method, source, and combinations (specs: Status filter, Month/payment/source filters)
- [x] 1.3 Write failing tests for `totalOf` (1010 + 2020 = 3030 cents, empty = 0) and `monthOptions` (distinct `monthKey`s, newest first) (spec: Filtered total)
- [x] 1.4 Implement `src/domain/expenseList.ts` using `sumCents`; verify `npx vitest run src/domain/expenseList.test.ts` passes, then refactor

## 2. Service and store (unit tests with fakes)

- [x] 2.1 Write failing store tests in `src/stores/expenses.test.ts`: subscribes once per uid, exposes sorted items, resubscribes on uid change, clears on sign-out, sets an error on listener failure, and an approval snapshot moves a row between status filters without resubscribing (spec: Draft is approved while open)
- [x] 2.2 Add `ExpenseListService` (`subscribe(uid, onData, onError)`) and `firebaseExpenseListService.ts` (whole `users/{uid}/expenses` collection) with a test in the style of `firebaseExpenseDraftService.test.ts`; verify it passes
- [x] 2.3 Implement `useExpensesStore` (`items`, `loading`, `error`, filter state, `filtered`, `total`, `start/stop/init`) and wire the service in `main.ts`; verify store tests pass
- [x] 2.4 Add a store test asserting no service write method is ever called while filtering or opening (spec: No writes)

## 3. UI: Expenses list

- [x] 3.1 Write failing `src/views/ExpensesView.test.ts` cases: default Approved filter, Draft/All with status chips, month filter and footer total in cents, "(No merchant)", card name on credit card rows, source chip, empty state (specs: Initial load, Status filter, Row content, Filtered total, Empty state)
- [x] 3.2 Write failing tests for row navigation (DRAFT -> `/drafts/:id`, APPROVED -> `/expenses/:id`) and for list layout on xs vs data table on md+ (specs: Row navigation, Responsive layout)
- [x] 3.3 Implement `src/views/ExpensesView.vue` with Vuetify components only (`v-list`, `v-data-table`, `v-btn-toggle`, `v-select`, `v-chip`, `v-expansion-panels` on mobile); category/card data resolved from stores; verify the view tests pass
- [x] 3.4 Refactor shared row/format logic into a small composable if duplicated between layouts; re-run view tests

## 4. UI: read-only expense detail

- [x] 4.1 Write failing `src/views/ExpenseDetailView.test.ts` cases: shows merchant, date, total, items with category name/icon/color, amount, payment method and card; no edit/approve/delete controls; DRAFT or unknown id shows not-found with link to Expenses (specs: Open an approved expense, Detail of a missing or draft expense)
- [x] 4.2 Implement `src/views/ExpenseDetailView.vue` reading from the expenses store with a skeleton until loaded; verify tests pass

## 5. Navigation and routing

- [x] 5.1 Write failing tests: `router.test.ts` for `/expenses` and `/expenses/:expenseId` auth redirect; `AppShell.test.ts` updated to five destinations on xs (bottom nav) and md+ (drawer), Expenses navigates and is marked active, Categories/Templates routes still show five (specs: app-shell delta)
- [x] 5.2 Add the routes in `src/router/index.ts` and the Expenses destination in `src/components/navigation.ts`; call the store `init` where other stores start; verify router and AppShell tests pass
- [x] 5.3 Replace the "exactly four" assertions in existing AppShell tests with five and confirm the full unit suite passes with `npm run test`

## 6. Firebase Emulator: access control

- [x] 6.1 Add an emulator test in `rules-tests/` that user B and unauthenticated clients cannot read `users/{A}/expenses`, and the owner can read both DRAFT and APPROVED (spec: Another user cannot read expenses); verify with `npm run test:emulator` (no rules change expected)

## 7. Docs and final verification

- [x] 7.1 Update `README.md` with the Expenses screen; verify the documented steps with `npm run dev` including the bottom nav at 320px and the data table at md+
- [x] 7.2 Run `npm run test`, `npm run test:emulator`, the type check/build, and `openspec validate add-expenses-screen --strict`; all pass
