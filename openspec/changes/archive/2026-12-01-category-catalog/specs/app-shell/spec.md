## ADDED Requirements

### Requirement: Categories route is available inside the shell
The system SHALL provide an authenticated `/categories` route rendering within the shell, reachable from the Budgets destination, without adding a fifth primary navigation destination.

#### Scenario: Open categories from Budgets
- **GIVEN** an authenticated user on the Budgets route
- **WHEN** they activate the Manage categories link
- **THEN** the Categories screen is displayed within the shell

#### Scenario: Primary navigation unchanged
- **GIVEN** an authenticated user on any viewport
- **WHEN** the shell renders
- **THEN** the navigation still shows exactly Dashboard, Scan Ticket, Cards and Budgets

#### Scenario: Unauthenticated access to categories
- **GIVEN** an unauthenticated visitor
- **WHEN** they open `/categories`
- **THEN** they are redirected to the login route
