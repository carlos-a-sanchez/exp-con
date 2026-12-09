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
The system SHALL show on the Budgets screen a list of the user's months ordered newest first, each with allocated, spent and remaining amounts and a status flag, SHALL update live as months change, and SHALL provide an add-budget action offering template, clone and blank modes, plus shortcuts to manage templates and manage categories. Selecting a month SHALL open its detail editor. The screen SHALL be usable on mobile and desktop widths.

#### Scenario: Empty state
- **GIVEN** a user with no months
- **WHEN** the Budgets screen renders
- **THEN** an empty state with an add-budget action is shown

#### Scenario: List months
- **GIVEN** months 2026-10, 2026-11 and 2026-12 where 2026-12 has `totalAllocated` 1950050 and `totalSpent` 0 (integer cents)
- **WHEN** the Budgets screen renders
- **THEN** three rows are listed in the order 2026-12, 2026-11, 2026-10
- **AND** the 2026-12 row shows allocated "19,500.50", spent "0.00", remaining "19,500.50" and its status flag

#### Scenario: Select a month
- **GIVEN** months 2026-11 and 2026-12
- **WHEN** the user selects the 2026-11 row
- **THEN** the detail editor for 2026-11 opens with its category rows and totals, with amounts formatted like "4,500.50"

#### Scenario: Add a budget from the list
- **GIVEN** the Budgets list
- **WHEN** the user chooses add budget and creates 2026-12 from a template
- **THEN** the month appears in the list without a reload

#### Scenario: Manage shortcuts
- **GIVEN** the Budgets list
- **WHEN** the user chooses "Manage templates" or "Manage categories"
- **THEN** the templates screen or the categories screen opens respectively

#### Scenario: Renamed or deactivated category
- **GIVEN** a month referencing a category that is later renamed or deactivated
- **WHEN** the month detail is displayed
- **THEN** the new name is shown without the month documents changing, and a deactivated category shows an "Inactive" indicator

#### Scenario: Loading failure
- **GIVEN** the months listener fails
- **WHEN** the screen renders
- **THEN** a visible error message is shown and no stale months are displayed

#### Scenario: Responsive layout
- **GIVEN** an xs viewport, and separately an md or wider viewport
- **WHEN** the Budgets list renders
- **THEN** a list layout is used on xs and a data table layout on md and wider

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

### Requirement: Month detail editor route
The system SHALL expose the per-category editor for a month at `/budgets/:month`, offering the existing allocation edit, add category and remove category actions, with navigation back to the list. An unknown month SHALL show a not-found message with a link back to the list.

#### Scenario: Edit an allocation from the detail
- **GIVEN** the detail of 2026-12 with Groceries allocated 450050
- **WHEN** the user saves 5000.00 for Groceries
- **THEN** `allocatedAmount` is 500000 cents, `remainingAmount` and `totalAllocated` are recomputed, and the list shows the new totals on return

#### Scenario: Unknown month
- **GIVEN** no month "2027-01"
- **WHEN** the user opens `/budgets/2027-01`
- **THEN** a not-found message with a link back to the Budgets list is shown and nothing is written

### Requirement: Delete a month
The system SHALL let the user delete a month after an explicit confirmation naming the month, removing the month document and all its `categories` subdocuments. The system SHALL block deletion when the month's `totalSpent` is greater than 0 or any APPROVED expense has that `monthKey`, and SHALL NOT delete or alter any expense. DRAFT expenses SHALL NOT block deletion.

#### Scenario: Delete a month without spending
- **GIVEN** month 2026-12 with `totalSpent` 0 and no APPROVED expense for "2026-12"
- **WHEN** the user confirms deletion of 2026-12
- **THEN** the month document and its category subdocuments no longer exist and the row disappears from the list

#### Scenario: Cancel deletion
- **GIVEN** the delete confirmation for 2026-12
- **WHEN** the user cancels
- **THEN** nothing is removed

#### Scenario: Month with spending is blocked
- **GIVEN** month 2026-11 with `totalSpent` 200000
- **WHEN** the user tries to delete it
- **THEN** a visible message explains that a month with spending cannot be deleted and nothing is removed

#### Scenario: Month referenced by approved expenses is blocked
- **GIVEN** month 2026-10 with `totalSpent` 0 and an APPROVED expense with `monthKey` "2026-10"
- **WHEN** the user tries to delete it
- **THEN** deletion is rejected with a visible message and the month and the expense are unchanged

#### Scenario: Drafts do not block deletion
- **GIVEN** month 2026-12 with `totalSpent` 0 and only DRAFT expenses for "2026-12"
- **WHEN** the user confirms deletion
- **THEN** the month is deleted and the DRAFT expenses are unchanged

#### Scenario: Unauthorized delete
- **GIVEN** an authenticated user B, and separately an unauthenticated client
- **WHEN** either attempts to delete `users/A/monthlyBudgets/2026-12` or its `categories`
- **THEN** every operation is denied

### Requirement: Month detail lists categories alphabetically
The system SHALL display the categories of a month in the detail at `/budgets/:month` sorted ascending by resolved category name, ignoring case and accents, breaking ties by category id. Categories whose name cannot be resolved SHALL be listed last, ordered by id. Editing an allocation SHALL NOT change row order. The order is presentation only and SHALL NOT be persisted.

