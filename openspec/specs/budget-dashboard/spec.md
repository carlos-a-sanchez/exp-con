# budget-dashboard Specification

## Purpose

Defines the per-month budget dashboard: a global summary and per-category cards showing allocated, utilized and available-or-overspent amounts in integer cents, burn bars and RAG flags, updating in real time from approved expenses.

## Requirements

### Requirement: Dashboard shows a global summary for the selected month
The Dashboard SHALL show a summary banner for the selected month with `totalAllocated`, `totalSpent`, the available amount (`totalAllocated - totalSpent`) and an overall RAG chip computed with the shared `ragFlag` utility from `totalSpent` and `totalAllocated`. All amounts SHALL be integer cents formatted for display with `formatCents`. When `totalSpent` exceeds `totalAllocated` the banner SHALL label the value "Overspent" and show the positive overspent amount instead of a negative available amount.

#### Scenario: Summary within budget
- **GIVEN** month 2026-12 with `totalAllocated` 200000 and `totalSpent` 50000
- **WHEN** the Dashboard renders that month
- **THEN** the banner shows allocated 2,000.00, spent 500.00 and available 1,500.00
- **AND** the overall chip is GREEN

#### Scenario: Summary overspent
- **GIVEN** month 2026-12 with `totalAllocated` 200000 and `totalSpent` 250050
- **WHEN** the Dashboard renders that month
- **THEN** the banner shows "Overspent" with 500.50
- **AND** the overall chip is RED

#### Scenario: Zero total allocation
- **GIVEN** a blank month with `totalAllocated` 0 and `totalSpent` 0
- **WHEN** the Dashboard renders it
- **THEN** the overall chip is GREEN and no division by zero occurs

### Requirement: Dashboard shows each category's allocated, utilized and available amounts
For each category row of the selected month the Dashboard SHALL show a card with the category name, icon and color resolved from the categories listener (never copied from the budget documents), Allocated (`allocatedAmount`), Utilized (`spentAmount`), and Available (`allocatedAmount - spentAmount`). When Available is negative the card SHALL label it "Overspent" and show the absolute amount. An inactive category SHALL still be shown with an "Inactive" indicator. Categories whose display data cannot be resolved SHALL show a fallback label rather than fail rendering.

#### Scenario: Category within allocation
- **GIVEN** category Groceries with `allocatedAmount` 45000 and `spentAmount` 20000
- **WHEN** the Dashboard renders
- **THEN** its card shows Allocated 450.00, Utilized 200.00 and Available 250.00

#### Scenario: Overspent category shows overspent amount
- **GIVEN** category Dining with `allocatedAmount` 10000 and `spentAmount` 12550
- **WHEN** the Dashboard renders
- **THEN** its card shows "Overspent" with 25.50 and no negative number

#### Scenario: Inactive category
- **GIVEN** a month category whose category document has `active: false`
- **WHEN** the Dashboard renders
- **THEN** the card is shown with its name and an "Inactive" indicator

### Requirement: RAG flags follow the shared thresholds
Each category card SHALL show a `v-chip` whose flag is computed by the single shared `ragFlag(spent, allocated)` utility using integer arithmetic: GREEN below 75% spent, YELLOW from 75% to below 100%, RED at 100% or more. A zero allocation SHALL NOT divide by zero: zero spent is GREEN and spent above zero is RED. The chip SHALL show a text label (not color alone) for each flag.

#### Scenario: Threshold boundaries
- **GIVEN** categories with allocation 10000 and spent 7400, 7500 and 10000
- **WHEN** the Dashboard renders
- **THEN** their flags are GREEN, YELLOW and RED respectively

#### Scenario: Zero allocation
- **GIVEN** a category with `allocatedAmount` 0
- **WHEN** spent is 0 and when spent is 500
- **THEN** the flag is GREEN and RED respectively, and no error occurs

