# expenses-list Specification

## Purpose
Lets users browse every expense they have recorded, approved or still a draft, with filters and an exact total, and inspect approved expenses read-only.

## Requirements

### Requirement: Expenses list defaults to approved expenses
The system SHALL provide an authenticated `/expenses` screen that lists the user's expenses in real time, newest first by `date` then `createdAt`, with the status filter defaulting to Approved.

#### Scenario: Initial load
- **GIVEN** the user has APPROVED and DRAFT expenses
- **WHEN** they open Expenses
- **THEN** only APPROVED expenses are listed and the status filter shows Approved

#### Scenario: Ordering
- **GIVEN** expenses dated 2026-12-03, 2026-12-05 and a second 2026-12-05 created later
- **WHEN** the list renders
- **THEN** the later-created 2026-12-05 expense is first, then the other 2026-12-05, then 2026-12-03

#### Scenario: Unauthenticated access
- **GIVEN** an unauthenticated visitor
- **WHEN** they open `/expenses`
- **THEN** they are redirected to the login route

### Requirement: Status filter
The system SHALL offer Approved, Draft and All status options and SHALL list only expenses matching the selected option.

#### Scenario: Draft only
- **WHEN** the user selects Draft
- **THEN** only DRAFT expenses are listed

#### Scenario: All statuses
- **WHEN** the user selects All
- **THEN** APPROVED and DRAFT expenses are listed, each with a status chip (Approved / Draft)

#### Scenario: Draft is approved while open
- **GIVEN** the Draft filter is selected and a draft is listed
- **WHEN** that expense is approved elsewhere
- **THEN** it disappears from the Draft list and appears in the Approved list without a reload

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

### Requirement: Row content
The system SHALL show for each row the merchant, date, `totalAmount` formatted from integer cents, a status chip and a source chip, and SHALL show the card name for CREDIT_CARD expenses.

#### Scenario: Missing merchant
- **GIVEN** a manual draft with a blank merchant
- **WHEN** it is listed
- **THEN** its row shows "(No merchant)"

#### Scenario: Credit card expense
- **GIVEN** an approved expense paid with credit card "Visa"
- **WHEN** it is listed
- **THEN** its row shows the card name "Visa", the status chip Approved and the source chip

### Requirement: Filtered total
The system SHALL show the sum of the `totalAmount` of the currently filtered rows, computed in integer cents without floating point.

#### Scenario: Exact total
- **GIVEN** filtered rows with totals 1010 and 2020 cents
- **WHEN** the list renders
- **THEN** the footer total shows 30.30 (3030 cents)

#### Scenario: Month total
- **GIVEN** a month filter of `2026-12`
- **WHEN** the list renders
- **THEN** the footer total equals the exact sum in cents of the listed expenses

### Requirement: Empty state
The system SHALL show an empty-state message when no expense matches the current filters.

#### Scenario: No matches
- **WHEN** the filters match no expenses
- **THEN** an empty-state message is shown and the total is 0.00

### Requirement: Row navigation
The system SHALL open the review screen for a DRAFT row and a read-only detail view for an APPROVED row.

#### Scenario: Open a draft
- **WHEN** the user selects a DRAFT row
- **THEN** `/drafts/:expenseId` opens

#### Scenario: Open an approved expense
- **WHEN** the user selects an APPROVED row
- **THEN** a read-only detail view opens showing each item's description, category name, icon and color (resolved from categories), amount, the payment method and the card, with no edit, approve or delete action

#### Scenario: Detail of a missing or draft expense
- **WHEN** the user opens the detail route for an id that does not exist or is a DRAFT
- **THEN** a not-found message is shown with a link back to Expenses

### Requirement: Responsive layout
The system SHALL use a list layout on xs and sm viewports and a data table layout on md and larger viewports.

#### Scenario: Mobile
- **GIVEN** an xs viewport
- **WHEN** Expenses renders
- **THEN** the list layout is used

#### Scenario: Desktop
- **GIVEN** an md or larger viewport
- **WHEN** Expenses renders
- **THEN** the data table layout is used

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

### Requirement: Listing does not alter expenses
The system SHALL treat browsing, filtering and opening rows on the Expenses screen as read-only; DRAFT expenses SHALL NOT affect budgets or card statements. The only write the screen performs is deleting a DRAFT after explicit confirmation.

#### Scenario: No writes
- **WHEN** the user browses, filters and opens rows
- **THEN** no document is created, updated or deleted

#### Scenario: Another user cannot read expenses
- **GIVEN** user B is authenticated
- **WHEN** B reads `users/{A}/expenses`
- **THEN** access is denied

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
