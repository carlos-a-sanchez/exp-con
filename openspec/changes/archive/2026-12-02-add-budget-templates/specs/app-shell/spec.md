# Spec Delta

## ADDED Requirements

### Requirement: Templates route is available inside the shell
The system SHALL provide an authenticated `/templates` route rendering within the shell, reachable from the Budgets destination, without adding a fifth primary navigation destination.

#### Scenario: Open templates from Budgets
- **GIVEN** an authenticated user on the Budgets route
- **WHEN** they activate the Manage templates link
- **THEN** the Templates screen is displayed within the shell

#### Scenario: Primary navigation unchanged
- **GIVEN** an authenticated user on any viewport
- **WHEN** the shell renders
- **THEN** the navigation still shows exactly Dashboard, Scan Ticket, Cards and Budgets

#### Scenario: Unauthenticated access to templates
- **GIVEN** an unauthenticated visitor
- **WHEN** they open `/templates`
- **THEN** they are redirected to the login route
