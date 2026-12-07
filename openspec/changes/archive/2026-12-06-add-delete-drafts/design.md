## Context

See proposal.md - Why. Current state:

- `ExpenseDraftService` (`src/services/expenseDraftService.ts`) has subscribe/create/save/getImageUrl; no delete. `useDraftsStore` debounces edits (400 ms `timer`), serializes writes through `inflight`, and `close()` flushes pending edits on unmount of `DraftReviewView`.
- `save` uses `updateDoc`, which fails on a missing document, so a late save cannot silently recreate a deleted doc, but it would surface a spurious `saveError`.
- `firestore.rules` already has `allow delete: if isOwner(userId) && resource.data.status != 'APPROVED'`; `rules-tests/drafts.rules.test.ts` already covers owner delete of a draft and denial for other users.
- `useReceiptsStore.result.expenseId` backs the Scan Ticket success card.
- The Expenses screen (07c) uses its own `useExpensesStore` fed by a separate listener, so it updates automatically when a doc is removed.

## Goals / Non-Goals

**Goals:** single and bulk draft deletion with confirmation; no balance documents touched; safe interaction with the debounced save and open-draft listener.

**Non-Goals:** deleting APPROVED expenses, Storage receipt cleanup, multi-select delete, undo, Cloud Function changes, Firestore schema/index changes.

## Decisions

1. **Client-side `deleteDoc`, no Cloud Function or transaction.** Deleting a DRAFT has no balance effect, so a single document delete is atomic enough and the existing owner/non-APPROVED rule is the enforcement point. Alternative (callable function) rejected as needless latency and surface area.
2. **Service**: add `delete(uid, id): Promise<void>` to `ExpenseDraftService` and the Firebase implementation (`deleteDoc(doc(db, userPath(uid, 'expenses', id)))`). Bulk delete uses `Promise.allSettled` over `delete` (not a `writeBatch`) so one denied/failed doc does not block the others and failures can be reported precisely. Alternative `writeBatch` rejected: all-or-nothing is wrong for "remove what you can".
3. **Pure selection**: `selectEmptyDrafts(drafts): DraftItem[]` in `src/domain/draft.ts` (items length 0 and `merchant.trim() === ''`). Plain unit tests, no Firebase.
4. **Store (`useDraftsStore`)**: `remove(id)` and `removeEmpty()`, with `deleting`/`deleteError` refs.
   - For the open draft (`id === openId`): clear the debounce `timer` without persisting, await `inflight` so no write races the delete, then unsubscribe `unsubOne` and null `openId`/`draft` before calling the service. Unsubscribing first prevents the listener's `null` snapshot from flashing "Draft not found"; nulling `openId` makes the unmount `close()` a no-op flush, so nothing is recreated or re-saved.
   - On failure after discarding local state for an open draft: re-`open(id)` to restore the live document and set `deleteError`. (Pending edits are lost by design; the failure is surfaced.)
   - On success, if `useReceiptsStore().result?.expenseId === id`, call `reset()` (same pattern as `approve`).
   - List rows rely on the existing `subscribeDrafts` snapshot to drop the row; no manual list mutation.
5. **UI**: one reusable `ConfirmDeleteDialog.vue` (`v-dialog`; props: title/text/confirm label; Cancel is the first/focused action) used by the review screen, Drafts list rows (`v-menu` action on xs/sm, icon button on md+) and DRAFT rows in `ExpensesView` (APPROVED rows render no action). `v-snackbar`/`v-alert` for errors. Review screen navigates with `router.push({ name: 'drafts', query: { deleted: '1' } })`, mirroring the existing `approved` query notice in `DraftsView`.
6. **Row click vs menu**: the row action uses `@click.stop` so opening the menu/dialog does not navigate.
7. **Rules**: unchanged. Add emulator tests that APPROVED delete is denied, foreign/unauthenticated delete is denied (already partly covered), and deleting a draft leaves `monthlyBudgets`/`monthlyStatements` byte-identical.

## Risks / Trade-offs

- [Deleted drafts are unrecoverable] → Confirmation dialog with Cancel default, merchant/total shown.
- [Unsaved edits lost on delete] → Intentional per spec; documented.
- [Bulk delete partially fails] → `allSettled`, show a single error, list reflects the true remaining state via the listener.
- [Orphaned receipt files in Storage] → Accepted; kept for reprocessing; cleanup out of scope.
- [Race: draft approved in another tab before delete] → Rules deny delete of APPROVED; surfaced as a delete failure.

## Migration Plan

No data or schema migration. Deploy with the frontend; rollback by reverting the client change (no rules deployment involved).
