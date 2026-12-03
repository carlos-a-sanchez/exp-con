# Tasks

## 1. Shared type and domain logic (pure unit tests)

- [x] 1.1 Write failing tests in `src/domain/creditCard.test.ts` for `validateCreditCardInput`: empty/whitespace name and bank, `last4` of "42a"/"123"/"12345", days 0/32/10.5/"abc", limit negative/non-numeric/3 decimals, valid input returns trimmed text and `creditLimit` "1234.56" -> 123456; covers "Invalid last4", "Invalid day values", "Invalid limit", "Required text fields are trimmed", "Amounts are stored as integer cents"; verify they fail
- [x] 1.2 Add `CreditCard` type to `shared/types.ts` and implement `src/domain/creditCard.ts` using `parseCents`; verify 1.1 passes
- [x] 1.3 Refactor shared helpers if duplicated; verify `npm run test -- src/domain` is green and `npx vue-tsc --noEmit` passes

## 2. Service interface and store (unit tests with a fake service)

- [x] 2.1 Write failing tests in `src/stores/creditCards.test.ts` for: create/update/archive delegating to the service with validated input; invalid input sets errors and never calls the service; `active` excludes archived and is name-sorted; `resolve` returns archived cards and the "Unknown card" fallback; covers "Create a card", "Edit a card", "Delete a card with linked expenses", "Resolve by id", "Unknown id", "Invalid last4"; verify they fail
- [x] 2.2 Write failing store tests for listener lifecycle: single listener when started twice, live updates from the fake emitter, sign-out stops and clears, listener error clears data and sets `error`; covers "Single listener", "Live updates", "Sign-out clears data", "Listener failure"; verify they fail
- [x] 2.3 Define `CreditCardService` in `src/services/creditCardService.ts` and implement `src/stores/creditCards.ts` (`setCreditCardService`, `init`, auth-uid watcher, domain validation); verify 2.1 and 2.2 pass
- [x] 2.4 Refactor the store (naming and error-handling parity with `categories.ts`); verify `npm run test -- src/stores` is green

## 3. Selector and Cards screen (component tests)

- [x] 3.1 Write failing tests in `src/components/CreditCardSelector.test.ts`: lists active only, search by name/bank/last4 and select emits the id, archived current value still displays but is not offered; covers "Select a card", "Archived card is not offered", "Previously selected archived card"; verify they fail
- [x] 3.2 Implement `src/components/CreditCardSelector.vue` (`v-autocomplete`); verify 3.1 passes
- [x] 3.3 Write failing tests in `src/views/CardsView.test.ts`: empty state, listed card shows "•••• 4242" and "50,000.00", create dialog saves via the store, validation messages block save for bad last4/days/limit, edit updates, delete shows confirmation and archives only after confirming, dialog closes before write ack, store error shown; covers "Empty state", "Card is listed", "Create a card", "Invalid last4", "Invalid day values", "Delete requires confirmation", "Failed write is reported"; verify they fail
- [x] 3.4 Implement `src/views/CardsView.vue` (`v-data-table` md+, `v-list` xs/sm, form dialog, delete confirmation, empty state, error alert), logic kept in the store and domain module; verify 3.3 passes
- [x] 3.5 Refactor shared form/dialog bits if duplicated with `CategoriesView`; verify `npm run test -- src/components src/views` is green

## 4. App wiring

- [x] 4.1 Wire `setCreditCardService(createFirebaseCreditCardService(db))` and `useCreditCardsStore(pinia).init()` in `src/main.ts`; verify `npm run test` and `npx vue-tsc --noEmit` pass
- [x] 4.2 Confirm `src/router/router.test.ts` and `src/components/AppShell.test.ts` still pass unchanged (Cards route renders in the shell; four primary destinations); add an assertion that the Cards route renders the Cards screen if missing

## 5. Firestore adapter and rules (Firebase Emulator Suite)

- [x] 5.1 Write emulator tests in `rules-tests/creditCards.rules.test.ts`: owner create/update/archive succeeds, user B read/write denied, unauthenticated denied; covers "Create a card", "Unauthorized access to cards"; run `npm run test:emulator` and confirm the cross-user and unauthenticated cases exercise the `creditCards` path
- [x] 5.2 Write an emulator-backed test for `firebaseCreditCardService`: created doc has all fields, `creditLimit` integer cents, `active: true`, server `createdAt`; `archive` keeps the document with `active: false`; subscription delivers live changes; verify it fails before implementation
- [x] 5.3 Implement `src/services/firebaseCreditCardService.ts` using `userPath`, `onSnapshot`, `addDoc`/`updateDoc` (no `deleteDoc`); verify 5.2 passes via `npm run test:emulator`
- [x] 5.4 Update `vitest.rules.config.ts` include globs if needed; verify `npm run test:emulator` is green

## 6. Integration checks

- [x] 6.1 Run `npm run test`, `npm run test:emulator`, and `npm run build`; verify all pass
- [x] 6.2 Manual check with `npm run dev`: add, edit and delete a card; confirm it leaves the list and selector, the emulator doc has `active: false`, validation messages appear, and the screen works at mobile and desktop widths

## Workflow follow-up

- Archive the change after review; Story 07b consumes `useCreditCardsStore` and `CreditCardSelector`.
