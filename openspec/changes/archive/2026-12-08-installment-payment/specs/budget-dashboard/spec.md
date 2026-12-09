## ADDED Requirements

### Requirement: Dashboard category cards are sorted alphabetically
The system SHALL list the category cards of the selected month alphabetically by category name (case- and accent-insensitive), placing categories whose names cannot be resolved last, ordered by `categoryId`.

#### Scenario: Alphabetical order
- **GIVEN** a month with categories "Rent", "Groceries" and "Gym" received in any order
- **WHEN** the Dashboard renders
- **THEN** the cards appear as Groceries, Gym, Rent

#### Scenario: Unresolved category last
- **GIVEN** a budget row whose category cannot be resolved
- **WHEN** the Dashboard renders
- **THEN** its card is listed after all named categories

### Requirement: Dashboard shows credit card balances in a collapsible section
The system SHALL show a "Credit cards" section below the month summary and above the category cards. The section SHALL be collapsed by default on every load, with a header showing the title and the total balance of all active cards for the selected month; expanding it SHALL list each active card, alphabetically by name, with its bank, last four digits, statement balance (`totalStatementBalance`) and installments due (`totalInstallmentsDue`) for the selected month, plus the exact total balance. Amounts SHALL be integer cents summed without floating point, and a card with no statement for the month SHALL show 0.00.

#### Scenario: Collapsed by default
- **GIVEN** active cards with statements for the selected month
- **WHEN** the Dashboard loads
- **THEN** the section is collapsed and only the title and the total balance are visible

#### Scenario: Expand to see each card
- **GIVEN** cards "Amex" with balance 60000 and installments 50000, and "Visa" with balance 10010
- **WHEN** the user expands the section
- **THEN** Amex is listed before Visa, with balances 600.00 and 100.10, Amex installments 500.00, and a total of 700.10

#### Scenario: Month follows the selector
- **WHEN** the user selects another month on the Dashboard
- **THEN** balances, installments and total refresh for that month

#### Scenario: Card without a statement
- **GIVEN** an active card with no statement for the month
- **WHEN** the section is expanded
- **THEN** the card shows 0.00

#### Scenario: No cards
- **GIVEN** the user has no active cards
- **WHEN** the section is expanded
- **THEN** a message with a link to the Cards screen is shown

#### Scenario: Load failure
- **GIVEN** the statements cannot be loaded
- **WHEN** the section is expanded
- **THEN** an error message is shown and no stale balance is presented as current

#### Scenario: Another user's balances are not readable
- **GIVEN** user B is authenticated
- **WHEN** B reads `users/{A}/creditCards/*/monthlyStatements/*`
- **THEN** access is denied
