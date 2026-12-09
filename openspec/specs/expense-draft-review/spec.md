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

### Requirement: Delete a draft
The system SHALL let the user delete a DRAFT expense from the draft review screen and from each row of the Drafts list. Deleting SHALL require confirmation in a dialog that names the merchant (or "(No merchant)") and the total formatted from integer cents, and whose default action is Cancel. A confirmed delete SHALL remove only the expense document `users/{uid}/expenses/{expenseId}`; it SHALL NOT read or write any `monthlyBudgets`, `monthlyBudgets/*/categories`, `categories` or `monthlyStatements` document, because a DRAFT never affected balances. Only DRAFT expenses SHALL be deletable; APPROVED expenses SHALL NOT show a delete action anywhere. Stored receipt files SHALL be kept.

#### Scenario: Confirmed delete from the list
- **GIVEN** the user has a DRAFT expense in the Drafts list
- **WHEN** they choose Delete on its row and confirm
- **THEN** the expense document is removed and the row disappears without a reload

#### Scenario: Cancel keeps the draft
- **GIVEN** the delete confirmation dialog is open for a draft
- **WHEN** the user cancels
- **THEN** nothing is deleted and the draft remains

#### Scenario: Dialog names the draft
- **GIVEN** a draft with merchant "Walmart" and `totalAmount` 12550
- **WHEN** the user chooses Delete
- **THEN** the dialog mentions "Walmart" and "$125.50"; for a blank merchant it mentions "(No merchant)"

#### Scenario: Draft deletion does not affect balances
- **GIVEN** a DRAFT in a month that has a monthly budget and a card statement
- **WHEN** it is deleted
- **THEN** all `monthlyBudgets` and `monthlyStatements` documents are unchanged

#### Scenario: Approved expenses cannot be deleted
- **GIVEN** an APPROVED expense
- **WHEN** the user browses the app
- **THEN** no delete action is shown for it, and a client delete of that document is denied by the security rules

#### Scenario: Receipt file is kept
- **GIVEN** an AI draft with a stored receipt file
- **WHEN** the draft is deleted
- **THEN** the receipt file in Storage is not removed

#### Scenario: Delete failure
- **GIVEN** the delete write fails
- **WHEN** the user confirms
- **THEN** an error message is shown and the draft remains listed

#### Scenario: Unauthorized delete
- **GIVEN** user A has a DRAFT expense and user B (or an unauthenticated client) is connected
- **WHEN** B deletes `users/{A}/expenses/{expenseId}`
- **THEN** the operation is denied

### Requirement: Delete from the review screen
The review screen SHALL offer Delete (app bar icon on xs/sm, button next to Approve on md and larger). A confirmed delete SHALL cancel any pending debounced edit without saving it, SHALL NOT recreate the document, and SHALL navigate to the Drafts list showing "Draft deleted."

#### Scenario: Pending edits are discarded
- **GIVEN** a draft open in the review screen with an unsaved pending edit
- **WHEN** the user deletes it and confirms
- **THEN** the pending save is cancelled and the document is not recreated

#### Scenario: Navigate after delete
- **GIVEN** the user confirmed deleting from the review screen
- **WHEN** the delete succeeds
- **THEN** the Drafts list opens showing "Draft deleted."

#### Scenario: Scan Ticket card cleared
- **GIVEN** the Scan Ticket success card points at the draft being deleted
- **WHEN** the delete succeeds
- **THEN** the success card is cleared

### Requirement: Delete empty drafts
The Drafts list SHALL offer "Delete empty drafts", enabled only when at least one empty draft exists. A draft is empty when it has no items and a blank merchant. After confirmation it SHALL delete all and only the empty drafts.

#### Scenario: Only empty drafts are removed
- **GIVEN** three empty manual drafts and one draft with items
- **WHEN** the user confirms "Delete empty drafts"
- **THEN** only the three empty drafts are removed

#### Scenario: Cancel bulk delete
- **GIVEN** the bulk confirmation dialog is open
- **WHEN** the user cancels
- **THEN** no draft is deleted

#### Scenario: No empty drafts
- **GIVEN** every draft has items or a merchant
- **WHEN** the Drafts list is shown
- **THEN** "Delete empty drafts" is disabled or hidden

#### Scenario: Partial bulk failure
- **GIVEN** one of the empty-draft deletes fails
- **WHEN** the bulk delete finishes
- **THEN** an error is shown and the drafts that were not deleted remain listed

### Requirement: Review screen offers a back arrow
The system SHALL show a back arrow (accessible name "Back") at the start of the review screen's title that returns to the previous page when the browser has history, and otherwise to the drafts list.

#### Scenario: Back with history
- **GIVEN** the user opened a draft from the Expenses list
- **WHEN** they choose the back arrow
- **THEN** they return to the Expenses list

#### Scenario: Back without history
- **GIVEN** the draft was opened directly by URL
- **WHEN** the user chooses the back arrow
- **THEN** the drafts list opens
