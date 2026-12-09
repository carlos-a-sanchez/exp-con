# expense-approval Specification

## Purpose
Approve a reviewed DRAFT expense into the ledger atomically, applying per-item category deductions, monthly totals and credit card statement effects in integer cents, keeping approved expenses immutable, and listing a card's itemized charges.

## Requirements

### Requirement: Atomic expense approval
The system SHALL approve a DRAFT expense in one all-or-nothing operation that sets its `status` to `"APPROVED"` with an `approvedAt` timestamp and applies every balance effect described in the following requirements. If any step fails, no document SHALL change. All amounts are integer cents.

#### Scenario: Successful approval
- **GIVEN** a complete DRAFT with `monthKey: "2026-12"`
- **WHEN** the user approves it
- **THEN** the expense is APPROVED with `approvedAt` set and the balance effects below are applied together

#### Scenario: Failure leaves no partial writes
- **GIVEN** a DRAFT whose second category has no budget row for its month
- **WHEN** the user approves it
- **THEN** the approval fails, the expense remains DRAFT with `approvedAt: null`, and no budget or card document changes

#### Scenario: Draft not ready
- **GIVEN** a DRAFT with no items, an item without a category, an item amount of 0 or less, no payment method, or CREDIT_CARD without a card
- **WHEN** approval is attempted
- **THEN** it is rejected and nothing is written

### Requirement: Per-item category budget deduction
Approval SHALL add each item's `amount` to its own category's `spentAmount` in `monthlyBudgets/{monthKey}/categories/{categoryId}`, summing items that share a category, and recompute that row's `remainingAmount` (allocated minus spent) and RAG `flag` (Green below 75% spent, Yellow 75% to 99%, Red at or above 100%). The whole receipt SHALL NOT be charged to a single category. Categories not on the receipt SHALL NOT change.

#### Scenario: Items in two categories
- **GIVEN** a draft with items 1250 and 749 cents in category A and 3000 cents in category B, A allocated 10000 with 0 spent, B allocated 4000 with 500 spent
- **WHEN** it is approved
- **THEN** A has `spentAmount` 1999, `remainingAmount` 8001, flag GREEN, and B has `spentAmount` 3500, `remainingAmount` 500, flag YELLOW

#### Scenario: Overspend becomes red
- **GIVEN** a category allocated 5000 with 4000 spent
- **WHEN** a draft item of 1000 cents in that category is approved
- **THEN** its `spentAmount` is 5000, `remainingAmount` 0 and flag RED

### Requirement: Monthly budget aggregates
Approval SHALL increase `monthlyBudgets/{monthKey}.totalSpent` by the receipt `totalAmount` and recompute `statusFlag` from `totalSpent` and `totalAllocated` using the same RAG thresholds.

#### Scenario: Month totals update
- **GIVEN** a month with `totalAllocated` 20000 and `totalSpent` 14000
- **WHEN** a draft totaling 1500 cents is approved
- **THEN** `totalSpent` is 15500 and `statusFlag` is YELLOW

### Requirement: Credit card statement effect
When `paymentMethod` is `CREDIT_CARD`, approval SHALL increase `currentRevolvingCharges` and `totalStatementBalance` of `creditCards/{creditCardId}/monthlyStatements/{monthKey}` by the receipt `totalAmount`, creating that statement with zero values first if it does not exist. When `paymentMethod` is `CASH` or `DEBIT_CARD`, no card statement SHALL change. The approved expense SHALL retain `creditCardId` and `monthKey`.

#### Scenario: Credit card charge
- **GIVEN** a CREDIT_CARD draft of 4500 cents and a statement with `currentRevolvingCharges` 10000 and `totalStatementBalance` 12000
- **WHEN** it is approved
- **THEN** `currentRevolvingCharges` is 14500 and `totalStatementBalance` is 16500

#### Scenario: First charge of the month
- **GIVEN** the card has no statement for the draft's month
- **WHEN** a 4500 cent CREDIT_CARD draft is approved
- **THEN** a statement is created with `currentRevolvingCharges` 4500 and `totalStatementBalance` 4500

#### Scenario: Cash or debit
- **GIVEN** a CASH or DEBIT_CARD draft
- **WHEN** it is approved
- **THEN** no document under `creditCards` is created or changed

### Requirement: Missing budget or card handling
If the monthly budget document, an item's category budget row, or the referenced credit card does not exist, approval SHALL fail with a message naming what is missing (for example "No budget exists for 2026-12; create it first") and SHALL NOT write anything. The draft SHALL remain editable and approvable once the cause is fixed.

#### Scenario: No budget for the month
- **GIVEN** no `monthlyBudgets/2026-11` document
- **WHEN** a draft dated in November 2026 is approved
- **THEN** the user sees that no budget exists for 2026-11 and the draft stays DRAFT

#### Scenario: Category not in the month's budget
- **GIVEN** the month's budget has no row for an item's category
- **WHEN** the draft is approved
- **THEN** the user sees which category is missing and nothing changes

