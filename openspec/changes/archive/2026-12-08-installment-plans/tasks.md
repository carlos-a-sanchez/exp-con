# Tasks

## 1. Shared types and installment domain (pure unit tests)

- [x] 1.1 Write failing unit tests in `src/domain/installments.test.ts` for `buildPlan` (12 x 500.00 gives `monthlyAmount` 50000, `remainingMonths` 12, `totalMonths` 12) and the non-divisible 1000.00 over 3 case with installments 33333/33333/33334 (specs: Create a 12 x 500.00 plan, Non-divisible total keeps exact sums); confirm they fail
- [x] 1.2 Add `InstallmentPlan` type and `installmentsAmount?` on `MonthlyBudgetCategory` in `shared/types.ts`; implement `buildPlan` and `installmentDue(plan)` in `src/domain/installments.ts`; verify 1.1 passes
- [x] 1.3 Write failing tests for `validateInstallmentPlanInput` (empty description, invalid total, months outside 2..60 or non-integer, total below months in cents, missing category, description trimmed) (specs: Invalid total, Invalid months, Category is required, Description is trimmed); confirm they fail
- [x] 1.4 Implement `validateInstallmentPlanInput` using `parseCents`; verify 1.3 passes
- [x] 1.5 Write failing tests for `isDue(plan, monthKey)` (active, null or earlier `lastProcessedMonth`, same month, inactive) and `applyPlanToMonth` (decrement, set `lastProcessedMonth`, `active` false at 0, final remainder) (specs: Plan reaches zero, Final installment absorbs the remainder, Idempotent per month, Inactive plans are ignored); confirm they fail
- [x] 1.6 Implement `isDue` and `applyPlanToMonth`; verify 1.5 passes
- [x] 1.7 Write failing tests for `applyInstallmentsToStatement` (creates zero statement, adds to `totalInstallmentsDue` and `totalStatementBalance`, keeps `currentRevolvingCharges`, sums several plans) (specs: Active plan is included in the statement, Existing statement balance is preserved, Several plans on one card); confirm they fail
- [x] 1.8 Implement `applyInstallmentsToStatement`; verify 1.7 passes
- [x] 1.9 Refactor `src/domain/installments.ts` for clarity and run `npm run test -- installments`

## 2. Budget category recompute with installments (pure unit tests)

- [x] 2.1 Write failing tests in `src/domain/monthlyBudget.test.ts` for `recomputeCategory` with `installmentsAmount` (remaining 30000, YELLOW at 80%, RED at -10000, legacy row without the field) (specs: Installment reduces remaining, Installments push the flag, Obligation exceeding the allocation turns RED, Legacy rows without the field); confirm they fail
- [x] 2.2 Update `recomputeCategory` to account for `installmentsAmount ?? 0`; verify 2.1 and existing monthlyBudget tests pass
- [x] 2.3 Write failing tests for `applyInstallmentsToCategory` (adds to `installmentsAmount`, two plans one category, recompute) and for `computeApproval` and allocation edit preserving `installmentsAmount` in `src/domain/approval.test.ts` and `monthlyBudget.test.ts` (specs: Two plans, one category, Approval preserves installments, Allocation edit preserves installments); confirm they fail
- [x] 2.4 Implement `applyInstallmentsToCategory` and fix any place that rebuilds a row without spreading it; verify 2.3 passes
- [x] 2.5 Write a failing test for the removal guard (row with `installmentsAmount` > 0 cannot be removed) (spec: Row with installments cannot be removed); implement; verify
- [x] 2.6 Refactor and run `npm run test`

## 3. Services and store (unit tests with fake service)

