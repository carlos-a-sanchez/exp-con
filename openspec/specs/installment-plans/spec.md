# installment-plans Specification

## Purpose

TBD - created by archiving change installment-plans. Update Purpose after archive.

## Requirements

### Requirement: Installment plans are stored per card
The system SHALL store each plan at `users/{uid}/creditCards/{cardId}/installmentPlans/{planId}` with `description`, `totalAmount`, `totalMonths`, `monthlyAmount`, `remainingMonths`, `linkedCategoryId`, `active`, `lastProcessedMonth` (null until first processed) and `createdAt`. All amounts SHALL be integer cents. The system SHALL NOT store category name, icon or color in the plan.

#### Scenario: Create a 12 x 500.00 plan
- **GIVEN** an authenticated user with an active card
- **WHEN** they create a plan "Laptop" with total 6,000.00 over 12 months linked to category "Electronics"
- **THEN** the plan has `totalAmount` 600000, `totalMonths` 12, `monthlyAmount` 50000, `remainingMonths` 12, `active` true and `lastProcessedMonth` null
- **AND** the plan appears in that card's plans list

#### Scenario: Non-divisible total keeps exact sums
- **GIVEN** the plan form
- **WHEN** the user creates a plan of 1,000.00 over 3 months
- **THEN** `monthlyAmount` is 33333 cents and the scheduled installments are 33333, 33333 and 33334, summing exactly to 100000

#### Scenario: Unauthorized access to plans
- **GIVEN** user A has a card with plans, and user B (or an unauthenticated client) is connected
- **WHEN** B reads or writes `users/{A}/creditCards/{cardId}/installmentPlans/{planId}`
- **THEN** every operation is denied

### Requirement: Plan input is validated
The system SHALL reject a save, and write nothing, when `description` is empty after trimming, when the total is not a positive amount convertible to integer cents without floating-point arithmetic, when the months value is not an integer from 2 to 60, when the total is smaller than the number of months in cents (a monthly amount below 1 cent), or when no active category is linked. Each failing field SHALL show a visible validation message.

#### Scenario: Invalid total
- **GIVEN** the plan form
- **WHEN** the total is empty, 0, negative, non-numeric or has more than two decimals
- **THEN** a validation error is shown on the total field and nothing is saved

#### Scenario: Invalid months
- **GIVEN** the plan form
- **WHEN** months is 0, 1, 61, 6.5 or non-numeric
- **THEN** a validation error is shown on the months field and nothing is saved

#### Scenario: Category is required
- **GIVEN** the plan form with no category selected
- **WHEN** the user submits
- **THEN** a validation error is shown on the category field and nothing is saved

#### Scenario: Description is trimmed
- **GIVEN** the plan form
- **WHEN** the user enters "  Laptop  " as description
- **THEN** the stored description is "Laptop"

### Requirement: Plans are managed per card
The system SHALL provide, at `/cards/:cardId/installments` and reachable from each card on the Cards screen, a list of that card's active plans showing description, linked category name (resolved from the categories store), monthly amount, remaining months and total, with actions to add, edit and archive, and an empty state when there are none. It SHALL use a `v-data-table` on md and larger viewports and a `v-list` on xs and sm. An unknown card SHALL show a not-found message with a link back to Cards.

#### Scenario: Empty state
- **GIVEN** a card with no active plans
- **WHEN** the plans screen renders
- **THEN** an empty-state message and an "Add plan" action are shown

#### Scenario: Plan is listed
- **GIVEN** a plan of 600000 cents over 12 months linked to "Electronics" with 12 months remaining
- **WHEN** the plans screen renders
- **THEN** the row shows "Laptop", "Electronics", "500.00", "12" remaining and "6,000.00" total

#### Scenario: Edit a plan before processing
- **GIVEN** a plan with `lastProcessedMonth` null
- **WHEN** the user changes its description, total, months and category and saves
- **THEN** the same document is updated and `monthlyAmount` and `remainingMonths` are recomputed from the new values

#### Scenario: Edit a plan after processing
- **GIVEN** a plan with `lastProcessedMonth` not null
- **WHEN** the user opens it for editing
- **THEN** only `description` and `linkedCategoryId` can be changed; `totalAmount`, `totalMonths`, `monthlyAmount` and `remainingMonths` are read-only and unchanged by the save

#### Scenario: Archive requires confirmation
- **GIVEN** an active plan
- **WHEN** the user chooses delete
- **THEN** a confirmation dialog is shown and the plan stays active until the user confirms
- **AND** after confirming, the document still exists with `active` false, no longer listed, and no later month counts it

#### Scenario: Unknown card
- **GIVEN** no card with the requested id
- **WHEN** the user opens `/cards/{id}/installments`
- **THEN** a not-found message with a link back to Cards is shown and nothing is written

#### Scenario: Linked category renamed or deactivated
- **GIVEN** a plan linked to a category that is later renamed or deactivated
- **WHEN** the plans screen renders
- **THEN** the new name is shown without the plan document changing, and a deactivated category shows an "Inactive" indicator

