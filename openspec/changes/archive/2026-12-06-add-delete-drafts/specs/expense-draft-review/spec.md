## ADDED Requirements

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
