## MODIFIED Requirements

### Requirement: Budgets list and month selector
The system SHALL show on the Budgets screen a list of the user's months ordered newest first, each with allocated, spent and remaining amounts and a status flag, SHALL update live as months change, and SHALL provide an add-budget action offering template, clone and blank modes, plus shortcuts to manage templates and manage categories. Selecting a month SHALL open its detail editor. The screen SHALL be usable on mobile and desktop widths.

#### Scenario: Empty state
- **GIVEN** a user with no months
- **WHEN** the Budgets screen renders
- **THEN** an empty state with an add-budget action is shown

#### Scenario: List months
- **GIVEN** months 2026-10, 2026-11 and 2026-12 where 2026-12 has `totalAllocated` 1950050 and `totalSpent` 0 (integer cents)
- **WHEN** the Budgets screen renders
- **THEN** three rows are listed in the order 2026-12, 2026-11, 2026-10
- **AND** the 2026-12 row shows allocated "19,500.50", spent "0.00", remaining "19,500.50" and its status flag

#### Scenario: Select a month
- **GIVEN** months 2026-11 and 2026-12
- **WHEN** the user selects the 2026-11 row
- **THEN** the detail editor for 2026-11 opens with its category rows and totals, with amounts formatted like "4,500.50"

#### Scenario: Add a budget from the list
- **GIVEN** the Budgets list
- **WHEN** the user chooses add budget and creates 2026-12 from a template
- **THEN** the month appears in the list without a reload

#### Scenario: Manage shortcuts
- **GIVEN** the Budgets list
- **WHEN** the user chooses "Manage templates" or "Manage categories"
- **THEN** the templates screen or the categories screen opens respectively

#### Scenario: Renamed or deactivated category
- **GIVEN** a month referencing a category that is later renamed or deactivated
- **WHEN** the month detail is displayed
- **THEN** the new name is shown without the month documents changing, and a deactivated category shows an "Inactive" indicator

#### Scenario: Loading failure
- **GIVEN** the months listener fails
- **WHEN** the screen renders
- **THEN** a visible error message is shown and no stale months are displayed

#### Scenario: Responsive layout
- **GIVEN** an xs viewport, and separately an md or wider viewport
- **WHEN** the Budgets list renders
- **THEN** a list layout is used on xs and a data table layout on md and wider

## ADDED Requirements

### Requirement: Month detail editor route
The system SHALL expose the per-category editor for a month at `/budgets/:month`, offering the existing allocation edit, add category and remove category actions, with navigation back to the list. An unknown month SHALL show a not-found message with a link back to the list.

#### Scenario: Edit an allocation from the detail
- **GIVEN** the detail of 2026-12 with Groceries allocated 450050
- **WHEN** the user saves 5000.00 for Groceries
- **THEN** `allocatedAmount` is 500000 cents, `remainingAmount` and `totalAllocated` are recomputed, and the list shows the new totals on return

#### Scenario: Unknown month
- **GIVEN** no month "2027-01"
- **WHEN** the user opens `/budgets/2027-01`
- **THEN** a not-found message with a link back to the Budgets list is shown and nothing is written

### Requirement: Delete a month
The system SHALL let the user delete a month after an explicit confirmation naming the month, removing the month document and all its `categories` subdocuments. The system SHALL block deletion when the month's `totalSpent` is greater than 0 or any APPROVED expense has that `monthKey`, and SHALL NOT delete or alter any expense. DRAFT expenses SHALL NOT block deletion.

#### Scenario: Delete a month without spending
- **GIVEN** month 2026-12 with `totalSpent` 0 and no APPROVED expense for "2026-12"
- **WHEN** the user confirms deletion of 2026-12
- **THEN** the month document and its category subdocuments no longer exist and the row disappears from the list

#### Scenario: Cancel deletion
- **GIVEN** the delete confirmation for 2026-12
- **WHEN** the user cancels
- **THEN** nothing is removed

#### Scenario: Month with spending is blocked
- **GIVEN** month 2026-11 with `totalSpent` 200000
- **WHEN** the user tries to delete it
- **THEN** a visible message explains that a month with spending cannot be deleted and nothing is removed

#### Scenario: Month referenced by approved expenses is blocked
- **GIVEN** month 2026-10 with `totalSpent` 0 and an APPROVED expense with `monthKey` "2026-10"
- **WHEN** the user tries to delete it
- **THEN** deletion is rejected with a visible message and the month and the expense are unchanged

#### Scenario: Drafts do not block deletion
- **GIVEN** month 2026-12 with `totalSpent` 0 and only DRAFT expenses for "2026-12"
- **WHEN** the user confirms deletion
- **THEN** the month is deleted and the DRAFT expenses are unchanged

#### Scenario: Unauthorized delete
- **GIVEN** an authenticated user B, and separately an unauthenticated client
- **WHEN** either attempts to delete `users/A/monthlyBudgets/2026-12` or its `categories`
- **THEN** every operation is denied
