# Design

## Context

Story 01 delivered auth (`useAuthStore` with `uid`, `whenReady`), the shell/router, `userPath()` helpers, a Firebase singleton (`src/firebase.ts`), and a blanket owner-only rule `users/{userId}/{document=**}`. Auth is accessed through an injected `AuthService` interface (`setAuthService`), which makes the store unit-testable without Firebase. This change mirrors that pattern for categories. See proposal.md for motivation; requirements are in `specs/`.

## Goals / Non-Goals

**Goals:**
- One cached `onSnapshot` listener shared app-wide, lifecycle-bound to the auth user.
- Category logic (validation, trimming, uniqueness, soft-delete) testable with no Firebase.
- A selector later stories can drop in with `v-model` = `categoryId`.

**Non-Goals:**
- Default/seeded categories, ordering/drag-sort, category archiving UI to reactivate (inactive categories can only be reused by name, not restored).
- Field-level security rules or blocking hard `delete` (Story 12).
- Budget, template, or expense logic that consumes categories.

## Decisions

1. **Service interface + Firestore adapter.** `CategoryService` (`subscribe(uid, onData, onError): Unsubscribe`, `create(uid, input)`, `update(uid, id, patch)`, `deactivate(uid, id)`) with `firebaseCategoryService.ts` as the only file importing Firestore. Mirrors `AuthService`; store tests inject a fake. Alternative: call Firestore from the store - rejected (harder to unit test, violates "business logic in services").
2. **Pure domain module `src/domain/category.ts`.** `normalizeName`, `validateCategoryName(name, existingActive, ignoreId?)`, `colorName(hex)`, and palette/icon constants (`CATEGORY_ICONS`; `CATEGORY_COLORS` as `{ name, value }` pairs, stored value stays the hex string). Vuetify's `color` prop does not accept hex in chips, so swatches use `v-btn` with a hex `color` and names are rendered as text for color-blind users. No Firebase or Vue imports, per the pure-logic TDD rule.
3. **Pinia store `useCategoriesStore`.** State: `items` (all, including inactive), `loading`, `error`. Getters: `active` (sorted by name), `byId` map, `resolve(id)` returning `{ id, name, icon, color, active }` or the "Unknown category" fallback. `start()` opens a single listener (idempotent), `stop()` closes it and clears state. A watcher on `auth.uid` (set up in `App`/store init) starts on sign-in and stops on sign-out. Actions delegate to the service after domain validation and set `error` on failure. Alternative: per-component listeners - rejected by the requirement for one cached listener.
4. **Soft delete = `updateDoc({ active: false })`.** The UI never calls `deleteDoc`. Reuse of an inactive name is allowed because uniqueness is only checked against active categories.
5. **Writes are client-side.** No Cloud Function is needed; the owner-only rule is the authorization boundary. `createdAt` uses `serverTimestamp()`. The shared type is `Category { name: string; icon: string; color: string; active: boolean; createdAt: Timestamp-like }` in `shared/types.ts`, kept free of Firebase SDK imports (generic timestamp shape) so functions can reuse it.
6. **UI.** `CategoriesView.vue` (`v-list` of active categories, FAB/button to add, `v-dialog` form with `v-text-field`, icon picker and color picker built from wrapping flex rows of `v-btn` (round swatches for colors, with a check on the selected one) over the curated lists, with the selected color's name shown as text below the swatches, `v-dialog` delete confirmation, `v-alert` for errors, empty state). `CategorySelector.vue` wraps `v-autocomplete` with `item-title=name`, `item-value=id`, icon and color in the item slot; it merges the currently selected inactive category into its displayed items so the value stays visible without being offered otherwise. No new UI dependencies.
7. **Optimistic dialog close.** Firestore's `addDoc`/`updateDoc` promises resolve only on server acknowledgement. The view validates synchronously via `store.isValidName`, closes the dialog (Save and Delete confirmation), then fires the write; local latency compensation updates the list through `onSnapshot`, and failures set `store.error`, shown as a page-level alert. Alternative: await the write before closing - rejected because the dialog could stay open indefinitely.
8. **Routing.** Add `/categories` as a child of the shell route (auth-guarded by the existing `beforeEach`). A "Manage categories" `v-btn` with `to="/categories"` is added to `BudgetsView`. `navigation.ts` is unchanged, keeping four primary destinations.

**Firestore schema/index**: new subcollection per the project data model; reads are single-collection (no composite index needed, sorting is client-side). Security-rule implication: covered by the existing wildcard; new emulator tests assert it for `categories`.

## Risks / Trade-offs

- [Wildcard rule permits hard delete and arbitrary fields] → Accepted for Phase 1; the UI never hard-deletes; Story 12 adds validation.
- [Duplicate-name check is client-side, so concurrent devices could create duplicates] → Low impact (ids are the identity); documented, no server enforcement.
- [Dialog closes before the write is confirmed, so a failed write is reported after the fact] → Page-level error alert; the list reverts via the listener.
- [Listener started before auth ready could use a null uid] → Store only starts when `auth.uid` is non-null and stops on null; covered by unit tests.
- [Unknown ids for deleted-in-dev data] → `resolve` returns a fallback instead of throwing.

## Migration Plan

New collection only; no migration. Deploy with the frontend. Rollback: revert the commit; leftover `categories` documents are harmless.
