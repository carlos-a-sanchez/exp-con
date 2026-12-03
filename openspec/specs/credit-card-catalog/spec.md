# credit-card-catalog Specification

## Purpose

Defines the per-user credit card catalog: how cards are created, edited and archived instead of deleted, how their data is shared app-wide through a single cached listener, and how they are managed and selected, so expenses and statements can reference a card by `cardId` alone.

## Requirements

### Requirement: Credit cards are stored per user
The system SHALL store each credit card at `users/{uid}/creditCards/{cardId}` with the fields `name`, `bank`, `last4`, `closingDay`, `dueDay`, `creditLimit`, `active` and `createdAt`, where `creditLimit` is an integer number of cents.

#### Scenario: Create a card
- **GIVEN** an authenticated user with no cards
- **WHEN** they save a card named "Visa Gold" from bank "BBVA" with `last4` "4242", `closingDay` 15, `dueDay` 5 and a limit of 50,000.00
- **THEN** a document exists under `users/{uid}/creditCards` with those values, `creditLimit` 5000000, `active` true and a `createdAt` timestamp
- **AND** the card appears in the Cards list and in the card selector

#### Scenario: Edit a card
- **GIVEN** an existing card
- **WHEN** the user changes its name and due day and saves
- **THEN** the same document is updated and the list and selector show the new values

#### Scenario: Unauthorized access to cards
- **GIVEN** user A has cards and user B (or an unauthenticated client) is connected
- **WHEN** B reads or writes `users/{A}/creditCards/{cardId}`
- **THEN** the operation is denied

### Requirement: Card input is validated
The system SHALL reject a save, and write nothing, when `name` or `bank` is empty after trimming, when `last4` is not exactly four digits, when `closingDay` or `dueDay` is not an integer from 1 to 31, or when the credit limit is not a valid non-negative amount convertible to integer cents without floating-point arithmetic. Each failing field SHALL show a visible validation message.

#### Scenario: Invalid last4
- **GIVEN** the card form is open
- **WHEN** the user enters "42a" or "12345" as `last4` and submits
- **THEN** a validation error is shown on the field and nothing is saved

#### Scenario: Invalid day values
- **GIVEN** the card form is open
- **WHEN** the user enters 0, 32 or 10.5 as `closingDay` or `dueDay` and submits
- **THEN** a validation error is shown on that field and nothing is saved

#### Scenario: Invalid limit
- **GIVEN** the card form is open
- **WHEN** the user enters a negative or non-numeric limit, or one with more than two decimals
- **THEN** a validation error is shown and nothing is saved

#### Scenario: Required text fields are trimmed
- **GIVEN** the card form is open
- **WHEN** the user enters "  Visa Gold  " as name and "  BBVA " as bank
- **THEN** the stored values are "Visa Gold" and "BBVA"

#### Scenario: Amounts are stored as integer cents
- **GIVEN** the card form is open
- **WHEN** the user enters a limit of "1234.56"
- **THEN** the stored `creditLimit` is the integer 123456

### Requirement: Deleting a card archives it
The system SHALL implement deleting a card as setting `active` to false after the user confirms, SHALL NOT remove the document, and SHALL keep archived cards resolvable by id so that expenses and statements referencing them stay valid. Archived cards SHALL NOT appear in the Cards list or be offered by the selector.

#### Scenario: Delete requires confirmation
- **GIVEN** an active card
- **WHEN** the user chooses delete
- **THEN** a confirmation dialog is shown and the card remains active until the user confirms

#### Scenario: Delete a card with linked expenses
- **GIVEN** a card referenced by one or more expenses (APPROVED or DRAFT)
- **WHEN** the user confirms deleting it
- **THEN** the card document still exists with `active` false and those expenses still resolve the card's name and `last4`
- **AND** the card is no longer listed or selectable

#### Scenario: Resolve by id
- **GIVEN** a card, active or archived
- **WHEN** a consumer resolves its id
- **THEN** it receives the card's data including its `active` flag

#### Scenario: Unknown id
- **GIVEN** an id that matches no card
- **WHEN** a consumer resolves it
- **THEN** it receives a fallback "Unknown card" value and no error is thrown

### Requirement: Cards are served by one cached listener
The system SHALL maintain a single Firestore `onSnapshot` listener for the user's cards, started when an authenticated user is available and stopped on sign-out, and SHALL share its data with every consumer.

#### Scenario: Single listener
- **GIVEN** an authenticated user
- **WHEN** the store is started more than once
- **THEN** only one listener is open

#### Scenario: Live updates
- **GIVEN** the Cards screen is open
- **WHEN** a card is added from another session
- **THEN** it appears in the list without a reload

#### Scenario: Sign-out clears data
- **GIVEN** a signed-in user with cards loaded
- **WHEN** the user signs out
- **THEN** the listener is closed and no cards remain in memory

#### Scenario: Listener failure
- **GIVEN** an open listener
- **WHEN** it reports an error
- **THEN** stale data is cleared and the error is shown to the user

### Requirement: Cards screen
The system SHALL render, on the Cards route, the list of active cards sorted by name showing name, bank, `last4`, closing day, due day and limit formatted from cents, with actions to add, edit and delete, and an empty state when there are none. It SHALL use a dense `v-data-table` on md and larger viewports and a `v-list` on xs and sm.

#### Scenario: Empty state
- **GIVEN** a user with no active cards
- **WHEN** the Cards screen renders
- **THEN** an empty-state message and an "Add card" action are shown

#### Scenario: Card is listed
- **GIVEN** a card with limit 5000000 cents
- **WHEN** the Cards screen renders
- **THEN** the card shows its name, bank, "•••• 4242", closing day, due day and "50,000.00"

#### Scenario: Failed write is reported
- **GIVEN** the form was submitted with valid data
- **WHEN** the write fails
- **THEN** the dialog is already closed and a page-level error alert is shown

### Requirement: Reusable card selector
The system SHALL provide a card selector component bound with `v-model` to a `cardId`, offering active cards only, searchable by name, bank and `last4`, and displaying a currently selected archived card without offering it to others.

#### Scenario: Select a card
- **GIVEN** two active cards
- **WHEN** the user searches and picks one
- **THEN** the component emits that card's id

#### Scenario: Archived card is not offered
- **GIVEN** an archived card
- **WHEN** the selector opens
- **THEN** the archived card is not in the options

#### Scenario: Previously selected archived card
- **GIVEN** the selector's value is the id of a card that was later archived
- **WHEN** the selector renders
- **THEN** that card's name and `last4` are still displayed
