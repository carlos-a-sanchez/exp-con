# Design

## Context

- Story 06 writes DRAFT expenses to `users/{uid}/expenses/{receiptId}` (shape in `shared/types.ts` `Expense`/`ExpenseItem`). Money is integer cents; `src/domain/money.ts` provides `parseCents`, `formatCents`, `sumCents`.
- The codebase pattern is: pure logic in `src/domain/*`, a service interface in `src/services/*Service.ts` with a `firebase*Service.ts` implementation, a Pinia store per feature with an injected service (`setXService`), and thin views. `CategorySelector` and `CreditCardSelector` already exist and read from cached stores.
- Firestore rules currently grant owner-only read/write on `users/{userId}/**`; there is no per-collection validation yet (Story 12).
- The receipt image lives in Cloud Storage at `receiptImageUrl` (a storage path), so a download URL must be resolved to display it.
- Approval (`approveExpense`) is Story 08; manual draft creation is Story 07b, which must reuse this editor.

## Goals / Non-Goals

**Goals:**
- Pure, fully unit-tested draft editing and validation logic with exact cent math.
- A reusable editor that works for AI drafts and for future manual drafts (image pane optional).
- Real-time draft list and draft detail via `onSnapshot`.

**Non-Goals:**
- Approval transaction, balance updates, installment logic (Story 08+).
- Manual expense creation entry point (Story 07b).
- Firestore rules hardening for APPROVED expenses (Story 12).
- "Try Again" re-extraction from the review screen; image rotation/cropping.

## Decisions

1. **Pure `src/domain/draft.ts`.** Functions: `setItemAmount`, `setItemCategory`, `setItemDescription`, `addItem`, `removeItem`, `setDate` (recomputes `monthKey`), `setPaymentMethod` (clears `creditCardId` unless CREDIT_CARD), `recomputeTotal`, `validateDraft` returning a list of unmet conditions, and `canApprove`. All return new objects (immutable) and use `parseCents`/`sumCents`. *Alternative:* logic inside the component or store; rejected because the project requires pure domain logic tested without Firebase or Vue.
2. **Client-side persistence, no Cloud Function.** Edits are plain `updateDoc` on the draft with `updatedAt: serverTimestamp()`. A draft has no cross-document effects, so a transaction is unnecessary; owner-only rules already protect it. `totalAmount` is recomputed client-side from items inside the domain function before every write so the stored total never drifts. *Alternative:* a callable `updateDraft`; rejected as extra contract surface for no invariant gain.
3. **Service seam `ExpenseDraftService`** with `subscribeDrafts(uid, cb)`, `subscribeDraft(uid, id, cb)`, `save(uid, id, patch)`, and `getImageUrl(path)`; Firebase implementation in `firebaseExpenseDraftService.ts` (Firestore `where(status == DRAFT)` only; newest-first sorting happens in the store, so no composite index is needed). Tests use a fake service in the store; emulator tests cover rules only.
4. **Store `drafts`** holds the list, the currently open draft (local working copy) and save state. Edits apply to the local copy immediately (instant total) and are saved with a short debounce (about 400 ms) and flushed on route leave; validation errors block the write of the invalid field only. Snapshot updates do not overwrite the working copy while a save is pending (last-write-wins, single-user).
5. **Layout via Vuetify display.** `useDisplay().mdAndUp` selects `v-row`/`v-col` split pane vs. stacked column; mobile image opens in `v-dialog` (fullscreen) containing the image with a CSS scale/zoom control (buttons for zoom in/out/reset, pinch via native browser zoom is not relied on). No new dependency. *Alternative:* a zoom library; rejected per project convention.
6. **Image URL resolution** with `getDownloadURL` on demand in the view; failures show a placeholder and do not block editing. PDF receipts render via a link ("Open receipt") instead of `<img>` when the stored mime is not an image (determined by the extension-less path, so the editor falls back to a link if the `<img>` errors).
7. **Approve button is a seam.** `DraftReviewView` renders Approve bound to `canApprove(draft)` and emits/calls an `onApprove` handler that is a no-op placeholder until Story 08 wires `approveExpense`. The button is therefore effectively readiness-only now, and Story 08 owns its click behavior.
8. **Routing/nav.** Add `/drafts` and `/drafts/:expenseId` under `AppShell`. Primary navigation keeps its four destinations (existing tests and convention: secondary screens such as Categories and Templates are reached from a primary view); Drafts is reached from a button on Scan Ticket and from the success card.
9. **Shared types.** `categoryId` on `ExpenseItem` is already `string | null`; no type change. Reuse `Expense` from `shared/types.ts`.

## Risks / Trade-offs

- [Debounced writes lose edits on tab close] → flush on `beforeunload`/route leave; worst case a few hundred ms of edits.
- [Snapshot echo overwrites in-progress typing] → keep a local working copy and ignore snapshots while a save is pending.
- [Amount typing UX with partial input like `12.`] → keep the raw text locally and commit only parsable values; `parseCents` already accepts partial forms.
- [Composite index missing in deployed project] → add `firestore.indexes.json` entry and note it in README; fall back to client-side sort if the query errors in the emulator.
- [Approve button does nothing until Story 08] → clearly labeled placeholder in tasks; acceptable as the stories are delivered sequentially.
- [Stale category deleted/archived after AI mapping] → an item whose `categoryId` is not active is treated as uncategorized in validation and the selector shows empty.

## Migration Plan

No data migration. Deploy frontend and, if needed, `firebase deploy --only firestore:indexes`. Rollback: revert the frontend commit and remove the index entry; existing drafts keep their Story 06 shape.
