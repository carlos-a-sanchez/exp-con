# Design

## Context

Phase 1 already has the Category Catalog and Budget Templates built as: pure domain module (`src/domain/*`, with `money.ts` cents helpers) → service interface (`src/services/*Service.ts`) + Firebase implementation (`firebase*Service.ts`) → Pinia store with an injected service and `onSnapshot` subscription started from `main.ts` → Vuetify view. Paths go through `userPath()`. Shared Firestore types live in `shared/types.ts` (`MonthKey` already declared). `firestore.rules` has a single owner-only wildcard on `users/{userId}/{document=**}`, which already covers the new paths. `BudgetsView.vue` is a placeholder with links. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Follow the existing domain/service/store/view layering so the feature is consistent and testable.
- Make month creation and allocation edits atomic and exact in integer cents.
- Fix the field names `approveExpense` (story 08) will later write.

**Non-Goals:**
- No expense approval, `spentAmount` mutation, or dashboard (stories 08/09).
- No Cloud Function; no new rules logic beyond tests (story 12 hardens shape validation).
- No month deletion, no editing of `spentAmount` from the UI.

## Decisions

1. **Client-side Firestore `runTransaction` for create and edit; no Cloud Function.** Creation reads the month doc (and clone source categories) and writes the month + all category docs in one transaction. Duplicate rejection is `tx.get(month).exists()` inside the transaction, which also resolves concurrent creation. Alternative: a callable function - rejected: adds a contract and deploy surface for no server-only logic, and the owner-only rule already protects data. Firestore transactions allow up to 500 writes; categories per month are far below that.

2. **Pure domain module `src/domain/monthlyBudget.ts`** (no Firebase): `isValidMonthKey`, `ragFlag(spent, allocated)` (integer compare: `spent*4 >= allocated*3` yellow, `spent >= allocated` red, zero-allocation rules), `buildFromTemplate`, `buildFromClone` (spent reset), `recomputeCategory`, `recomputeMonth` (sum via `sumCents`), and allocation validation reusing `parseCents`/`MAX_CENTS`. Services only translate these results to writes. Integer comparisons avoid percentage floats. Alternative: compute in the store - rejected, harder to unit test.

3. **Service interface `MonthlyBudgetService`** with `subscribeMonths`, `subscribeCategories(uid, month)`, `createMonth(uid, month, source)` where `source` is `{ kind: 'template', categories } | { kind: 'clone', from } | { kind: 'blank' }`, `setAllocation`, `addCategory`, `removeCategory`. The template source is passed as already-resolved rows from the templates store, so the service need not read templates and the month is a snapshot. A typed `MonthExistsError` / `SourceMonthNotFoundError` lets the store show clear messages. Mirrors `BudgetTemplateService` (injected via `setMonthlyBudgetService`).

4. **Edits adjust totals by delta inside the transaction.** The client SDK transaction can only `get` document references, not query a subcollection, so the transaction reads the month doc and the one affected category doc and applies `new - old` to `totalAllocated` (and `totalSpent`), then recomputes `statusFlag`. All writers go through such transactions, so totals cannot drift. Remove is refused when `spentAmount > 0`.

5. **Schema (additive).** Types `MonthlyBudget`, `MonthlyBudgetCategory`, `RagFlag = 'GREEN' | 'YELLOW' | 'RED'` in `shared/types.ts`. `remainingAmount` may be negative (overspent). `month` equals the document ID. No new index: queries are single-collection reads (months ordered client-side by key descending; ID order suffices). No migration needed.

6. **Security rules.** Unchanged `firestore.rules`; emulator tests assert owner allowed, other user and unauthenticated denied on both the month and its `categories`. Because clients can write `spentAmount`, tightening is deferred to story 12 (noted risk).

7. **UI.** `BudgetsView.vue` keeps the existing "Manage templates/categories" buttons and adds: `v-select` month selector (newest first) with `v-chip` RAG flags, a create dialog (`v-btn-toggle`/tabs for Template / Clone / Blank; `v-select` for template or source month; month input defaulting to the next free month), and a category table/list with `v-progress-linear`, inline allocation editing using the shared `CategorySelector` for adding categories. Use `useDisplay()` for `xs` fullscreen dialogs like `TemplatesView`. Category display data is resolved from `useCategoriesStore`, never stored. Store subscribes to months on login (`init()` like other stores) and to the selected month's categories on selection. Month key text input validated by `isValidMonthKey`; a `type="month"` input is avoided for browser consistency.

## Risks / Trade-offs

- [Client can write `spentAmount`/flags directly] → Accepted for Phase 1; story 12 adds rule validation and story 08 makes `approveExpense` the sole intended writer.
- [Clone races with edits to the source month] → The source categories are read just before the creation transaction (queries are not allowed inside client transactions); only allocations are copied, so a concurrent edit at worst yields a slightly stale allocation. The duplicate check on the target remains atomic.
- [Zero-allocation flag semantics are an assumption] → Documented in the spec; one pure function to change.
- [Large template/clone beyond 500 writes] → Not realistic for a personal budget; the transaction errors visibly and leaves nothing behind.
- [Offline creation] → Firestore transactions require connectivity; failure shows an error and writes nothing.

## Migration Plan

Additive only; no data migration. Deploy by shipping the frontend. Rollback: revert the change; leftover `monthlyBudgets` documents are inert.