#### Scenario: Card no longer exists
- **GIVEN** a CREDIT_CARD draft whose card document is missing
- **WHEN** it is approved
- **THEN** approval fails with a card-not-found message and nothing changes

### Requirement: Approved expenses are immutable
An APPROVED expense SHALL NOT be edited or approved again. Re-approval SHALL be rejected without changing any balance (no double counting), the review screen SHALL treat an APPROVED expense as not found, and the data layer SHALL deny updates and deletes of an APPROVED expense.

#### Scenario: Re-approval rejected
- **GIVEN** an expense that is already APPROVED
- **WHEN** approval is attempted again, including a concurrent second attempt
- **THEN** it is rejected and balances change only once

#### Scenario: Edit rejected
- **GIVEN** an APPROVED expense
- **WHEN** a client attempts to update or delete it
- **THEN** the operation is denied

#### Scenario: Unauthorized approval
- **GIVEN** user A has a DRAFT expense and user B (or an unauthenticated client) is connected
- **WHEN** B attempts to approve it or write the related budget or statement documents under `users/{A}`
- **THEN** the operation is denied

### Requirement: Approve action in the review screen
The Approve button SHALL stay disabled until the draft is ready, flush any pending edits before approving, show a busy state while approving, prevent double submission, show the failure message on error while keeping the draft open, and on success leave the review screen with a confirmation and without the expense appearing in the draft list.

#### Scenario: Approve success
- **GIVEN** a ready draft open in the review screen
- **WHEN** the user taps Approve
- **THEN** a confirmation is shown and the user is taken to the Drafts list, which no longer contains it

#### Scenario: Scan Ticket result cleared
- **GIVEN** the Scan Ticket screen is showing the "Receipt scanned" card for a draft
- **WHEN** that draft is approved
- **THEN** the card is no longer shown and Scan Ticket returns to its initial state

#### Scenario: Approve failure
- **GIVEN** approval fails because the month's budget is missing
- **WHEN** the user taps Approve
- **THEN** the error message is shown, the draft stays open and the button is enabled again

### Requirement: Card itemized charge list
The system SHALL list a credit card's APPROVED expenses for a month (`creditCardId` and `monthKey`), each with date, merchant, items (description, category name, amount) and receipt total, plus the month's total, using a data table on `md` and wider and a list on `xs`/`sm`. DRAFT expenses and expenses of other cards or months SHALL NOT appear.

#### Scenario: Card drill-down
- **GIVEN** card X has two APPROVED expenses in 2026-12, one APPROVED expense in 2026-11, one DRAFT in 2026-12, and card Y has one APPROVED expense in 2026-12
- **WHEN** the user opens card X's charges for 2026-12
- **THEN** exactly the two expenses are listed with their items and the sum of their totals

#### Scenario: No charges
- **GIVEN** a card with no APPROVED expenses in the month
- **WHEN** its charges are opened
- **THEN** an empty-state message is shown

### Requirement: Approved expense data validity
The data layer SHALL reject any write that leaves an expense with `status: "APPROVED"` unless it has `paymentMethod` equal to `"CASH"`, `"DEBIT_CARD"` or `"CREDIT_CARD"` and a non-empty `items` list, regardless of `source`.

#### Scenario: Approved with zero items rejected
- **GIVEN** an owner writing an expense with `status: "APPROVED"` and `items: []`
- **WHEN** the write is committed
- **THEN** it is denied

#### Scenario: Approved without payment method rejected
- **GIVEN** a DRAFT with `paymentMethod: null`
- **WHEN** the owner updates it to `status: "APPROVED"`
- **THEN** it is denied

#### Scenario: Valid approval allowed
- **GIVEN** a DRAFT (AI or MANUAL) with items and a valid payment method
- **WHEN** the approval transaction sets `status: "APPROVED"`
- **THEN** the write is allowed

#### Scenario: Unauthorized approved write
- **GIVEN** user B or an unauthenticated client
- **WHEN** they create or update an expense under `users/{A}/expenses` with `status: "APPROVED"`
- **THEN** the operation is denied

### Requirement: Regular expenses cannot use installment categories
The system SHALL reject approval of any regular (non-INSTALLMENT) expense that has an item whose category has `isInstallment` true, and the rejection SHALL change no budget, statement or expense document.

#### Scenario: Approval blocked
- **GIVEN** a DRAFT whose item points to a category flagged `isInstallment`
- **WHEN** the user approves it
- **THEN** the transaction fails with a message naming the category, the expense stays DRAFT and no budget changes

#### Scenario: Unflagged categories approve normally
- **GIVEN** a DRAFT whose items use only unflagged categories
- **WHEN** it is approved
- **THEN** approval behaves as before

#### Scenario: Readiness feedback
- **GIVEN** a draft item pointing to a flagged category
- **WHEN** the review screen renders
- **THEN** approval is disabled with a message asking to choose another category
