# budget-templates Specification

## Purpose

Defines per-user budget templates: reusable named sets of category references with default amounts in integer cents, used to speed up monthly budget creation without ever affecting existing budgets.

## Requirements

### Requirement: Templates are stored per user as category references
The system SHALL store each template at `users/{uid}/budgetTemplates/{templateId}` with `name` and `categories`, an array of `{ categoryId, defaultAmount }`, and SHALL NOT store category name, icon or color in the template.

#### Scenario: Create a template
- **GIVEN** an authenticated user with active categories "Rent" and "Groceries"
- **WHEN** they create a template "Standard month" with Rent 1500000 cents and Groceries 450050 cents
- **THEN** a document exists under `users/{uid}/budgetTemplates` with `name` "Standard month" and `categories` containing exactly `{ categoryId: <Rent id>, defaultAmount: 1500000 }` and `{ categoryId: <Groceries id>, defaultAmount: 450050 }`
- **AND** the stored rows contain no `name`, `icon` or `color` fields

#### Scenario: Template appears in the list
- **GIVEN** a saved template
- **WHEN** the Templates screen renders
- **THEN** the template is listed with its name and number of categories

### Requirement: Amounts are integer cents
The system SHALL store every `defaultAmount` as a non-negative integer number of cents, SHALL convert user-entered decimal text to cents without floating-point arithmetic, and SHALL reject values it cannot represent exactly.

#### Scenario: Decimal input is converted exactly
- **GIVEN** the template form is open
- **WHEN** the user enters "1250.50" for a category
- **THEN** the saved `defaultAmount` is 125050

#### Scenario: Awkward decimals stay exact
- **GIVEN** the template form is open
- **WHEN** the user enters "0.10" and "0.20" for two categories
- **THEN** the saved amounts are 10 and 20 and the displayed template total is 30 cents ("0.30")

#### Scenario: Invalid amount is rejected
- **GIVEN** the template form is open
- **WHEN** the user enters an amount that is empty, negative, non-numeric, has more than two decimal places, or exceeds 9999999999 cents
- **THEN** the save is rejected with a visible validation message next to that amount and nothing is written

#### Scenario: Amounts are shown in currency format
- **GIVEN** a template with a `defaultAmount` of 450050
- **WHEN** it is displayed
- **THEN** the amount is shown as "4,500.50"

### Requirement: Template name and rows are validated
The system SHALL require a trimmed non-empty template name that is unique case-insensitively among the user's templates, SHALL require at least one category row, and SHALL NOT allow the same category twice in one template.

#### Scenario: Names are trimmed
- **GIVEN** an authenticated user creating a template
- **WHEN** they enter "  Holiday  "
- **THEN** the stored `name` is "Holiday"

#### Scenario: Invalid name
- **GIVEN** an authenticated user creating or renaming a template
- **WHEN** the name is empty, whitespace only, or equals (case-insensitively, after trimming) the name of another template
- **THEN** the save is rejected with a visible validation message and nothing is written

#### Scenario: Template needs a category
- **GIVEN** the template form with a valid name and no category rows
- **WHEN** the user saves
- **THEN** the save is rejected with a visible validation message and nothing is written

#### Scenario: Duplicate category in one template
- **GIVEN** the template form already contains the category "Rent"
- **WHEN** the user opens the category selector for a new row
- **THEN** "Rent" is not offered, so it cannot be added twice

### Requirement: Categories are chosen from the catalog
The system SHALL let the user add and remove category rows using the Category Catalog selector, offering active categories only, and SHALL show each row's category name, icon and color resolved from the shared category store.

#### Scenario: Add a category row
- **GIVEN** the template form is open and category "Transport" is active
- **WHEN** the user adds a row and selects "Transport"
- **THEN** a row for "Transport" with its icon and color and an amount field is shown

#### Scenario: Remove a category row
- **GIVEN** a template form with rows for "Rent" and "Groceries"
- **WHEN** the user removes the "Groceries" row and saves
- **THEN** the saved template contains only the "Rent" reference

#### Scenario: Renamed category shows the new name
- **GIVEN** a template referencing category "Food"
- **WHEN** the category is renamed to "Groceries"
- **THEN** the template displays "Groceries" without the template document having changed

### Requirement: Deactivated categories remain visible and flagged
The system SHALL keep displaying a category referenced by a template after that category is deactivated, resolving its name, icon and color, and SHALL flag it as inactive.

#### Scenario: View a template with an inactive category
- **GIVEN** a template referencing category "Gym" that has since been deactivated
- **WHEN** the user views or edits the template
- **THEN** the row still shows "Gym" with its icon and color and an "Inactive" indicator

#### Scenario: Inactive row can be kept or removed
- **GIVEN** a template form with an inactive category row
- **WHEN** the user saves without removing it
- **THEN** the row is saved unchanged
- **AND** the user can also remove the row or edit its amount