- [x] 3.1 Write failing store tests in `src/stores/installmentPlans.test.ts` against a fake `InstallmentPlanService`: single listener per card, live updates, sign-out clears data, listener error clears and reports, validation errors block create/update, archive sets inactive, post-processing edits limited to description and category (specs: Create a 12 x 500.00 plan, Edit a plan before processing, Edit a plan after processing, Archive requires confirmation); confirm they fail
- [x] 3.2 Define `InstallmentPlanService` interface (`subscribe`, `create`, `update`, `archive`) and `InstallmentProcessingService` interface (`process(uid, cardId, monthKey)`) and implement the Pinia store; verify 3.1 passes
- [x] 3.3 Write failing store tests for `process` (skips future months, reports failure without breaking the list) (specs: Future months are not processed, Processing failure is reported); implement; verify
- [x] 3.4 Implement `src/services/firebaseInstallmentPlanService.ts` (CRUD + `onSnapshot` filtered by `active == true`, paths via `userPath`); refactor

## 4. UI (component tests)

- [x] 4.1 Write failing view tests in `src/views/InstallmentPlansView.test.ts` for empty state, row rendering (description, category name, "500.00", remaining, "6,000.00"), add/edit dialog validation messages, read-only amount fields after processing, archive confirmation, not-found card, inactive category indicator, list vs data-table by breakpoint (specs under "Plans are managed per card"); confirm they fail
- [x] 4.2 Add route `cards/:cardId/installments` (`installment-plans`) in `src/router/index.ts` and implement `src/views/InstallmentPlansView.vue` reusing `CategorySelector` and `ConfirmDeleteDialog`; verify 4.1 passes
- [x] 4.3 Write failing test in `src/views/CardsView.test.ts` for an "Installments" action per card navigating to the plans route; implement in `CardsView.vue` (list and table layouts); verify
- [x] 4.4 Write failing tests that the plans screen and `CardChargesView` call `process` for the viewed month on load (specs: Opening the plans screen processes the current month, Future months are not processed, Processing failure is reported); implement; verify
- [x] 4.5 Write failing test in `src/views/BudgetDetailView.test.ts` showing an "Installments" amount ("500.00") per category row and the remaining including it, and that `installmentsAmount` is omitted for legacy rows (spec: Installments are visible in the month detail); implement in `BudgetDetailView.vue`; verify
- [x] 4.6 Refactor views (keep logic in the store/domain) and run `npm run test` and the type check (`npm run build`)

## 5. Emulator-backed tests (Firebase Emulator Suite)

- [x] 5.1 Write failing rules tests in `rules-tests/installmentPlans.rules.test.ts`: owner create/update/archive/read allowed; another user and unauthenticated denied (specs: Unauthorized access to plans); run `npm run test:emulator` and confirm the expected state (should pass without rule changes; if not, adjust `firestore.rules`)
- [x] 5.2 Write failing emulator tests in `rules-tests/processInstallments.rules.test.ts` for the processing transaction: statement totals, plan decrement and deactivation, final remainder, several plans, idempotent re-run, inactive plans ignored, card without plans writes nothing, drafts and `currentRevolvingCharges` untouched (specs under "Monthly installment processing"); confirm they fail
- [x] 5.3 Write failing emulator tests for attribution: category `installmentsAmount` and `remainingAmount` updated, two plans one category, missing budget or row skips attribution without creating budgets, idempotent attribution, all-or-nothing on failure (specs under "Installments are attributed to the linked category"); confirm they fail
- [x] 5.4 Implement `src/services/firebaseInstallmentProcessingService.ts` using `runTransaction` (all reads before writes, re-check `isDue` on fresh reads) and the pure domain functions; verify 5.2 and 5.3 pass with `npm run test:emulator`
- [x] 5.5 Refactor the transaction code, wire the service into the app composition, and run `npm run test` and `npm run test:emulator`

## 6. Wrap-up

- [x] 6.1 Verify the full Story 10 acceptance criteria manually with `npm run dev` and the emulators (create 12 x 500.00 plan, open card, see statement and budget row update, plan deactivates at 0)
- [x] 6.2 Run `openspec validate installment-plans` and fix any issues
