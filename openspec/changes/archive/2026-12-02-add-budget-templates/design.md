# Design

## Context

Story 02 established the pattern this change copies: a service interface plus a Firestore adapter (`categoryService.ts`, `firebaseCategoryService.ts`), a Pinia store with one cached `onSnapshot` listener started from `main.ts` (`useCategoriesStore().init()`), pure domain modules in `src/domain`, `userPath()` helpers, and a blanket owner-only rule `users/{userId}/{document=**}`. `useCategoriesStore().resolve(id)` already returns display data including inactive and "Unknown category" fallbacks, and `CategorySelector` lists active categories only. No money helpers exist yet; this is the first story that stores amounts. See proposal.md for motivation; requirements are in `specs/`.

## Goals / Non-Goals

**Goals:**
- Template logic (validation, cents conversion, totals) testable with no Firebase or Vue.
- Money helpers reusable by Stories 04, 05, 10 without floating-point math.
- Display data never copied into templates.

**Non-Goals:**
- Creating monthly budgets from templates (Story 04).
- Field-level security rules or blocking invalid shapes server-side (Story 12).
- Template ordering, duplication ("save as"), or sharing between users.
- Multi-currency or locale-specific parsing (decimal point only).

## Decisions

1. **Money module `src/domain/money.ts`.** `parseCents(text): number | null` parses `^\d+(\.\d{1,2})?$` (after trimming, optional thousands commas rejected) by splitting on `.` and combining integer parts with `BigInt`-free arithmetic (`whole * 100 + frac.padEnd(2, '0')`), returning `null` for anything else or above `MAX_CENTS = 9_999_999_999`. `formatCents(cents): string` renders `1,234.50` via integer division/modulo; `sumCents(values)` sums integers. No `parseFloat`, no `* 100`. Alternative: `Math.round(parseFloat(x) * 100)` - rejected (floating-point error, violates invariant).
2. **Pure domain module `src/domain/budgetTemplate.ts`.** `validateTemplateName(name, existing, ignoreId?)` (trim, required, case-insensitive unique across all templates), `validateTemplateRows(rows)` (at least one row, no duplicate `categoryId`, integer amounts in range), `templateTotal(rows)`. Mirrors `validateCategoryName`.
3. **Shared types.** `BudgetTemplateCategory { categoryId: string; defaultAmount: number }` and `BudgetTemplate { name: string; categories: BudgetTemplateCategory[] }` in `shared/types.ts`, free of Firebase imports. Document fields exactly match the project data model; no extra fields (e.g. no `createdAt`) to keep shape backward compatible with the documented model.
4. **Service interface + Firestore adapter.** `BudgetTemplateService` (`subscribe`, `create(uid, input)`, `update(uid, id, input)`, `remove(uid, id)`) and `firebaseBudgetTemplateService.ts` as the only file importing Firestore, using `userPath`, `addDoc`/`setDoc`-style update of whole `name` + `categories`, and `deleteDoc`. Whole-document overwrite of `categories` avoids partial array updates. Alternative: call Firestore from the store - rejected (same reasons as categories).
5. **Pinia store `useBudgetTemplatesStore`.** State `items`, `loading`, `error`; getter `sorted` (by name) and `byId`; `init()`/`stop()` with an `auth.uid` watcher exactly like the categories store; actions validate through the domain module before calling the service and set `error` on failure. Exposes `isValidName` / validation helpers so the view can validate synchronously.
6. **Hard delete is acceptable for templates.** Unlike categories, no other document references a template id (monthly budgets copy values, per Story 04), so deleting cannot orphan data. Confirmation dialog guards accidental deletes. Alternative: soft delete - rejected as unnecessary state.
7. **Inactive categories in a template.** Row display uses `categories.resolve(categoryId)`: shows name/icon/color plus a `v-chip` "Inactive" when `active` is false. The row's `CategorySelector` is only used for new rows; existing rows render read-only category info with an editable amount and remove button. The selector for new rows excludes categories already in the form (filter via a small `exclude` prop added to `CategorySelector`, defaulting to none, so existing usage is unchanged).
8. **Form state holds amounts as text.** Each row keeps `{ categoryId, amountText }`; on save, `parseCents` converts, per-row errors are shown on the amount field, and only then is the write fired. Editing an existing template pre-fills `formatCents` without thousands separators (plain `1250.50`) so it round-trips through `parseCents`.
9. **Writes are client-side.** No Cloud Function; owner-only rule is the authorization boundary. Same optimistic dialog close as categories: validate synchronously, close, fire write, report failure through `store.error` in a page-level `v-alert`.
10. **UI.** `TemplatesView.vue`: `v-list` of templates (name, count, total), add button, `v-dialog` form (`fullscreen` on xs via `useDisplay().xs`) with `v-text-field` name, repeating rows (`CategorySelector`/category label + `v-text-field` amount with `prefix="$"`, `inputmode="decimal"` + remove `v-btn`), "Add category" button, running total, delete confirmation `v-dialog`, empty state. Rows stack with `v-row`/`v-col` so they fit narrow viewports. Logic stays in the store and domain modules.
11. **Routing.** Add `/templates` as a child of the shell route (guarded by the existing `beforeEach`), and a "Manage templates" button in `BudgetsView` next to "Manage categories". `navigation.ts` unchanged.

**Firestore schema/index**: new subcollection per the project data model; reads are a single-collection listener (no composite index; sorting is client-side). **Security-rule implication**: covered by the existing wildcard; new emulator tests assert owner/other-user/unauthenticated behavior for `budgetTemplates`. Which logic runs where: all validation, conversion and writes are client-side; no Cloud Functions or transactions are involved, and no approval path is touched.

## Risks / Trade-offs

- [Wildcard rule permits arbitrary shapes, including non-integer amounts] → The client validates and tests assert integer cents; Story 12 adds server-side validation.
- [Duplicate template names across devices] → Low impact (ids are identity); client-side check only.
- [Dialog closes before the write is acknowledged] → Page-level error alert; list reverts via the listener (same as categories).
- [Template rows reference a category later deactivated or missing] → `resolve` fallbacks and the Inactive chip; covered by tests.
- [Concurrent edit from two devices overwrites `categories` wholesale] → Last write wins; acceptable for single-user configuration data.
- [Adding an `exclude` prop touches a shared component] → Optional prop with default; existing `CategorySelector` tests must stay green.

## Migration Plan

New collection only; no migration. Deploy with the frontend. Rollback: revert the commit; leftover `budgetTemplates` documents are harmless.
