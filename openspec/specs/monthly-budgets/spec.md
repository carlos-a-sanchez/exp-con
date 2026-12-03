# monthly-budgets Specification

## Purpose

Defines per-user monthly budgets: one isolated budget per calendar month (`YYYY-MM`) holding per-category allocations in integer cents, created from a template, by cloning another month, or blank, and edited with exactly recomputed totals.

## Requirements

### Requirement: Monthly budgets are stored per user and per month
The system SHALL store each month at `users/{uid}/monthlyBudgets/{YYYY-MM}` with `month`, `totalAllocated`, `totalSpent` and `statusFlag`, and one subdocument per category at `categories/{categoryId}` whose document ID equals `categoryId`, with `categoryId`, `allocatedAmount`, `spentAmount`, `remainingAmount` and `flag`. All amounts SHALL be integer cents. The system SHALL NOT store category name, icon or color in these documents.

#### Scenario: Month document shape
- **GIVEN** an authenticated user creating month "2026-12" with Rent 1500000 and Groceries 450050
- **WHEN** creation completes
- **THEN** `users/{uid}/monthlyBudgets/2026-12` has `month` "2026-12", `totalAllocated` 1950050, `totalSpent` 0 and `statusFlag` "GREEN"
- **AND** `categories/{Rent id}` has `allocatedAmount` 1500000, `spentAmount` 0, `remainingAmount` 1500000, `flag` "GREEN"
- **AND** the stored documents contain no `name`, `icon` or `color` fields

#### Scenario: Invalid month key is rejected
- **GIVEN** the create-month form
- **WHEN** the month is not of the form YYYY-MM with month 01 to 12 (for example "2026-13" or "26-1")
- **THEN** creation is rejected with a visible validation message and nothing is written

### Requirement: Create a month from a template
The system SHALL let the user create a month from any of their budget templates, producing one category subdocument per template category with `allocatedAmount` equal to the template `defaultAmount`, `spentAmount` 0 and `remainingAmount` equal to `allocatedAmount`.

#### Scenario: Create from template
- **GIVEN** a template with Rent 1500000 and Groceries 450050 and no month "2026-12"
- **WHEN** the user creates month 2026-12 from that template
- **THEN** a category subdocument exists for each template category with `spentAmount` 0
- **AND** `totalAllocated` is 1950050 and `totalSpent` is 0

#### Scenario: Later template edits do not change the month
- **GIVEN** month 2026-12 created from a template
- **WHEN** the template is later edited or deleted
- **THEN** month 2026-12 is unchanged

#### Scenario: Template referencing an inactive category
- **GIVEN** a template that references a category since deactivated
- **WHEN** a month is created from it
- **THEN** the inactive category is still copied and later displayed with an "Inactive" indicator

### Requirement: Create a month by cloning a historical month
The system SHALL let the user clone any existing month into a new month, copying each category's `allocatedAmount` and resetting `spentAmount` to 0, `remainingAmount` to `allocatedAmount`, `flag` to "GREEN", and the month's `totalSpent` to 0 and `statusFlag` to "GREEN".

#### Scenario: Clone resets spending
- **GIVEN** month 2026-11 with Rent allocated 1500000 and spent 1500000, and Groceries allocated 450050 and spent 200000
- **WHEN** the user clones 2026-11 into 2026-12
- **THEN** 2026-12 has Rent and Groceries with the same `allocatedAmount` values and `spentAmount` 0
- **AND** `totalAllocated` is 1950050 and `totalSpent` is 0
- **AND** month 2026-11 is unchanged

#### Scenario: Clone source must exist
- **GIVEN** no month "2026-05"
- **WHEN** a clone from "2026-05" is attempted
- **THEN** it is rejected with a visible message and nothing is written

### Requirement: Create a blank month
The system SHALL let the user create a month with no categories, with `totalAllocated` 0, `totalSpent` 0 and `statusFlag` "GREEN", and SHALL let the user add categories and allocations to it afterwards.

#### Scenario: Blank month
- **GIVEN** no month "2027-01"
- **WHEN** the user creates 2027-01 as blank
- **THEN** the month document exists with `totalAllocated` 0 and has no category subdocuments

### Requirement: A month cannot be created twice
The system SHALL reject creating a month whose key already exists, for every creation mode, with a clear message, and SHALL NOT modify the existing month. The check and write SHALL be atomic.

#### Scenario: Duplicate month
- **GIVEN** an existing month 2026-12 with spending
- **WHEN** the user attempts to create 2026-12 from a template, by cloning, or blank
- **THEN** the action is rejected with a message stating that the month already exists
- **AND** month 2026-12 and its categories are unchanged

#### Scenario: Concurrent creation
- **GIVEN** two sessions creating month 2026-12 at the same time
- **WHEN** both submit
- **THEN** exactly one succeeds and the other is rejected as already existing

