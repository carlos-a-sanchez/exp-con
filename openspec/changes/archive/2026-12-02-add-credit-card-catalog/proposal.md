# Proposal

## Why

Credit cards must be selectable as a payment method on expenses and carry the data (billing cycle days, limit) that later debt analytics need (PRD FR-3.1). Phase 1 already delivers categories, templates and monthly budgets; the Cards screen is still an empty placeholder, and Stories 07b (manual expense entry) and 08+ (approval, statements) cannot reference a card until a catalog exists.

## What Changes

- Add a per-user credit card catalog at `users/{uid}/creditCards/{cardId}` with `name`, `bank`, `last4`, `closingDay`, `dueDay`, `creditLimit` (integer cents), plus `active` and `createdAt`.
- Add a pure domain module validating card input (name/bank required, `last4` exactly 4 digits, days integers 1-31, limit a non-negative integer in cents).
- Add a card service interface + Firestore adapter and a Pinia store with a single cached `onSnapshot` listener bound to the auth user, mirroring categories.
- Replace the `CardsView` placeholder with a CRUD UI: `v-list`/`v-data-table` of cards, a form dialog with validation, and a delete confirmation.
- Add a reusable `CreditCardSelector` component (`v-autocomplete`, `v-model` = `cardId`) for later stories.
- Deleting a card is an **archive** (`active: false`), never a hard delete, so references from expenses and statements stay valid. Archived cards are not offered in the selector but still resolve by id.
- Add emulator tests for owner-only access to `creditCards`.
- No Cloud Function changes. No **BREAKING** changes.

## Capabilities

### New Capabilities
- `credit-card-catalog`: per-user credit card catalog (storage shape, validation, archive-instead-of-delete, shared cached listener, CRUD screen and reusable selector).

### Modified Capabilities
<!-- None: the existing app-shell Cards route is unchanged; only its placeholder content is replaced. -->

## Impact

- **Delivery phase**: Phase 1 (Foundation & Budgets), Story 05.
- **Firestore data model**: new `creditCards` subcollection as already defined in the project model; two additive fields (`active`, `createdAt`) are introduced for archiving and ordering. No existing document shape changes, so no migration. `monthlyStatements` and `installmentPlans` subcollections are out of scope.
- **Security rules**: covered by the existing owner-only wildcard `users/{userId}/{document=**}`; new emulator tests assert owner access and cross-user/unauthenticated denial for `creditCards`. Field validation is deferred to Story 12.
- **Cloud Functions contracts**: none.
- **Code**: `shared/types.ts` (new `CreditCard`), new `src/domain/creditCard.ts`, `src/services/creditCardService.ts` + `firebaseCreditCardService.ts`, `src/stores/creditCards.ts`, `src/components/CreditCardSelector.vue`, `src/views/CardsView.vue`, `src/main.ts`, `rules-tests/`.
- **Dependencies**: none added.
- **Affected teams**: frontend (Cards UI, selector); future expense-entry (07b) and approval/statement stories consume the store and selector.
- **Rollback**: revert the commit; leftover `creditCards` documents are harmless and the placeholder view returns. No data migration to undo.