### Requirement: Monthly installment processing
The system SHALL provide an operation that, for a card and a month `YYYY-MM`, processes every active plan of that card whose `lastProcessedMonth` is before that month, in one all-or-nothing transaction. For each such plan it SHALL: add the plan's installment due for that month to `monthlyStatements/{YYYY-MM}.totalInstallmentsDue` and to `totalStatementBalance` (creating the statement with zero values first when missing); decrement `remainingMonths` by 1; set `lastProcessedMonth` to the month; and set `active` to false when `remainingMonths` reaches 0. The installment due is `monthlyAmount`, except that when `remainingMonths` is 1 it is `totalAmount - monthlyAmount * (totalMonths - 1)`. The operation SHALL be idempotent: running it again for the same month SHALL change nothing. It SHALL NOT change `currentRevolvingCharges` or `previousRevolvingBalance`, and SHALL NOT create or change any expense.

#### Scenario: Active plan is included in the statement
- **GIVEN** an active plan with `monthlyAmount` 50000 and `remainingMonths` 12, and no statement for "2026-12"
- **WHEN** processing runs for that card and "2026-12"
- **THEN** the statement exists with `totalInstallmentsDue` 50000 and `totalStatementBalance` 50000
- **AND** the plan has `remainingMonths` 11 and `lastProcessedMonth` "2026-12"

#### Scenario: Existing statement balance is preserved
- **GIVEN** a statement for "2026-12" with `currentRevolvingCharges` 10000, `totalInstallmentsDue` 0 and `totalStatementBalance` 10000, and one active plan of 50000 per month
- **WHEN** processing runs for "2026-12"
- **THEN** `totalInstallmentsDue` is 50000, `totalStatementBalance` is 60000 and `currentRevolvingCharges` is still 10000

#### Scenario: Several plans on one card
- **GIVEN** two active plans of 50000 and 12345 per month
- **WHEN** processing runs for the month
- **THEN** `totalInstallmentsDue` is 62345 and both plans are decremented

#### Scenario: Plan reaches zero
- **GIVEN** an active plan with `remainingMonths` 1
- **WHEN** processing runs for the month
- **THEN** the plan has `remainingMonths` 0 and `active` false
- **AND** processing the following month does not count it

#### Scenario: Final installment absorbs the remainder
- **GIVEN** a plan of total 100000 over 3 months with `monthlyAmount` 33333, processed for two months
- **WHEN** the third month is processed
- **THEN** that month's installment is 33334 and the three installments sum to 100000

#### Scenario: Idempotent per month
- **GIVEN** a plan already processed for "2026-12"
- **WHEN** processing runs again for "2026-12"
- **THEN** the statement and the plan are unchanged

#### Scenario: Inactive plans are ignored
- **GIVEN** an archived plan and a completed plan on the card
- **WHEN** processing runs
- **THEN** neither contributes to `totalInstallmentsDue` and neither is modified

#### Scenario: Card without plans
- **GIVEN** a card with no active plans
- **WHEN** processing runs
- **THEN** nothing is written and no empty statement is created

#### Scenario: Failure leaves no partial writes
- **GIVEN** a processing run in which one write fails
- **WHEN** the failure is reported
- **THEN** no plan, statement or budget row has changed and the user sees an error message

#### Scenario: Drafts are unaffected
- **GIVEN** DRAFT expenses exist for the month
- **WHEN** processing runs
- **THEN** no expense document changes and `currentRevolvingCharges` is unchanged

### Requirement: Processing is triggered when a card's month is viewed
The system SHALL run monthly processing for the card and the viewed month when the user opens that card's plans screen or its charges screen for a month, using the month currently being viewed, and SHALL NOT process months later than the current calendar month.

#### Scenario: Opening the plans screen processes the current month
- **GIVEN** an active plan not yet processed for the current month
- **WHEN** the user opens the card's plans screen
- **THEN** the current month is processed once and the plan's remaining months are updated in the list

#### Scenario: Future months are not processed
- **GIVEN** the charges screen is showing a month after the current calendar month
- **WHEN** it loads
- **THEN** no plan is processed and nothing is written

#### Scenario: Processing failure is reported
- **GIVEN** processing fails
- **WHEN** the screen loads
- **THEN** a visible error is shown and the plans list still renders

### Requirement: Installments are attributed to the linked category
When a plan is processed for a month, the system SHALL add the installment due to `installmentsAmount` of the linked category's row in `monthlyBudgets/{YYYY-MM}/categories/{linkedCategoryId}` in the same transaction, recomputing that row's `remainingAmount` and flag. When that month has no budget or the budget has no row for the linked category, the statement and plan SHALL still be updated and the attribution SHALL be skipped; the budget SHALL NOT be created.

#### Scenario: Obligation attributed to the category
- **GIVEN** month "2026-12" with Electronics allocated 100000 and spent 0, and a plan of 50000 per month linked to Electronics
- **WHEN** processing runs for "2026-12"
- **THEN** the Electronics row has `installmentsAmount` 50000 and `remainingAmount` 50000

#### Scenario: Two plans, one category
- **GIVEN** two plans of 50000 and 20000 per month linked to the same category
- **WHEN** processing runs
- **THEN** the category's `installmentsAmount` is 70000

#### Scenario: Budget row missing
- **GIVEN** no budget for "2026-12", or a budget without the linked category
- **WHEN** processing runs
- **THEN** the statement and plan are updated and no budget document is created or changed

#### Scenario: Idempotent attribution
- **GIVEN** a plan already processed for "2026-12"
- **WHEN** processing runs again
- **THEN** `installmentsAmount` is not increased a second time
