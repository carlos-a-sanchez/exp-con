# manual-expense-entry Specification

## Purpose
Let users capture an expense without a receipt by creating an empty manual DRAFT that follows the same review and approval flow as AI-extracted drafts.

## Requirements

### Requirement: Manual expense creation action
The system SHALL offer a "Manual expense" action next to Scan Ticket: a menu or secondary floating action on `xs`/`sm` and a button on `md` and wider. Activating it SHALL create one DRAFT expense owned by the user with `source: "MANUAL"`, `receiptImageUrl: null`, `date` equal to today (`YYYY-MM-DD`), the matching `monthKey`, `merchant: ""`, `items: []`, `totalAmount: 0`, `paymentMethod: null`, `creditCardId: null`, `approvedAt: null`, and SHALL open its review screen.

#### Scenario: Create from mobile
- **GIVEN** an authenticated user on an `xs` viewport
- **WHEN** they choose Manual expense
- **THEN** a DRAFT with `source: "MANUAL"`, `receiptImageUrl: null`, today's date, zero items and `totalAmount` 0 exists and its review screen is open

#### Scenario: Create from desktop
- **GIVEN** an authenticated user on a `md+` viewport
- **WHEN** they press the Manual expense button
- **THEN** the same DRAFT is created and its review screen is open

#### Scenario: Creation failure
- **GIVEN** the write to the data layer fails
- **WHEN** the user chooses Manual expense
- **THEN** an error message is shown, no review screen opens, and repeated taps do not create duplicate drafts while a creation is in flight

#### Scenario: Unauthenticated creation denied
- **GIVEN** an unauthenticated client or user B
- **WHEN** they try to create an expense under `users/{A}/expenses`
- **THEN** the operation is denied

### Requirement: Manual draft review
A manual draft SHALL open in the standard draft review screen, using the full width for the editor, with no receipt image pane, thumbnail or dialog, and with no "Try Again" action. It SHALL appear in the Drafts list labelled "Manual".

#### Scenario: No image and no retry
- **GIVEN** a manual draft
- **WHEN** its review screen is open on any viewport
- **THEN** no image pane or thumbnail is rendered and no "Try Again" action is available

#### Scenario: Listed as manual
- **GIVEN** one AI draft and one manual draft
- **WHEN** the user opens the Drafts screen
- **THEN** both are listed and the manual one is labelled "Manual"

#### Scenario: Another user cannot access it
- **GIVEN** user A has a manual draft
- **WHEN** user B reads or writes `users/{A}/expenses/{expenseId}`
- **THEN** the operation is denied

### Requirement: Manual draft readiness and totals
A new manual draft SHALL have Approve disabled until it satisfies the existing approval readiness rules (at least one item with description, amount greater than 0 cents and category; valid merchant and date; payment method; card when Credit Card). Entering an item amount SHALL update `totalAmount` immediately in exact integer cents.

#### Scenario: New draft cannot be approved
- **GIVEN** a freshly created manual draft with zero items
- **WHEN** the review screen is shown
- **THEN** Approve is disabled

#### Scenario: Credit card without card
- **GIVEN** a manual draft with a complete item and `paymentMethod: "CREDIT_CARD"` and no card chosen
- **WHEN** the screen is shown
- **THEN** Approve is disabled

#### Scenario: Exact totals
- **GIVEN** a manual draft with two items
- **WHEN** the user enters `0.10` and `0.20`
- **THEN** `totalAmount` is exactly 30 cents with no floating-point drift

### Requirement: Manual drafts do not affect balances until approved
Creating, editing or deleting a manual DRAFT SHALL NOT change any monthly budget, category `spentAmount`, `remainingAmount`, flag or credit card statement. Approving a ready manual draft SHALL run the `expense-approval` transaction unchanged, deducting each item from its own category in integer cents.

#### Scenario: Unapproved draft changes nothing
- **GIVEN** a monthly budget and card statement exist for the draft's month
- **WHEN** a manual draft is created and edited but not approved
- **THEN** all budget and statement documents are unchanged

#### Scenario: Approval deducts per item
- **GIVEN** a manual draft with items of 1250 cents in category A and 749 cents in category B, paid by Cash
- **WHEN** the user approves it
- **THEN** A's `spentAmount` increases by 1250 and B's by 749, the expense is APPROVED, and no other category changes
