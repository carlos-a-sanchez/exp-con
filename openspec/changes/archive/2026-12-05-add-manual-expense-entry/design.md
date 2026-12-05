# Design

## Context

See proposal.md. Observed state: `Expense` already has `source: 'AI' | 'MANUAL'` and nullable `receiptImageUrl` (`shared/types.ts`); `DraftsView` labels Manual drafts; `DraftReviewView` already renders the image column only when `receiptImageUrl` is set; "Try Again" exists only in `ScanTicketView`, not in the draft review. `ExpenseDraftService` has no create method. `firestore.rules` lets the owner create any expense and update any non-APPROVED one with no field validation. `AppShell` shows four destinations (`navigation.ts`), which the `app-shell` spec fixes as exactly Dashboard, Scan Ticket, Cards and Budgets.

## Goals / Non-Goals

**Goals:**
- Create manual drafts with minimal new code, reusing editor, store and `approveExpense`.
- Enforce valid APPROVED documents in security rules.

**Non-Goals:**
- No new nav destination, no changes to `approveExpense`, no Cloud Function, no new collection or index.
- No receipt attachment to manual drafts.

## Decisions

1. **Client-side creation via `addDoc`, not a Cloud Function.** The document is an owner-only DRAFT with no balance effect, so the client may create it directly (like draft edits). Alternative: callable function; rejected as extra latency and contract surface for no invariant benefit.
2. **Pure factory `emptyManualDraft(today)` in `src/domain/draft.ts`.** Returns the payload (without timestamps; the service adds `createdAt`/`updatedAt` server timestamps). Takes the date as a parameter so unit tests need no clock. `monthKey` derived with existing `setDate`/`validDate` helpers.
3. **Entry point lives in `AppShell`, not `navigation.ts`.** Mobile: a small secondary FAB/menu above the bottom nav next to the Scan FAB; md+: a button in the app bar. This keeps the `app-shell` "exactly four destinations" requirement true because it is an action, not a destination. The action calls a store method `createManual()` on `useDraftsStore`, guarded by an `creating` flag against double taps, then `router.push` to `/drafts/:id`. Alternative: button only in `DraftsView`; rejected because the story requires it next to Scan Ticket.
4. **Rules.** Add a helper `validApproved(data)` requiring `data.paymentMethod in ['CASH','DEBIT_CARD','CREDIT_CARD']` and `data.items.size() > 0`, applied as `data.status != 'APPROVED' || validApproved(data)` to `create` and `update`. `approveExpense` writes through the same update, so valid approvals pass. Existing immutability of APPROVED docs (update/delete denied) is unchanged. Owner-only access unchanged.
5. **Client vs transaction.** Creation, editing and readiness checks are client-side (existing `validateDraft`); approval stays in the existing `runTransaction`.

## Risks / Trade-offs

- [Rules change rejects a legitimate approval, e.g. legacy draft with null `paymentMethod`] → Client and transaction already require a payment method and items, so only invalid writes are blocked; covered by emulator tests for AI and MANUAL.
- [Docs missing `source` render as Manual] → Existing AI drafts are written with `source: "AI"`; verify in emulator data, no migration planned.
- [Rapid double tap creates two empty drafts] → `creating` flag in the store; test asserts a single create call.
- [Empty abandoned drafts accumulate] → Visible and deletable in the Drafts list; auto-cleanup is out of scope.

## Migration Plan

No data migration. Deploy order: frontend and rules can ship together; rules are additive validation. Rollback: revert `firestore.rules` and the UI action independently.
