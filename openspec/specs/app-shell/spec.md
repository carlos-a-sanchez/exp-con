# app-shell Specification

## Purpose

Defines the responsive application shell and primary navigation that frame every authenticated screen on mobile, tablet and desktop.

## Requirements

### Requirement: Mobile navigation uses a bottom navigation bar
The system SHALL show a bottom navigation bar on xs and sm viewports with destinations Dashboard, Scan Ticket (floating action button), Expenses, Cards and Budgets, and SHALL NOT show the navigation drawer.

#### Scenario: Mobile viewport
- **GIVEN** an authenticated user on a viewport narrower than the md breakpoint
- **WHEN** the app shell renders
- **THEN** the bottom navigation with the five destinations is shown and the navigation drawer is not

#### Scenario: Navigating from bottom navigation
- **GIVEN** an authenticated user on a mobile viewport
- **WHEN** they tap Cards
- **THEN** the Cards route is displayed and Cards is marked active

### Requirement: Desktop navigation uses a navigation drawer
The system SHALL show a navigation drawer on md and larger viewports listing the same destinations, and SHALL NOT show the bottom navigation bar.

#### Scenario: Desktop viewport
- **GIVEN** an authenticated user on a viewport at least as wide as the md breakpoint
- **WHEN** the app shell renders
- **THEN** the navigation drawer with the five destinations is shown and the bottom navigation is not

#### Scenario: Viewport resize
- **GIVEN** an authenticated user on desktop
- **WHEN** the viewport is resized below the md breakpoint
- **THEN** the shell switches to the bottom navigation without losing the current route

### Requirement: Primary destinations are routable
The system SHALL provide routes for Dashboard, Scan Ticket, Expenses, Cards and Budgets, each rendering within the shell, and Dashboard SHALL be the default route for authenticated users.

#### Scenario: Default route
- **GIVEN** an authenticated user
- **WHEN** they open `/`
- **THEN** the Dashboard is displayed

#### Scenario: Scan Ticket action
- **GIVEN** an authenticated user on any destination
- **WHEN** they activate the Scan Ticket control
- **THEN** the Scan Ticket route is displayed

#### Scenario: Open Expenses
- **GIVEN** an authenticated user on any destination
- **WHEN** they activate the Expenses destination
- **THEN** the Expenses route is displayed and Expenses is marked active

### Requirement: Shell shows the current user and sign-out
The system SHALL display the signed-in user's identity and a sign-out action within the shell on all viewports.

#### Scenario: Sign-out available
- **GIVEN** an authenticated user on any viewport
- **WHEN** they open the user menu
- **THEN** their email or display name and a Sign out action are shown

### Requirement: Categories route is available inside the shell
The system SHALL provide an authenticated `/categories` route rendering within the shell, reachable from the Budgets destination, without adding a further primary navigation destination.

#### Scenario: Open categories from Budgets
- **GIVEN** an authenticated user on the Budgets route
- **WHEN** they activate the Manage categories link
- **THEN** the Categories screen is displayed within the shell

#### Scenario: Primary navigation unchanged
- **GIVEN** an authenticated user on any viewport
- **WHEN** the shell renders
- **THEN** the navigation still shows exactly Dashboard, Scan Ticket, Expenses, Cards and Budgets

#### Scenario: Unauthenticated access to categories
- **GIVEN** an unauthenticated visitor
- **WHEN** they open `/categories`
- **THEN** they are redirected to the login route

### Requirement: Templates route is available inside the shell
The system SHALL provide an authenticated `/templates` route rendering within the shell, reachable from the Budgets destination, without adding a further primary navigation destination.

#### Scenario: Open templates from Budgets
- **GIVEN** an authenticated user on the Budgets route
- **WHEN** they activate the Manage templates link
- **THEN** the Templates screen is displayed within the shell

#### Scenario: Primary navigation unchanged
- **GIVEN** an authenticated user on any viewport
- **WHEN** the shell renders
- **THEN** the navigation still shows exactly Dashboard, Scan Ticket, Expenses, Cards and Budgets

#### Scenario: Unauthenticated access to templates
- **GIVEN** an unauthenticated visitor
- **WHEN** they open `/templates`
- **THEN** they are redirected to the login route
