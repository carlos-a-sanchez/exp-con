# Proposal

## Why

Story 07 lets users review and correct DRAFT expenses, but the Approve button is a no-op placeholder, so nothing ever reaches the ledger. Approval is the moment a draft starts affecting category budgets, monthly totals and credit card balances (PRD FR-1.7, FR-2.3, FR-3.3), and it must be all-or-nothing so balances never drift.

## What Changes

- Add `approveExpense`, a single Firestore `runTransaction` that: sets `status: "APPROVED"` and `approvedAt`; adds each item's cents to its category's `spentAmount` (recomputing `remainingAmount` and `flag`) in `monthlyBudgets/{monthKey}/categories/{categoryId}`; updates `monthlyBudgets/{monthKey}.totalSpent` and `statusFlag`; and, for `CREDIT_CARD`, increments `creditCards/{cardId}/monthlyStatements/{monthKey}` `currentRevolvingCharges` and `totalStatementBalance`.
- Pure domain logic (`computeApproval`) for grouping items by category, cent sums and RAG flags, tested without Firebase.
- Typed, user-readable failures: missing monthly budget, missing category budget row, missing card, already approved, draft not ready. A failure writes nothing.
- Wire the Approve button in `DraftReviewView` (flush pending edits, show progress, errors, navigate on success).
- Lock APPROVED expenses: re-approval is rejected in the transaction, the editor refuses writes, and Firestore rules deny updates/deletes of APPROVED expenses.
- Card charge drill-down: list a card's APPROVED itemized charges for a month (`creditCardId` + `monthKey`).
- Phase 2 (AI Receipt Capture & Drafts), Story 08.

## Capabilities

### New Capabilities
- `expense-approval`: atomic approval of a draft into the ledger, resulting budget/card balance effects, approved-expense immutability, and the per-card itemized charge list.

### Modified Capabilities
- `expense-draft-review`: the Approve action now performs approval (previously a readiness-only placeholder) and drafts that become APPROVED leave the draft list.

## Impact

- **Firestore data model**: no new collections. Writes `expenses/{id}` (`status`, `approvedAt`), `monthlyBudgets/{monthKey}` and `/categories/*`, and `creditCards/{cardId}/monthlyStatements/{monthKey}` (created with zeros if absent). Add `MonthlyStatement` to `shared/types.ts`. No migration; existing documents keep their shape. Expense queries by `creditCardId` + `monthKey` + `status` are equality-only, so no composite index.
- **Security rules**: add a minimal rule denying update/delete of expenses whose stored status is APPROVED (owner-only otherwise unchanged); fuller validation stays in Story 12. Emulator rules test added.
- **Cloud Functions**: none; no callable contract changes.
- **Code**: `src/domain/approval.ts`, `src/services/*` (new approval service + Firebase impl), `drafts` store, `DraftReviewView`, card charges view and route, `firestore.rules`.
- **Teams affected**: frontend, Firebase/backend (rules), QA.
- **Rollback**: revert the frontend commit and the rules change. Already approved expenses and updated balances remain valid data (same shapes); to undo a bad approval, restore the expense to DRAFT and the affected `spentAmount`/statement values manually from the expense items.