### Requirement: Month creation is all-or-nothing
The system SHALL write a month document and all its category subdocuments atomically so that a failure leaves no partial month.

#### Scenario: Failure leaves nothing behind
- **GIVEN** a month creation that fails while writing
- **WHEN** the failure is reported
- **THEN** neither the month document nor any category subdocument exists and the user sees an error message

### Requirement: Edit category allocations
The system SHALL let the user change a category's `allocatedAmount` in a month, validating the amount as a non-negative integer number of cents converted from decimal text without floating-point arithmetic, and SHALL recompute that category's `remainingAmount` and `flag` and the month's `totalAllocated` and `statusFlag` in the same atomic write. The system SHALL also let the user add a category from the active catalog (once per month) and remove a category with `spentAmount` 0.

#### Scenario: Edited allocation recalculates
- **GIVEN** month 2026-12 where Groceries has allocated 450050 and spent 100000
- **WHEN** the user saves Groceries allocated "5000.00"
- **THEN** Groceries has `allocatedAmount` 500000 and `remainingAmount` 400000
- **AND** `totalAllocated` equals the exact sum of all category `allocatedAmount` values

#### Scenario: Over-allocation spending turns RED
- **GIVEN** a category with spent 100000
- **WHEN** the allocation is lowered to 90000
- **THEN** `remainingAmount` is -10000 and `flag` is "RED"

#### Scenario: Invalid allocation rejected
- **GIVEN** the allocation editor
- **WHEN** the amount is empty, negative, non-numeric, has more than two decimals, or exceeds 9999999999 cents
- **THEN** the save is rejected with a visible message next to the amount and nothing is written

#### Scenario: Add or remove a category
- **GIVEN** an existing month
- **WHEN** the user adds an active category not yet in the month with an amount, or removes a category with `spentAmount` 0
- **THEN** the subdocument is created or deleted and `totalAllocated` is recomputed
- **AND** a category already in the month, or one with `spentAmount` above 0, cannot be added again or removed

### Requirement: RAG flags
The system SHALL compute each category `flag` and the month `statusFlag` from spent versus allocated: "GREEN" below 75%, "YELLOW" from 75% to below 100%, "RED" at 100% or more, using integer arithmetic. A zero allocation with zero spent is "GREEN" and a zero allocation with spent above zero is "RED". The month `statusFlag` SHALL use `totalSpent` versus `totalAllocated`.

#### Scenario: Threshold boundaries
- **GIVEN** allocated 10000 cents
- **WHEN** spent is 7499, 7500, 9999, 10000
- **THEN** the flags are "GREEN", "YELLOW", "YELLOW", "RED" respectively

#### Scenario: Draft expenses do not count
- **GIVEN** DRAFT expenses exist for a month
- **WHEN** budgets are created or edited
- **THEN** `spentAmount` and `totalSpent` are unaffected by those drafts

### Requirement: Budgets list and month selector
The system SHALL show on the Budgets screen the user's months in a selector ordered newest first, each with its totals and status flag, SHALL update live as months change, and SHALL show the selected month's categories with name, icon and color resolved from the shared category store, allocated, spent, remaining, and a flag. The screen SHALL provide a create-month action offering template, clone and blank modes, and SHALL be usable on mobile and desktop widths.

#### Scenario: Empty state
- **GIVEN** a user with no months
- **WHEN** the Budgets screen renders
- **THEN** an empty state with a create-month action is shown

#### Scenario: Select a month
- **GIVEN** months 2026-11 and 2026-12
- **WHEN** the user selects 2026-11
- **THEN** its category rows and totals are shown, with amounts formatted like "4,500.50"

#### Scenario: Renamed or deactivated category
- **GIVEN** a month referencing a category that is later renamed or deactivated
- **WHEN** the month is displayed
- **THEN** the new name is shown without the month documents changing, and a deactivated category shows an "Inactive" indicator

#### Scenario: Loading failure
- **GIVEN** the months listener fails
- **WHEN** the screen renders
- **THEN** a visible error message is shown and no stale months are displayed

### Requirement: Monthly budget data is owner-only
The system SHALL allow only the authenticated owner to read or write `users/{uid}/monthlyBudgets` and its `categories` subcollection.

#### Scenario: Owner access
- **GIVEN** an authenticated user A
- **WHEN** A reads and writes `users/A/monthlyBudgets/2026-12` and `users/A/monthlyBudgets/2026-12/categories/{categoryId}`
- **THEN** the operations succeed

#### Scenario: Unauthorized access
- **GIVEN** an authenticated user B, and separately an unauthenticated client
- **WHEN** either reads or writes `users/A/monthlyBudgets/2026-12` or its `categories`
- **THEN** every operation is denied
