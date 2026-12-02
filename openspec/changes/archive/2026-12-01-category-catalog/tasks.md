# Tasks

## 1. Shared type and domain logic (pure unit tests)

- [x] 1.1 Write failing tests in `src/domain/category.test.ts` for `normalizeName` (trim) and `validateCategoryName` (empty, whitespace, case-insensitive duplicate among active only, ignore self on rename, inactive name reusable); covers "Name validation", "Names are trimmed", "Reuse of an inactive name"; verify they fail
- [x] 1.2 Add `Category` type to `shared/types.ts` and implement `src/domain/category.ts` (with `CATEGORY_ICONS` and `CATEGORY_COLORS` constants); verify 1.1 tests pass
- [x] 1.3 Refactor shared helpers if duplicated; verify `npm run test -- src/domain` stays green and `npx vue-tsc --noEmit` passes

## 2. Category service interface and store (unit tests with a fake service)

- [x] 2.1 Write failing tests in `src/stores/categories.test.ts` for: create/update/deactivate delegating to the service; `active` excludes inactive and is name-sorted; `resolve` returns inactive categories and the "Unknown category" fallback; covers "Create a category", "Rename a category", "Delete a category in use", "Resolve by id", "Unknown id"; verify they fail
- [x] 2.2 Write failing store tests for listener lifecycle: single listener when `start()` is called twice, live updates from the fake emitter, `stop()` clears state and unsubscribes on sign-out, listener error sets `error` and clears stale data; covers "Single listener", "Live updates", "Sign-out clears data", "Listener failure"; verify they fail
- [x] 2.3 Define `CategoryService` in `src/services/categoryService.ts` and implement `src/stores/categories.ts` (`setCategoryService`, validation via domain module, `start`/`stop`, auth-uid watcher); verify 2.1 and 2.2 pass
- [x] 2.4 Refactor the store (naming, error handling parity with `auth.ts`); verify `npm run test -- src/stores` is green

## 3. Selector and management UI (component tests)

- [x] 3.1 Write failing tests in `src/components/CategorySelector.test.ts`: lists active only, search and select emits the `categoryId`, deactivated current value still displays but is not offered; covers "Select a category", "Inactive category is not offered", "Previously selected inactive category"; verify they fail
- [x] 3.2 Implement `src/components/CategorySelector.vue` (`v-autocomplete` with icon/color item slot); verify 3.1 passes
- [x] 3.3 Write failing tests in `src/views/CategoriesView.test.ts`: empty state, create dialog saves via the store, validation message blocks save, edit changes name/icon/color, delete shows confirmation and deactivates only after confirming, store error shown; covers "Empty state", "Delete requires confirmation", "Name validation", "Rename a category"; verify they fail
- [x] 3.4 Implement `src/views/CategoriesView.vue` (list, form dialog with icon and color pickers, delete confirmation, empty state, error alert) keeping logic in the store; verify 3.3 passes
- [x] 3.5 Refactor shared form/dialog bits if duplicated; verify `npm run test -- src/components src/views` is green

## 4. Routing and shell integration

- [x] 4.1 Write failing tests in `src/router/router.test.ts` (unauthenticated `/categories` redirects to login; authenticated renders the Categories screen in the shell) and in `src/components/AppShell.test.ts` (primary navigation still exactly four destinations); covers the three `app-shell` scenarios; verify they fail
- [x] 4.2 Add the `/categories` child route in `src/router/index.ts` and a "Manage categories" button linking to it in `src/views/BudgetsView.vue`; verify 4.1 passes
- [x] 4.3 Wire `setCategoryService(firebaseCategoryService)` and store startup in `src/main.ts`; verify `npm run test` and `npx vue-tsc --noEmit` pass

## 5. Firestore adapter and rules (Firebase Emulator Suite)

- [x] 5.1 Write failing emulator tests in `rules-tests/` for the `categories` collection: owner create/update/deactivate succeeds, user B read/write denied, unauthenticated denied; covers "Owner access", "Another user is denied", "Unauthenticated access is denied"; run `npm run test:emulator` and confirm the expected state (these should pass against the existing wildcard rule, so confirm the cross-user and unauth cases actually exercise the `categories` path)
- [x] 5.2 Write an emulator-backed test for `firebaseCategoryService`: created doc has `name`, `icon`, `color`, `active: true`, server `createdAt`; `deactivate` keeps the document with `active: false`; subscription delivers live changes; verify it fails before implementation
- [x] 5.3 Implement `src/services/firebaseCategoryService.ts` using `userPath`, `onSnapshot`, `addDoc`/`updateDoc` (no `deleteDoc`); verify 5.2 passes via `npm run test:emulator`
- [x] 5.4 Update `vitest.rules.config.ts` include globs if needed so the service test runs; verify `npm run test:emulator` is green

## 6. Integration checks

- [x] 6.1 Run `npm run test`, `npm run test:emulator`, and `npm run build`; verify all pass
- [x] 6.2 Manual check with `npm run dev`: create, rename, recolor, and delete a category; confirm it disappears from the selector, the Firestore emulator doc has `active: false`, and Categories works on mobile and desktop widths

## 7. Post-review UI adjustments

- [x] 7.1 Close the create/edit dialog and delete confirmation immediately on valid Save/Delete (`store.isValidName`, write fired afterwards); verify `CategoriesView.test.ts` tests for closing without server ack and for failed saves shown on the page pass; covers "Dialogs close on confirm", "Failed write is reported"
- [x] 7.2 Replace chip-based color picker with named swatches (`{ name, value }` palette, `colorName`), show the selected color name below the swatches and as list subtitle; verify the color-name test passes; covers "Selected color name is shown", "Color name in the list"
- [x] 7.3 Make icon and color pickers wrap onto multiple rows; verify all colors are selectable in the browser; covers "All options are reachable"

## Workflow follow-up

- Archive the change after review; Stories 03-11 consume `useCategoriesStore` and `CategorySelector`.
