## ADDED Requirements

### Requirement: Delete drafts from the list
DRAFT rows on the Expenses screen SHALL offer a Delete action that follows the confirmation and deletion behavior of the `expense-draft-review` capability. APPROVED rows SHALL NOT offer Delete.

#### Scenario: Delete a draft row
- **GIVEN** the status filter shows a DRAFT row
- **WHEN** the user chooses Delete on it and confirms
- **THEN** the draft is removed from the list and the filtered total is recalculated

#### Scenario: No delete on approved rows
- **GIVEN** the list shows an APPROVED row
- **WHEN** it renders
- **THEN** it has no Delete action

## MODIFIED Requirements

### Requirement: Listing does not alter expenses
The system SHALL treat browsing, filtering and opening rows on the Expenses screen as read-only; DRAFT expenses SHALL NOT affect budgets or card statements. The only write the screen performs is deleting a DRAFT after explicit confirmation.

#### Scenario: No writes
- **WHEN** the user browses, filters and opens rows
- **THEN** no document is created, updated or deleted

#### Scenario: Another user cannot read expenses
- **GIVEN** user B is authenticated
- **WHEN** B reads `users/{A}/expenses`
- **THEN** access is denied