#### Scenario: Inactive category is not offered for new rows
- **GIVEN** a deactivated category "Gym"
- **WHEN** the user opens the category selector for a new row
- **THEN** "Gym" is not offered

#### Scenario: Unknown category reference
- **GIVEN** a template row whose `categoryId` does not resolve to any category
- **WHEN** the template is displayed
- **THEN** the row shows "Unknown category" and does not break the screen

### Requirement: Templates can be edited and deleted
The system SHALL let the user rename a template and change its category rows and amounts, and SHALL delete a template only after explicit confirmation.

#### Scenario: Edit amounts
- **GIVEN** a template with Rent 1500000 cents
- **WHEN** the user changes Rent to "16000.00" and saves
- **THEN** the template's `defaultAmount` for Rent is 1600000 and its `templateId` is unchanged

#### Scenario: Delete requires confirmation
- **GIVEN** an existing template
- **WHEN** the user chooses Delete and then cancels
- **THEN** the template still exists

#### Scenario: Confirmed delete
- **GIVEN** an existing template
- **WHEN** the user chooses Delete and confirms
- **THEN** the template document no longer exists and disappears from the list

#### Scenario: Cancel editing
- **GIVEN** the template form with unsaved changes
- **WHEN** the user cancels
- **THEN** nothing is written and the stored template is unchanged

### Requirement: Template changes never affect monthly budgets
The system SHALL treat templates as configuration only: creating, editing or deleting a template SHALL NOT read or write any monthly budget, expense, or credit card document.

#### Scenario: Editing a template leaves budgets unchanged
- **GIVEN** a monthly budget `2026-12` created earlier with category allocations
- **WHEN** the user edits the template's default amounts
- **THEN** the allocations, `totalAllocated`, `spentAmount` and flags of `2026-12` are unchanged

#### Scenario: Deleting a template leaves budgets unchanged
- **GIVEN** a monthly budget created from a template
- **WHEN** the template is deleted
- **THEN** the monthly budget and its categories are unchanged

#### Scenario: Expenses are unaffected
- **GIVEN** DRAFT and APPROVED expenses exist
- **WHEN** any template is created, edited or deleted
- **THEN** no expense, balance or card statement changes

### Requirement: Template data is shared through one cached real-time listener
The system SHALL load templates through a single `onSnapshot` listener bound to the signed-in user, SHALL reflect changes live, and SHALL release the listener and clear its data on sign-out.

#### Scenario: Single listener
- **GIVEN** a signed-in user
- **WHEN** several components read templates
- **THEN** only one listener on `users/{uid}/budgetTemplates` is open

#### Scenario: Live updates
- **GIVEN** the Templates screen is open
- **WHEN** a template changes in Firestore
- **THEN** the list updates without a reload

#### Scenario: Sign-out clears data
- **GIVEN** a signed-in user with loaded templates
- **WHEN** they sign out
- **THEN** the listener is closed and no template data remains in memory

#### Scenario: Listener failure
- **GIVEN** the listener reports an error
- **WHEN** the error is received
- **THEN** stale data is cleared and a visible error is shown

#### Scenario: Failed write is reported
- **GIVEN** a valid template form
- **WHEN** the write fails
- **THEN** a page-level error is shown and the list reflects the stored state

### Requirement: Templates management screen
The system SHALL provide a Templates screen with a list, an empty state, a create/edit form (dialog on mobile may be full-screen), and a delete confirmation, usable on mobile and desktop widths.

#### Scenario: Empty state
- **GIVEN** an authenticated user with no templates
- **WHEN** the Templates screen renders
- **THEN** an empty state with a prompt to create the first template is shown

#### Scenario: Form closes on valid save
- **GIVEN** a valid template form
- **WHEN** the user presses Save
- **THEN** the form closes immediately without waiting for server acknowledgement

#### Scenario: Narrow viewport
- **GIVEN** the Templates screen on an xs viewport
- **WHEN** the form lists several category rows
- **THEN** each row's selector, amount and remove action remain reachable without horizontal scrolling

### Requirement: Template data is owner-only
The system SHALL allow only the authenticated owner to read or write documents under `users/{uid}/budgetTemplates`.

#### Scenario: Owner access
- **GIVEN** user A is authenticated
- **WHEN** A reads and writes `users/A/budgetTemplates/t1`
- **THEN** the operations succeed

#### Scenario: Another user is denied
- **GIVEN** user B is authenticated
- **WHEN** B reads or writes `users/A/budgetTemplates/t1`
- **THEN** the operations are denied

#### Scenario: Unauthenticated access is denied
- **GIVEN** no authenticated user
- **WHEN** a client reads or writes `users/A/budgetTemplates/t1`
- **THEN** the operations are denied
