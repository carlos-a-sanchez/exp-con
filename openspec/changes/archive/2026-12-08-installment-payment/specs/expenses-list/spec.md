## MODIFIED Requirements

### Requirement: Month, payment method and source filters
The system SHALL filter by month (`monthKey`, default all months), payment method (Cash, Debit card, Credit card) and source (AI, Manual, Installment), and filters SHALL combine with the status filter.

#### Scenario: Month filter
- **GIVEN** approved expenses in `2026-11` and `2026-12`
- **WHEN** the user selects month `2026-12`
- **THEN** only expenses with `monthKey: "2026-12"` are listed

#### Scenario: Payment method and source
- **WHEN** the user selects payment method Credit card and source Manual
- **THEN** only manual expenses paid by credit card are listed

#### Scenario: Installment source
- **GIVEN** regular and installment expenses
- **WHEN** the user selects source Installment
- **THEN** only expenses with `source` INSTALLMENT are listed

## ADDED Requirements

### Requirement: Installment rows
The system SHALL show an "Installment" source chip on installment payment rows, SHALL open them in the read-only detail view, and SHALL offer no edit, approve or delete action on them. The detail view SHALL show the paid plan's description when it can be resolved.

#### Scenario: Chip and read-only
- **GIVEN** an APPROVED expense with source INSTALLMENT
- **WHEN** it is listed and opened
- **THEN** the row shows the "Installment" chip and the detail view has no edit, approve or delete action

#### Scenario: Included in totals
- **GIVEN** a filtered list containing an installment payment of 50000 cents and a regular expense of 1010 cents
- **WHEN** the list renders
- **THEN** the footer total is 510.10 (51010 cents)

### Requirement: Pay installment entry point
The Expenses screen SHALL provide the "Pay installment" action defined in the `installment-payments` capability next to its existing actions, and SHALL show a newly created installment payment in the list without a reload.

#### Scenario: Payment appears in the list
- **GIVEN** the Approved filter is selected
- **WHEN** the user completes an installment payment
- **THEN** the dialog closes and the new row appears in the list via the real-time listener

### Requirement: Expenses screen offers a back arrow
The system SHALL show a back arrow (accessible name "Back") at the start of the Expenses title that returns to the previous page when the browser has history, and otherwise to the Dashboard.

#### Scenario: Back without history
- **GIVEN** Expenses was opened directly by URL
- **WHEN** the user chooses the back arrow
- **THEN** the Dashboard opens
