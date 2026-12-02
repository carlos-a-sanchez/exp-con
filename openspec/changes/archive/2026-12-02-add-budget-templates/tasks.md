# Tasks

## 1. Shared types and money helpers (pure unit tests)

- [x] 1.1 Write failing tests in `src/domain/money.test.ts` for `parseCents` ("1250.50" -> 125050, "0.1" -> 10, "5" -> 500, rejects "", "-1", "1.234", "abc", "1,000", above 9999999999 cents), `formatCents` (450050 -> "4,500.50", 5 -> "0.05"), and `sumCents` (0.10 + 0.20 = 30); covers "Decimal input is converted exactly", "Awkward decimals stay exact", "Invalid amount is rejected", "Amounts are shown in currency format"; verify they fail
- [x] 1.2 Implement `src/domain/money.ts` with integer-only arithmetic (no `parseFloat`, no `* 100`); verify 1.1 passes
- [x] 1.3 Refactor `money.ts` (constants, naming); verify `npm run test -- src/domain` is green

## 2. Template domain logic (pure unit tests)

- [x] 2.1 Write failing tests in `src/domain/budgetTemplate.test.ts` for `validateTemplateName` (trim, empty, whitespace, case-insensitive duplicate, ignore self on rename), `validateTemplateRows` (at least one row, duplicate `categoryId`, non-integer/negative/oversized amounts) and `templateTotal`; covers "Names are trimmed", "Invalid name", "Template needs a category", "Duplicate category in one template", "Invalid amount is rejected"; verify they fail
- [x] 2.2 Add `BudgetTemplate` and `BudgetTemplateCategory` types to `shared/types.ts` and implement `src/domain/budgetTemplate.ts`; verify 2.1 passes and `npx vue-tsc --noEmit` is clean
- [x] 2.3 Refactor shared name-validation logic with `validateCategoryName` only if the duplication is real; verify `npm run test -- src/domain` stays green

## 3. Service interface and store (unit tests with a fake service)

- [x] 3.1 Write failing tests in `src/stores/budgetTemplates.test.ts` for create/update/remove delegating to the service with cent amounts and trimmed names, validation blocking writes, `sorted` by name; covers "Create a template", "Edit amounts", "Confirmed delete", "Invalid name"; verify they fail
- [x] 3.2 Write failing store tests for listener lifecycle: single listener when `init()` runs twice, live updates, `stop()` on sign-out clears data and unsubscribes, listener error clears stale data and sets `error`, write failure sets `error`; covers "Single listener", "Live updates", "Sign-out clears data", "Listener failure", "Failed write is reported"; verify they fail
- [x] 3.3 Define `BudgetTemplateService` in `src/services/budgetTemplateService.ts` and implement `src/stores/budgetTemplates.ts` (`setBudgetTemplateService`, validation via domain modules, `init`/`stop`, auth-uid watcher); verify 3.1 and 3.2 pass
- [x] 3.4 Refactor the store for parity with `categories.ts`; verify `npm run test -- src/stores` is green

## 4. Selector tweak and templates UI (component tests)

- [x] 4.1 Write a failing test in `src/components/CategorySelector.test.ts` for the optional `exclude` prop (excluded ids are not offered; default behavior unchanged); covers "Duplicate category in one template"; verify it fails
- [x] 4.2 Add the `exclude` prop to `src/components/CategorySelector.vue`; verify 4.1 and the existing selector tests pass
- [x] 4.3 Write failing tests in `src/views/TemplatesView.test.ts`: empty state, list shows name/count/total, create form saves category references with cent amounts, validation messages block save (name, no rows, bad amount), add/remove rows, edit amounts, delete requires confirmation and cancel keeps it, form closes immediately on valid save, store error shown; covers "Empty state", "Create a template", "Template appears in the list", "Add a category row", "Remove a category row", "Edit amounts", "Delete requires confirmation", "Cancel editing", "Form closes on valid save", "Failed write is reported"; verify they fail
- [x] 4.4 Write failing tests in the same file for inactive and unknown categories: inactive row shows name, icon, color and an "Inactive" chip, is saved unchanged, can be removed or edited, is not offered for new rows; unknown id shows "Unknown category"; renamed category shows the new name; covers "View a template with an inactive category", "Inactive row can be kept or removed", "Inactive category is not offered for new rows", "Unknown category reference", "Renamed category shows the new name"; verify they fail
- [x] 4.5 Implement `src/views/TemplatesView.vue` (list, fullscreen-on-xs form dialog with amount-text rows, delete confirmation, empty state, error alert) keeping logic in the store and domain modules; verify 4.3 and 4.4 pass
- [x] 4.6 Refactor duplicated form/dialog bits (compare with `CategoriesView.vue`); verify `npm run test -- src/components src/views` is green

## 5. Routing and shell integration

- [x] 5.1 Write failing tests in `src/router/router.test.ts` (unauthenticated `/templates` redirects to login; authenticated renders the Templates screen in the shell) and in `src/components/AppShell.test.ts` (primary navigation still exactly four destinations) and a Budgets view test for the "Manage templates" link; covers the three `app-shell` scenarios; verify they fail
- [x] 5.2 Add the `/templates` child route in `src/router/index.ts` and a "Manage templates" button in `src/views/BudgetsView.vue`; verify 5.1 passes
- [x] 5.3 Wire `setBudgetTemplateService(createFirebaseBudgetTemplateService(db))` and `useBudgetTemplatesStore(pinia).init()` in `src/main.ts`; verify `npm run test` and `npx vue-tsc --noEmit` pass

## 6. Firestore adapter and rules (Firebase Emulator Suite)

- [x] 6.1 Write failing emulator tests in `rules-tests/budgetTemplates.rules.test.ts`: owner read/write succeeds, user B read/write denied, unauthenticated denied, all on `users/A/budgetTemplates/t1`; covers "Owner access", "Another user is denied", "Unauthenticated access is denied"; run `npm run test:emulator` and confirm the cross-user and unauthenticated cases exercise the `budgetTemplates` path
- [x] 6.2 Write an emulator-backed test for `firebaseBudgetTemplateService`: created doc has `name` and `categories` of `{ categoryId, defaultAmount }` with integer cents and no display fields; update replaces rows; `remove` deletes the doc; subscription delivers live changes; templates writes leave a pre-seeded `monthlyBudgets/2026-12` document unchanged; covers "Create a template", "Edit amounts", "Confirmed delete", "Live updates", "Editing a template leaves budgets unchanged", "Deleting a template leaves budgets unchanged"; verify it fails before implementation
- [x] 6.3 Implement `src/services/firebaseBudgetTemplateService.ts` using `userPath`, `onSnapshot`, `addDoc`, `updateDoc`, `deleteDoc`; verify 6.2 passes via `npm run test:emulator`
- [x] 6.4 Confirm `vitest.rules.config.ts` globs pick up the new tests; verify `npm run test:emulator` is green

## 7. Integration checks

- [x] 7.1 Run `npm run test`, `npm run test:emulator`, and `npm run build`; verify all pass
- [x] 7.2 Manual check with `npm run dev`: create a template with decimal amounts, confirm the emulator doc stores integer cents and only `categoryId` references; deactivate a category and confirm the template still shows it flagged Inactive; edit and delete a template; verify the screen on mobile and desktop widths
