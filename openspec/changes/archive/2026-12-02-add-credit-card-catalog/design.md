# Design

## Context

Stories 01-04 delivered auth, the shell, `userPath()`, injected-service stores, a blanket owner-only rule on `users/{userId}/{document=**}`, the category catalog (`CategoryService`, `useCategoriesStore`, `CategorySelector`) and `src/domain/money.ts` (`parseCents`, `formatCents`). The card catalog reuses those patterns end to end. `CardsView.vue` is currently a placeholder. See proposal.md for motivation; requirements are in `specs/`.

## Goals / Non-Goals

**Goals:**
- Same shape as categories: service interface + Firestore adapter, store with one cached listener, thin components.
- Card validation and cents conversion as pure, Firebase-free functions.
- A selector Stories 07b and later drop in with `v-model` = `cardId`.

**Non-Goals:**
- Statements (`monthlyStatements`), installment plans, balances, utilization or debt analytics (Phase 3).
- Field-level security rules or blocking hard `delete` (Story 12).
- Restoring archived cards in the UI.
- Linking expenses to cards or blocking deletion based on expense queries (expenses do not exist yet).

## Decisions

1. **Archive instead of block.** The story allows "blocked or archived". Expenses are not yet written, so a reference check is impossible, and a check would be racy anyway. Delete always sets `active: false`, matching the categories pattern and keeping references valid unconditionally. Alternative: query expenses and block - rejected (no expenses collection yet; adds a composite-index dependency).
2. **Additive fields `active` and `createdAt`.** The documented model lacks them; they are additive and backwards compatible, needed for archive and stable ordering. `createdAt` uses `serverTimestamp()`. Shared type `CreditCard { name; bank; last4; closingDay; dueDay; creditLimit; active; createdAt }` goes in `shared/types.ts` with the SDK-free timestamp shape used by `Category`.
3. **Pure domain module `src/domain/creditCard.ts`.** `validateCreditCardInput(raw)` takes the raw form strings and returns either `{ ok: true, value: CreditCardInput }` (trimmed text, `last4` string, integer days, `creditLimit` via `parseCents`) or `{ ok: false, errors: Partial<Record<field, string>> }`. `last4` is validated with `/^\d{4}$/`; days with `Number.isInteger` and range 1-31. No Vue or Firebase imports. Money uses existing `parseCents`/`formatCents`; no floats.
4. **Service interface + adapter.** `CreditCardService` (`subscribe`, `create`, `update`, `archive`) in `creditCardService.ts`; `firebaseCreditCardService.ts` is the only Firestore importer and uses `addDoc`/`updateDoc`, never `deleteDoc`. Mirrors `CategoryService`.
5. **Pinia store `useCreditCardsStore`.** State `items`, `loading`, `error`; getters `active` (sorted by name, case-insensitive), `byId`, `resolve(id)` returning card data or an "Unknown card" fallback (inactive cards resolve). `init()` watches `auth.uid` to start/stop one idempotent listener; actions validate through the domain module and delegate to the service, setting `error` on failure. `setCreditCardService` for injection; wired in `main.ts`.
6. **UI.** `CardsView.vue`: `v-data-table` at md+, `v-list` at xs/sm (via `useDisplay`), "Add card" button, `v-dialog` form (`v-text-field` x6; numeric fields as text inputs so validation messages come from the domain function, limit entered in currency units and converted with `parseCents`), delete confirmation `v-dialog`, `v-alert` for store errors. Dialogs close optimistically on valid submit, as in categories (decision 7 there), because Firestore promises resolve only on server ack. `CreditCardSelector.vue` wraps `v-autocomplete` (`item-title` name, `item-value` id; custom filter on name, bank, last4) and merges an archived current value into displayed items. No new UI dependencies.
7. **Routing.** The Cards route already exists in the shell; only its view content changes. `navigation.ts` is unchanged.

**Client vs server**: all logic is client-side (validation, cents conversion, archive). No Cloud Function or transaction. The owner-only rule is the authorization boundary.

**Firestore schema/index**: new `creditCards` subcollection, single-collection reads, client-side sort, no composite index. Security-rule implication: covered by the existing wildcard; emulator tests assert it for `creditCards`.

## Risks / Trade-offs

- [Wildcard rule allows arbitrary fields and hard delete] -> Accepted for Phase 1; UI never hard-deletes; Story 12 adds validation.
- [Archived cards accumulate with no restore UI] -> Acceptable; restore can be added later without a schema change.
- [Optimistic dialog close hides failed writes until the alert] -> Page-level error alert; listener reverts the list.
- [`last4` plus bank is not unique] -> No duplicate check; users may legitimately hold similar cards, ids are the identity.
- [Listener started with null uid] -> Store only starts when `auth.uid` is non-null; unit-tested.

## Migration Plan

New collection only; additive fields; no migration. Deploy with the frontend. Rollback: revert the commit.
