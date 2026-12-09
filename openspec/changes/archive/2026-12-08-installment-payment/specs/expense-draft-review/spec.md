## ADDED Requirements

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
