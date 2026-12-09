# installment-payments Specification

## Purpose

TBD - created by archiving change installment-payment. Update Purpose after archive.

## Requirements

### Requirement: Pay installment action
The system SHALL show a "Pay installment" button on the Expenses screen that opens a dialog (full-screen on xs and sm) with fields for installment plan, amount, date and payment method. The plan field SHALL list the user's active installment plans across all cards, labelled with description and card name.

#### Scenario: Button is visible
- **GIVEN** an authenticated user on the Expenses screen
- **WHEN** it renders
- **THEN** a "Pay installment" button is visible

#### Scenario: Amount defaults to the installment due
- **GIVEN** an active plan with `monthlyAmount` 50000 and `remainingMonths` above 1
- **WHEN** the user selects it in the dialog
- **THEN** the amount field shows 500.00

#### Scenario: Final installment default
- **GIVEN** a plan of 100000 cents over 3 months with `remainingMonths` 1 and `monthlyAmount` 33333
- **WHEN** the user selects it
- **THEN** the amount field shows 333.34

#### Scenario: No active plans
- **GIVEN** the user has no active plans
- **WHEN** they open the dialog
- **THEN** a message says there are no active plans and the payment cannot be submitted

### Requirement: Installment category is required
The system SHALL allow a payment only when the selected plan's linked category is active and flagged `isInstallment`. When the user has no category flagged `isInstallment`, or the plan's linked category is not flagged, the dialog SHALL block submission and show a message pointing to the Categories screen.

#### Scenario: No installment category
- **GIVEN** no category has `isInstallment` true
- **WHEN** the user opens the dialog
- **THEN** submission is disabled and guidance links to the Categories screen

#### Scenario: Plan linked to an unflagged category
- **GIVEN** a plan whose linked category has `isInstallment` false
- **WHEN** the user selects that plan
- **THEN** submission is disabled and the message names the category and points to the Categories screen

#### Scenario: Eligible plan
- **GIVEN** a plan linked to an active category with `isInstallment` true
- **WHEN** the user selects it
- **THEN** no blocking message is shown

### Requirement: Payment method is cash or debit only
The system SHALL offer only Cash and Debit Card as payment methods for an installment payment and SHALL reject `CREDIT_CARD` in the payment operation and in the security rules.

#### Scenario: Options offered
- **WHEN** the payment dialog renders
- **THEN** only Cash and Debit Card are selectable

#### Scenario: Credit card payload is rejected
- **GIVEN** a payment payload with `paymentMethod` CREDIT_CARD
- **WHEN** the payment operation runs
- **THEN** it fails and no expense or budget document changes

#### Scenario: Rules reject credit card
- **GIVEN** an authenticated owner
- **WHEN** they write an APPROVED expense with `source` INSTALLMENT and `paymentMethod` CREDIT_CARD
- **THEN** the write is denied

### Requirement: Payment input is validated
The system SHALL reject a payment, and write nothing, when the amount is not a positive value convertible to integer cents without floating-point arithmetic, when no plan is selected, when the date is not a valid date, or when no payment method is chosen. Each failing field SHALL show a visible validation message.

#### Scenario: Decimal amount
- **WHEN** the user enters 12.34
- **THEN** the payment amount is exactly 1234 cents

#### Scenario: Invalid amounts
- **WHEN** the amount is empty, 0, negative, non-numeric or has more than two decimals
- **THEN** a validation error is shown on the amount field and nothing is saved

#### Scenario: Missing fields
- **WHEN** the user submits without a plan, date or payment method
- **THEN** each missing field shows a validation error and nothing is saved

### Requirement: Payment creates an approved installment expense atomically
Confirming a valid payment SHALL, in one all-or-nothing Firestore transaction, create an APPROVED expense with `source` INSTALLMENT, `installmentPlanId`, the chosen `paymentMethod`, `creditCardId` null, `monthKey` derived from the payment date, `totalAmount` equal to the amount, and a single item whose `categoryId` is the plan's linked category and whose `amount` equals the total. In the same transaction it SHALL increase that category's `spentAmount` for the month by exactly the amount, recompute `remainingAmount` and `flag`, and update the month's `totalSpent` and `statusFlag`, using the same deduction logic as expense approval. The payment SHALL NOT modify the plan's schedule or the card's statement.

#### Scenario: Cash payment of a 500.00 installment
- **GIVEN** an active plan of 50000 cents per month linked to an installment category with a budget row in the payment month
- **WHEN** the user pays it with CASH
- **THEN** an APPROVED expense of 50000 cents exists with source INSTALLMENT and the plan id
- **AND** the category's `spentAmount` for that month increases by exactly 50000
- **AND** the month's `totalSpent` increases by 50000

#### Scenario: Debit payment leaves card statements alone
- **WHEN** a payment is made with DEBIT_CARD
- **THEN** no `monthlyStatements` document is created or changed

#### Scenario: Reservation is released as it is consumed
- **GIVEN** the category row has `installmentsAmount` 50000
- **WHEN** a payment of 50000 is made in that month
- **THEN** `installmentsAmount` becomes 0, so the category's remaining amount is not reduced twice for the same obligation
- **AND** a payment larger than the reservation reduces `installmentsAmount` to 0 and never below

#### Scenario: Budget or category row missing
- **GIVEN** no budget exists for the payment month, or it has no row for the linked category
- **WHEN** the user confirms
- **THEN** the transaction fails with a visible message, and no expense or budget document is created or changed

#### Scenario: Transaction failure is atomic
- **GIVEN** any write in the transaction fails
- **WHEN** the failure is reported
- **THEN** neither the expense nor any budget document has changed and the user sees an error

#### Scenario: Plan archived or completed during the dialog
- **GIVEN** the selected plan is no longer active when the user confirms
- **WHEN** the transaction runs
- **THEN** it fails with a visible message and nothing changes

### Requirement: Installment payments are immutable and drafts are unaffected
Installment payments SHALL be created directly as APPROVED, SHALL be read-only once created, and SHALL NOT be created as DRAFT. Existing DRAFT expenses SHALL remain unaffected by payments.

#### Scenario: Read-only after creation
- **GIVEN** an installment payment exists
- **WHEN** the user opens it
- **THEN** it shows the read-only detail with no edit, approve or delete action

#### Scenario: Update or delete is denied
- **WHEN** an owner attempts to update or delete an APPROVED installment expense
- **THEN** the rules deny the operation

### Requirement: Installment payment data is owner-only
The system SHALL allow only the authenticated owner to create and read installment expenses.

#### Scenario: Another user is denied
- **GIVEN** user A has an installment payment
- **WHEN** user B reads or writes `users/A/expenses/*`
- **THEN** access is denied

#### Scenario: Unauthenticated access is denied
- **GIVEN** an unauthenticated client
- **WHEN** it writes an installment expense
- **THEN** the write is denied
