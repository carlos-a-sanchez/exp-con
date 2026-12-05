# Design

## Context

- Drafts live in `users/{uid}/expenses/{id}` (`Expense` in `shared/types.ts`); Story 07 added `draft.ts` (`validateDraft`, `canApprove`), `ExpenseDraftService`, the `drafts` store and `DraftReviewView` with a no-op `onApprove` seam.
- `src/domain/monthlyBudget.ts` already has `ragFlag`, `recomputeCategory`, and `buildMonth`; `src/domain/money.ts` has `sumCents`/`formatCents`. Services follow interface + `firebase*Service.ts` + store with injected service (`setXService` in `src/main.ts`).
- Monthly budget docs: `monthlyBudgets/{YYYY-MM}` with `categories/{categoryId}` (doc id equals categoryId). Credit card statements `monthlyStatements/{YYYY-MM}` have no type or writer yet (Story 11 owns statements UI).
- Firestore rules are owner-only for all of `users/{userId}/**`; per-collection validation is Story 12.
- There are no Cloud Functions for approval; `project.md` context specifies `approveExpense` as a Firestore `runTransaction`.

## Goals / Non-Goals

**Goals:**
- Exact, all-or-nothing approval with per-item category deduction, month aggregates and card statement update.
- Pure, emulator-free calculation logic; transaction behavior verified against the Firestore emulator.
- Approved expenses cannot be edited or re-approved.

**Non-Goals:**
- Un-approve/edit-after-approval, installment plans (Story 10), statement analytics and coverage (Story 11), full rules hardening (Story 12), manual entry (Story 07b), dashboard UI (Story 09).
- Auto-creating a missing monthly budget during approval.

## Decisions

1. **Client-side `runTransaction`, no Cloud Function.** Owner-only rules already bound the blast radius, `onSnapshot` dashboards update from the same writes, and the project context defines approval as a Firestore transaction. *Alternative:* callable function; rejected as extra contract surface and latency for the 30-second capture-to-approval goal. Trade-off: invariants rely on client code plus rules (hardened in Story 12).
2. **Pure `src/domain/approval.ts`.** `computeApproval(expense, budget, categoryRows, statement|null)` returns the new documents or a typed error (`NOT_READY`, `ALREADY_APPROVED`, `BUDGET_MISSING`, `CATEGORY_MISSING`). It groups items by `categoryId` with `sumCents`, reuses `recomputeCategory`/`ragFlag`, and computes `totalSpent`/`statusFlag` from `totalSpent + total` against `totalAllocated`. Readiness check reuses `validateDraft` minus active-category lookup (a transaction cannot query active categories): it requires non-null `categoryId`, amount above 0, and the category budget row existing. Totals are recomputed from items, never trusted from `totalAmount`.
3. **Service seam `ExpenseApprovalService.approve(uid, expenseId)`** in `src/services/expenseApprovalService.ts`, implemented by `firebaseExpenseApprovalService.ts`. Inside `runTransaction`: reads first (expense, month doc, each distinct category doc, card doc and statement when CREDIT_CARD), runs `computeApproval`, then writes. Reads-before-writes satisfies the Firestore rule; any thrown error aborts with zero writes. Re-checking `status` inside the transaction makes concurrent double-approval safe (the loser retries, sees APPROVED, fails). Errors surface as `ApprovalError` with a `code` and a user-readable message.
4. **Missing documents.** Missing month doc or category row fails with a message (decision: no silent creation, since allocations belong to the user). Missing card fails. A missing *statement* is created with zeros because statements are derived, not user-authored (assumption; Story 11 will own other statement fields).
5. **Statement fields.** Increment `currentRevolvingCharges` and `totalStatementBalance` by `totalAmount`; leave `previousRevolvingBalance` and `totalInstallmentsDue` untouched. Add `MonthlyStatement` to `shared/types.ts`.
6. **Expense fields.** `status`, `approvedAt: serverTimestamp()`, `updatedAt`. `creditCardId` and `monthKey` are already on the draft; nothing else is rewritten.
7. **Immutability.** Transaction rejects non-DRAFT; `drafts` store already treats APPROVED as `notFound` and its `save` is only reachable for DRAFTs; rules add `allow update, delete: if resource.data.status != 'APPROVED'` for `users/{userId}/expenses/{id}` (owner check retained; create unchanged). The approval transaction updates a DRAFT, so it is allowed. This is the only rules change; Story 12 adds validation.
8. **Store/view wiring.** `drafts.approve(id)` flushes pending debounced save, sets `approving`, calls the service, maps `ApprovalError` to `approveError`. `DraftReviewView` binds Approve (`:loading`, disabled while approving or not ready), shows the error in a `v-alert`, and on success navigates to `/drafts` with a snackbar. Local working copy is cleared on success. If the `receipts` store's last extraction result belongs to the approved expense, it is reset so Scan Ticket no longer offers "Review draft" for an approved expense. Approval also aborts if flushing pending edits failed, so a stale stored draft is never approved.
9. **Card charges.** `ExpenseDraftService`-style read-only `CardChargesService.subscribe(uid, cardId, monthKey)` querying `where(status == APPROVED) and where(creditCardId == id) and where(monthKey == m)` (equality-only, no composite index). Route `/cards/:cardId/charges?month=YYYY-MM` (defaults to the current month), `v-data-table` on `md+`, `v-list` on `xs/sm`, category names resolved from the categories store, linked from `CardsView`. A small pure helper sums totals.

## Risks / Trade-offs

- [Rules rely on owner-only; a modified client could write wrong balances] → accepted until Story 12; documented.
- [Transaction limits (500 writes)] → at most 1 + distinct categories + 1 + 1 writes; fine.
- [Backdated draft whose month has no budget cannot be approved] → clear message directs user to create the month; draft preserved.
- [Statement created lazily with zeros may conflict with Story 11 shape] → uses the context-defined four fields only.
- [Rules denying APPROVED updates blocks future un-approve] → that feature would need an explicit design and rules change.

## Migration Plan

No data migration; document shapes are unchanged and the statement doc follows the existing data model. Deploy frontend and `firebase deploy --only firestore:rules`. Rollback: revert both; approved data remains valid.
