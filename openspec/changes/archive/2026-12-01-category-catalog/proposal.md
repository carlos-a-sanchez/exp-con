# Proposal

## Why

Budget Categories are the single source of truth referenced by templates, monthly budgets, installment plans, and expense items (PRD FR-2.0). Stories 03-11 all store only a `categoryId`, so the catalog and a shared way to resolve category display data must exist first.

## What Changes

- Delivery phase: **Phase 1 - Foundation & Budgets**. Depends on Story 01 (`user-auth`, `app-shell`).
- Add Firestore collection `users/{uid}/categories/{categoryId}` with `{ name, icon, color, active, createdAt }`.
- Add a Categories management UI (route `/categories`) to create, rename, change icon/color, and deactivate (soft-delete, `active: false`) categories.
- Add a shared Pinia categories store backed by one cached `onSnapshot` listener, with helpers to resolve display data (name, icon, color) by `categoryId`, including inactive categories so historical references still resolve.
- Add a reusable `CategorySelector` component (`v-autocomplete`) listing active categories only.
- Add `Category` document type to `shared/types.ts` so app and functions share it.
- Categories are never hard-deleted from the UI; renames/recolors apply retroactively because nothing copies display data.

## Capabilities

### New Capabilities
- `category-catalog`: per-user category CRUD with soft-delete, the cached shared category store with display-data resolution, and the reusable active-only category selector.

### Modified Capabilities
- `app-shell`: adds the `/categories` authenticated route inside the shell (reachable from the Budgets view; the four primary navigation destinations are unchanged).

## Impact

- **Firestore data model**: new `categories` subcollection, shape exactly as in the project data model. No migration needed (new collection). Amounts: none stored. Future schema changes need a migration note.
- **Security rules**: existing owner-only wildcard `users/{userId}/{document=**}` already covers `categories`; add emulator tests proving owner access and cross-user/unauthenticated denial for this collection. Tightening to field validation (e.g. blocking `delete`) is deferred to Story 12.
- **Cloud Functions contracts**: none changed. The future extraction function (Story 06) will read active categories from this collection.
- **Code**: `shared/types.ts`, new `src/services/categoryService.ts` (Firestore adapter behind an interface), `src/stores/categories.ts`, `src/components/CategorySelector.vue`, `src/views/CategoriesView.vue`, `src/router/index.ts`, `src/views/BudgetsView.vue`, `rules-tests/`.
- **Dependencies**: none added; Vuetify and Pinia only.
- **Affected teams**: frontend (UI, store), backend/Firebase (rules tests), and the owners of Stories 03-11, who consume the store and selector.
- **Rollback plan**: revert the change commit; the route, store, and components are additive. The `categories` collection can stay (unreferenced) or be removed from emulator/dev data; no other collection depends on it yet.
- **Assumptions**: icons are `mdi-*` names chosen from a curated list; colors are stored as hex strings chosen from a named preset palette (each color has a text name so the UI never relies on color perception alone); names are trimmed, required, and unique case-insensitively among active categories; users are not seeded with default categories.