### Requirement: Burn bar reflects utilization
Each category card SHALL show a `v-progress-linear` whose value is `floor(spent * 100 / allocated)` capped at 100, colored by the card's flag. With zero allocation the value SHALL be 100 when spent is above zero and 0 otherwise.

#### Scenario: Partial burn
- **GIVEN** allocation 10000 and spent 7550
- **WHEN** the Dashboard renders
- **THEN** the bar value is 75 and its color matches the YELLOW flag

#### Scenario: Burn above allocation is capped
- **GIVEN** allocation 10000 and spent 15000
- **WHEN** the Dashboard renders
- **THEN** the bar value is 100 and its color matches the RED flag

### Requirement: Dashboard updates in real time
The Dashboard SHALL read months and category rows through the existing `onSnapshot` subscriptions so that changes to the selected month are shown without a page refresh. Only APPROVED expenses affect these values: a DRAFT SHALL NOT change any amount or flag shown.

#### Scenario: Approval updates the dashboard
- **GIVEN** the Dashboard open on month 2026-12 with Groceries spent 20000 of 45000 (GREEN)
- **WHEN** a 15000 cent Groceries draft is approved in that month
- **THEN** Groceries shows Utilized 350.00 and flag YELLOW without a refresh
- **AND** the summary banner totals update

#### Scenario: Draft does not affect the dashboard
- **GIVEN** the Dashboard open on month 2026-12
- **WHEN** a new DRAFT expense is created or edited in that month
- **THEN** no amount, bar or flag on the Dashboard changes

#### Scenario: Subscription error
- **GIVEN** a failing month or category subscription
- **WHEN** the Dashboard is displayed
- **THEN** it shows a visible error message instead of stale or partial values

### Requirement: Dashboard month selection and empty states
The Dashboard SHALL let the user choose among their existing months. On first display it SHALL select the current calendar month if it exists, otherwise the most recent month. When the user has no months it SHALL show an empty state linking to Budgets. When the selected month has no categories it SHALL show an empty-category message with the summary at zero.

#### Scenario: Default month
- **GIVEN** months 2026-10, 2026-11 and 2026-12 and a current date in December 2026
- **WHEN** the Dashboard opens
- **THEN** 2026-12 is selected

#### Scenario: Current month missing
- **GIVEN** months 2026-10 and 2026-11 and a current date in December 2026
- **WHEN** the Dashboard opens
- **THEN** 2026-11 is selected

#### Scenario: No months
- **GIVEN** a user with no months
- **WHEN** the Dashboard opens
- **THEN** an empty state with a link to Budgets is shown and no error occurs

#### Scenario: Loading
- **GIVEN** the month subscription has not yet delivered data
- **WHEN** the Dashboard is displayed
- **THEN** a `v-skeleton-loader` is shown instead of the empty state

### Requirement: Dashboard layout is responsive
On md and larger viewports the category cards SHALL be laid out in a multi-column grid; on xs and sm viewports they SHALL be a single column. The summary banner SHALL appear above the cards at every size.

#### Scenario: Desktop grid
- **GIVEN** a viewport of md or larger
- **WHEN** the Dashboard renders three category cards
- **THEN** the cards are laid out in more than one column

#### Scenario: Mobile single column
- **GIVEN** an xs viewport
- **WHEN** the Dashboard renders three category cards
- **THEN** each card spans the full width

### Requirement: Dashboard data is owner-only
The Dashboard SHALL read only `users/{uid}/monthlyBudgets` and `users/{uid}/categories` of the signed-in user, and existing security rules SHALL deny any other user access to them.

#### Scenario: Unauthorized read denied
- **GIVEN** user B authenticated and user A's month 2026-12 with category rows
- **WHEN** user B reads `users/{A}/monthlyBudgets/2026-12` or its `categories`
- **THEN** the read is denied by security rules

#### Scenario: Unauthenticated user
- **GIVEN** no signed-in user
- **WHEN** the Dashboard route is requested
- **THEN** the user is redirected to login and no subscription starts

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
