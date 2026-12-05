# expense-draft-review Specification

## Purpose
Let users list, review and correct DRAFT expenses (AI-extracted or manual) before approval, with exact integer-cent totals and without ever affecting budgets or card balances.

## Requirements

### Requirement: Draft list
The system SHALL show an authenticated user a real-time list of their expenses with `status: "DRAFT"`, newest first, each row showing merchant, date, `totalAmount` formatted from integer cents, and a label identifying `source` ("AI" or "Manual"). Selecting a row SHALL open that draft's review screen. APPROVED expenses SHALL NOT appear.

#### Scenario: Drafts are listed
- **GIVEN** the user has two DRAFT expenses and one APPROVED expense
- **WHEN** they open the Drafts screen
- **THEN** exactly the two drafts are listed with merchant, date, total and source label

#### Scenario: Empty state
- **GIVEN** the user has no DRAFT expenses
- **WHEN** they open the Drafts screen
- **THEN** an empty-state message is shown

#### Scenario: Navigate from scan
- **GIVEN** an extraction just succeeded on Scan Ticket
- **WHEN** the success card is shown
- **THEN** it offers an action that opens the new draft's review screen

#### Scenario: Unauthorized access to drafts
- **GIVEN** user A has a DRAFT expense and user B (or an unauthenticated client) is connected
- **WHEN** B reads or writes `users/{A}/expenses/{expenseId}`
- **THEN** the operation is denied

### Requirement: Responsive review layout
The review screen SHALL render a split pane on `md` and wider (receipt image beside the editor) and a stacked layout on `xs`/`sm` where the receipt image is available through a zoomable dialog opened from a thumbnail above the item cards. When `receiptImageUrl` is `null` no image pane, thumbnail or dialog SHALL be rendered.

#### Scenario: Desktop split pane
- **GIVEN** a draft with a receipt image on a `md+` viewport
- **WHEN** the review screen opens
- **THEN** the image and the editor are shown side by side

#### Scenario: Mobile zoomable image
- **GIVEN** a draft with a receipt image on an `xs` viewport
- **WHEN** the review screen opens and the user taps the receipt thumbnail
- **THEN** a dialog opens showing the image with zoom controls, above the stacked item cards

#### Scenario: Draft without image
- **GIVEN** a draft with `receiptImageUrl: null`
- **WHEN** the review screen opens on any viewport
- **THEN** no image pane or thumbnail is shown and the editor uses the full width

#### Scenario: Unknown or foreign draft
- **GIVEN** an `expenseId` that does not exist for the user, or that is already APPROVED
- **WHEN** the review route opens
- **THEN** a "draft not found" message with a link back to the list is shown and nothing is editable

### Requirement: Draft field and item editing
The review screen SHALL let the user edit `merchant` (non-empty), `date` (valid `YYYY-MM-DD`; `monthKey` SHALL be recomputed from it), and for each item its `description`, `amount` and `categoryId`, and SHALL let the user add a new empty item and delete an existing item. Amount input SHALL be parsed to integer cents without floating-point arithmetic; invalid or negative input SHALL be rejected with a field error and SHALL NOT be persisted. Category choices SHALL be the user's active categories. Edits SHALL be persisted to the draft document only and `status` SHALL remain `"DRAFT"`.

#### Scenario: Edit amount updates total exactly
- **GIVEN** a draft with items of 1250 and 749 cents (total 1999)
- **WHEN** the user changes the first item amount to `10.10`
- **THEN** the displayed and persisted `totalAmount` becomes 1759 immediately
- **AND** repeated edits such as 0.10 + 0.20 produce exactly 30 cents

#### Scenario: Change item category
- **GIVEN** a draft item with `categoryId: null`
- **WHEN** the user selects the category "Groceries"
- **THEN** the item's `categoryId` is persisted on the draft document
- **AND** no `monthlyBudgets` document changes

#### Scenario: Add and delete items
- **GIVEN** a draft with two items
- **WHEN** the user adds an item with amount `5.00` and deletes the first item
- **THEN** the draft has two items, `totalAmount` equals their exact sum, and each item has a unique `itemId`

#### Scenario: Invalid amount
- **GIVEN** an item amount field
- **WHEN** the user types `abc`, `-3` or `1.234`
- **THEN** a field error is shown and the stored amount is unchanged

#### Scenario: Edit date changes month
- **GIVEN** a draft dated `2026-11-30`
- **WHEN** the user sets the date to `2026-12-01`
- **THEN** the persisted `date` is `2026-12-01` and `monthKey` is `2026-12`

#### Scenario: Drafts do not affect balances
- **GIVEN** a monthly budget and a credit card statement exist for the draft's month
- **WHEN** any draft edit is saved
- **THEN** `spentAmount`, `totalSpent`, `remainingAmount`, flags and `currentRevolvingCharges` are unchanged

### Requirement: Payment method selection
The review screen SHALL offer Cash, Debit Card and Credit Card. Choosing Credit Card SHALL require selecting one of the user's active cards from the card catalog and SHALL store its id in `creditCardId`. Choosing any other method SHALL set `creditCardId` to `null`.

#### Scenario: Credit card requires a card
- **GIVEN** a draft with `paymentMethod: "CREDIT_CARD"` and no card chosen
- **WHEN** the screen is shown
- **THEN** the card selector is visible and Approve is disabled

#### Scenario: Switching away clears the card
- **GIVEN** a draft with `paymentMethod: "CREDIT_CARD"` and a card chosen
- **WHEN** the user selects Cash
- **THEN** `paymentMethod` is `"CASH"` and `creditCardId` is `null`

### Requirement: Approval readiness
The review screen SHALL show an Approve button that is enabled only when the draft has at least one item, every item has a non-empty description, an amount greater than 0 cents and a `categoryId`, `merchant` and `date` are valid, a `paymentMethod` is chosen, and `creditCardId` is set when the method is Credit Card. Activating an enabled Approve button SHALL approve the expense as defined by the `expense-approval` capability. Until then the draft SHALL NOT affect budget or card balances.

#### Scenario: Incomplete draft cannot be approved
- **GIVEN** a draft with an uncategorized item or no payment method
- **WHEN** the screen is shown
- **THEN** Approve is disabled and the unmet conditions are indicated

#### Scenario: Complete draft can be approved
- **GIVEN** a draft with categorized items, a payment method, and a card if Credit Card
- **WHEN** the screen is shown
- **THEN** Approve is enabled and activating it approves the expense per `expense-approval`

#### Scenario: Zero items
- **GIVEN** a draft whose items were all deleted
- **WHEN** the screen is shown
- **THEN** Approve is disabled and `totalAmount` is 0
