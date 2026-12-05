# Tasks

## 1. Domain: empty manual draft (pure unit tests)

- [x] 1.1 Write failing tests in `src/domain/draft.test.ts` for `emptyManualDraft(today)`: `source: "MANUAL"`, `receiptImageUrl: null`, date/`monthKey`, zero items, `totalAmount` 0, null payment fields, `approvedAt: null` (spec: Manual expense creation action); confirm they fail
- [x] 1.2 Implement `emptyManualDraft` in `src/domain/draft.ts`; verify `npx vitest run src/domain/draft.test.ts` passes
- [x] 1.3 Add tests that a manual empty draft fails `canApprove`, and that `0.10 + 0.20` item amounts total exactly 30 cents (spec: Manual draft readiness and totals); verify pass, refactor if needed

## 2. Service and store (unit tests with fakes)

- [x] 2.1 Write failing store tests in `src/stores/drafts.test.ts` for `createManual()`: calls service once with uid, returns the new id, sets an error on failure, ignores a second call while in flight (spec: Creation failure)
- [x] 2.2 Add `createManual(uid): Promise<string>` to `ExpenseDraftService`, implement with `addDoc` + server timestamps in `firebaseExpenseDraftService.ts` (extend its test), and add `createManual` to `useDraftsStore` with a `creating` flag; verify focused tests pass
- [x] 2.3 Add store/view tests that creating, editing and deleting a manual draft never calls budget or statement services (spec: Manual drafts do not affect balances)

## 3. UI: entry point and review

- [x] 3.1 Write failing `AppShell.test.ts` tests: Manual expense button on md+, menu/secondary FAB on xs; activating it creates a draft and navigates to `/drafts/:id`; navigation destinations remain exactly four (specs: Create from mobile/desktop; `app-shell` unchanged)
- [x] 3.2 Implement the action in `src/components/AppShell.vue` using Vuetify components only; verify the tests pass and an error message shows on failure
- [x] 3.3 Add `DraftReviewView.test.ts` cases for a manual draft: no image pane/thumbnail, no "Try Again", Approve disabled when empty or when Credit Card has no card (specs: No image and no retry; Credit card without card); fix the view only if a test fails
- [x] 3.4 Add a `DraftsView.test.ts` case that a manual draft is listed labelled "Manual" (spec: Listed as manual)

## 4. Firebase Emulator: security rules and approval

- [x] 4.1 Write failing emulator tests in `rules-tests/approveExpense.rules.test.ts` / `drafts.rules.test.ts`: APPROVED with `items: []` denied, APPROVED with null `paymentMethod` denied, valid AI and MANUAL approvals allowed, other user and unauthenticated create/read/write denied (specs: Approved expense data validity, Unauthenticated creation denied, Another user cannot access it)
- [x] 4.2 Add `validApproved` check to `create` and `update` of `users/{userId}/expenses/{expenseId}` in `firestore.rules`; verify `npm run test:emulator` passes
- [x] 4.3 Add an emulator test that approving a manual draft via `approveExpense` deducts each item from its own category in integer cents and that an unapproved manual draft leaves budget and statement docs unchanged (spec: Manual drafts do not affect balances until approved)

## 5. Docs and final verification

- [x] 5.1 Update `README.md` with the manual expense flow; verify the documented steps work with `npm run dev`
- [x] 5.2 Run `npm run test`, `npm run test:emulator`, typecheck and lint, and `openspec validate add-manual-expense-entry --strict`; all must pass