#### Scenario: Sorted by name
- **WHEN** the user opens the detail of a month with categories "Transport", "Groceries" and "Dining"
- **THEN** the rows appear as Dining, Groceries, Transport

#### Scenario: Case-insensitive
- **WHEN** a month has categories "apple" and "Banana"
- **THEN** "apple" is listed before "Banana"

#### Scenario: Accent-insensitive with deterministic ties
- **WHEN** a month has categories "Fruit", "Éclair" and "Eggs"
- **THEN** "Éclair" and "Eggs" are listed before "Fruit", and equal base names are ordered by category id

#### Scenario: Added category appears in position
- **WHEN** the user adds category "Bills" to the month
- **THEN** it appears at its alphabetical position without a reload

#### Scenario: Renamed category moves
- **WHEN** a category is renamed in the catalog
- **THEN** the detail reflects its new alphabetical position

#### Scenario: Editing an allocation keeps the order
- **WHEN** the user saves a new allocation amount for a category
- **THEN** the order of the rows does not change

#### Scenario: Unresolved category last
- **WHEN** a month contains a category id missing from the categories store
- **THEN** that row is listed after all resolved categories

#### Scenario: No writes
- **WHEN** the detail is displayed sorted
- **THEN** no Firestore write occurs and monthly budget documents are unchanged

### Requirement: Category rows carry installment obligations
The system SHALL support an optional integer-cents field `installmentsAmount` on `monthlyBudgets/{YYYY-MM}/categories/{categoryId}`, treated as 0 when absent, holding the 0% APR installment obligations attributed to that category for the month. Installments SHALL count as committed money: `remainingAmount` SHALL equal `allocatedAmount - spentAmount - installmentsAmount`, and the row's RAG flag SHALL be computed from `spentAmount + installmentsAmount` against `allocatedAmount` using the same thresholds. `spentAmount` and the month's `totalSpent` SHALL continue to include only APPROVED expenses. Every operation that recomputes a category row (allocation edit, expense approval, installment processing) SHALL preserve `installmentsAmount`.

#### Scenario: Installment reduces remaining
- **GIVEN** a category allocated 100000 with spent 20000 and `installmentsAmount` 50000
- **WHEN** the row is displayed or recomputed
- **THEN** `remainingAmount` is 30000 and `spentAmount` is still 20000

#### Scenario: Installments push the flag
- **GIVEN** a category allocated 100000 with spent 30000 and `installmentsAmount` 50000
- **WHEN** the row is recomputed
- **THEN** committed is 80000 (80%) and the flag is YELLOW

#### Scenario: Obligation exceeding the allocation turns RED
- **GIVEN** a category allocated 40000 with spent 0
- **WHEN** installments of 50000 are attributed to it
- **THEN** `remainingAmount` is -10000 and the flag is RED

#### Scenario: Legacy rows without the field
- **GIVEN** a row with no `installmentsAmount`
- **WHEN** it is displayed or recomputed
- **THEN** it behaves exactly as with `installmentsAmount` 0

#### Scenario: Approval preserves installments
- **GIVEN** a category with `installmentsAmount` 50000
- **WHEN** an expense with an item in that category is approved
- **THEN** `installmentsAmount` is still 50000 and `remainingAmount` accounts for both spent and installments

#### Scenario: Allocation edit preserves installments
- **GIVEN** a category with `installmentsAmount` 50000
- **WHEN** the user saves a new allocation
- **THEN** `installmentsAmount` is unchanged and `remainingAmount` and the flag are recomputed with it

#### Scenario: Installments are visible in the month detail
- **GIVEN** a month detail with a category whose `installmentsAmount` is 50000
- **WHEN** the detail renders
- **THEN** that row shows an "Installments" amount of "500.00" and the category's remaining includes it

#### Scenario: Row with installments cannot be removed
- **GIVEN** a category with `spentAmount` 0 and `installmentsAmount` above 0
- **WHEN** the user tries to remove it from the month
- **THEN** removal is rejected with a visible message and nothing is written

### Requirement: Month detail shows the percentage spent
The system SHALL show the percentage of the allocation that has been spent next to the spent amount of each category row and of the month summary, computed from `spentAmount` (installment reservations excluded) as the whole number of percent rounded down. An overspent row SHALL show more than 100%, and a row or month with zero allocation SHALL show 100% when anything is spent and 0% otherwise.

#### Scenario: Percentage per category
- **GIVEN** a category allocated 400000 cents with `spentAmount` 93750 and `installmentsAmount` 93750
- **WHEN** the month detail renders
- **THEN** the row shows "Spent 937.50 (23%)"

#### Scenario: Month percentage
- **GIVEN** a month with `totalAllocated` 400000 and `totalSpent` 93750
- **WHEN** the month detail renders
- **THEN** the summary shows "Spent 937.50 (23%)"

#### Scenario: Overspent and zero allocation
- **GIVEN** a row with allocation 10000 and spent 15000, and a row with allocation 0 and spent 1
- **WHEN** the month detail renders
- **THEN** the first shows 150% and the second 100%
