## Why

Users create a new monthly budget every month; reusable templates (PRD FR-2.2) let them define a set of categories with default amounts once and reuse it. Story 04 (monthly budgets) needs templates to exist so a month can be created from one. Categories already exist (Story 02), so templates can now reference them by `categoryId`.

## What Changes

- Delivery phase: **Phase 1 - Foundation & Budgets**. Depends on Story 01 (`user-auth`, `app-shell`) and Story 02 (`category-catalog`).
- Add Firestore collection `users/{uid}/budgetTemplates/{templateId}` with `{ name, categories: [{ categoryId, defaultAmount }] }`. Only `categoryId` references are stored (no name/icon/color copies); `defaultAmount` is an integer number of cents.
- Add a Templates management UI (route `/templates`) to create, edit, and delete templates: add/remove categories chosen with the existing `CategorySelector` and set a default amount per category.
- Add money helpers (decimal text <-> integer cents, formatting) with no floating-point arithmetic; this is the first story that stores money, so later stories reuse them.
- Add pure template domain logic (name validation, category-row validation, total in cents).
- Add a template store/service following the `categories` pattern (service interface + Firestore adapter + Pinia store with one cached `onSnapshot` listener).
- Templates referencing a deactivated category still display it, resolved through `useCategoriesStore().resolve`, flagged "Inactive".
- Templates are plain configuration: editing or deleting one never touches monthly budgets (a budget created from a template copies the values; Story 04).
- Add `BudgetTemplate` and `BudgetTemplateCategory` types to `shared/types.ts`.

## Capabilities

### New Capabilities
- `budget-templates`: per-user template CRUD with category references and cent-based default amounts, inactive-category display, cached real-time listener, and owner-only access.

### Modified Capabilities
- `app-shell`: adds the authenticated `/templates` route inside the shell, reachable from the Budgets destination, without a fifth primary navigation destination.

## Impact

- **Firestore data model**: new `budgetTemplates` subcollection, shape exactly as in the project data model. No migration (new collection). Amounts are integer cents; future shape changes need a migration note.
- **Security rules**: existing owner-only wildcard `users/{userId}/{document=**}` already covers `budgetTemplates`; add emulator tests proving owner access and cross-user/unauthenticated denial. Field validation (integer `defaultAmount`, etc.) is deferred to Story 12; the client enforces it for now.
- **Cloud Functions contracts**: none changed. Expenses are not touched, so the DRAFT vs APPROVED invariant is unaffected: templates never read or write expenses, balances, or card statements.
- **Code**: `shared/types.ts`, new `src/domain/money.ts`, `src/domain/budgetTemplate.ts`, `src/services/budgetTemplateService.ts`, `src/services/firebaseBudgetTemplateService.ts`, `src/stores/budgetTemplates.ts`, `src/views/TemplatesView.vue`, `src/router/index.ts`, `src/views/BudgetsView.vue`, `src/main.ts`, `rules-tests/`.
- **Dependencies**: none added; Vuetify and Pinia only.
- **Affected teams**: frontend (UI, store, money helpers), backend/Firebase (rules tests), and the owner of Story 04, which consumes the template store.
- **Rollback plan**: revert the change commit; the route, store, and components are additive. Leftover `budgetTemplates` documents are harmless and can be removed from dev data; no other collection depends on them yet.
- **Assumptions**: a template needs a trimmed, non-empty name, unique case-insensitively among templates, and at least one category; a category appears at most once per template; `defaultAmount` is an integer >= 0 and <= 9,999,999,999 cents; only active categories can be newly added, but existing rows for deactivated categories are kept and can be removed or have their amount edited; deleting a template is a hard delete behind a confirmation; amounts are typed as decimals with up to two places (e.g. `1250.50`) and converted to cents by string parsing; display currency formatting uses a fixed two-decimal format without currency conversion.
