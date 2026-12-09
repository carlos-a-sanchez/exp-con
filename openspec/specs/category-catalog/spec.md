# category-catalog Specification

## Purpose

Defines the per-user Budget Category catalog: how categories are created, edited and soft-deleted, how their display data is shared app-wide through a single cached listener, and how they are selected, so every other feature can reference categories by `categoryId` alone.

## Requirements

### Requirement: Categories are stored per user
The system SHALL store each Budget Category at `users/{uid}/categories/{categoryId}` with the fields `name`, `icon`, `color`, `active` and `createdAt`, and SHALL NOT store category display data in any other document.

#### Scenario: Create a category
- **GIVEN** an authenticated user with no categories
- **WHEN** they create a category named "Groceries" with an icon and a color
- **THEN** a document exists under `users/{uid}/categories` with `name` "Groceries", the chosen `icon` and `color`, `active` true and a `createdAt` timestamp
- **AND** the category appears in the category selector

#### Scenario: Name validation
- **GIVEN** an authenticated user creating or renaming a category
- **WHEN** the name is empty, whitespace only, or equals (case-insensitively, after trimming) the name of another active category
- **THEN** the save is rejected with a visible validation message and nothing is written

#### Scenario: Names are trimmed
- **GIVEN** an authenticated user creating a category
- **WHEN** they enter "  Rent  "
- **THEN** the stored `name` is "Rent"

### Requirement: Colors are identifiable without color perception
The system SHALL offer category colors from a preset palette where every color has a text name, SHALL show the name of the currently selected color as text in the category form, and SHALL show the color name alongside each category in the Categories list.

#### Scenario: Selected color name is shown
- **GIVEN** the category form is open
- **WHEN** the user picks a color swatch
- **THEN** the swatch is marked selected and the color's name is shown as text below the swatches

#### Scenario: Color name in the list
- **GIVEN** a category with the color Teal
- **WHEN** the Categories list renders
- **THEN** the category shows "Teal" as secondary text

#### Scenario: All options are reachable
- **GIVEN** the category form on a narrow viewport
- **WHEN** the icon and color options exceed one row
- **THEN** they wrap onto additional rows so every option can be selected

### Requirement: Categories can be edited
The system SHALL let the user rename a category and change its icon and color without changing its `categoryId` or `createdAt`.

#### Scenario: Rename a category
- **GIVEN** an existing category "Food"
- **WHEN** the user renames it to "Dining"
- **THEN** the same document now has `name` "Dining" and unchanged `categoryId` and `createdAt`

#### Scenario: Renames and recolors apply retroactively
- **GIVEN** a category referenced by a past monthly budget or expense by `categoryId`
- **WHEN** the category is renamed or its color changed
- **THEN** every view that resolves that `categoryId` shows the new name and color, and no other document is modified

### Requirement: Categories are soft-deleted
The system SHALL deactivate a category by setting `active` to false instead of deleting its document, SHALL hide inactive categories from selectors, and SHALL keep resolving inactive categories by `categoryId`.

#### Scenario: Delete a category in use
- **GIVEN** a category referenced by existing budgets or expenses
- **WHEN** the user deletes it and confirms
- **THEN** its document remains with `active` false
- **AND** it no longer appears in any category selector
- **AND** resolving its `categoryId` still returns its name, icon and color

#### Scenario: Inactive category is not offered
- **GIVEN** a category with `active` false
- **WHEN** the user opens a category selector
- **THEN** the category is not listed

#### Scenario: Reuse of an inactive name
- **GIVEN** an inactive category named "Food"
- **WHEN** the user creates a new category named "Food"
- **THEN** the new category is created with a new `categoryId` and the inactive one is unchanged

### Requirement: Category data is shared through one cached real-time listener
The system SHALL provide a single shared category store, fed by one real-time listener on the user's categories, that exposes all categories, the active categories, and a lookup of display data by `categoryId`.

#### Scenario: Single listener
- **GIVEN** several components using the category store at the same time
- **WHEN** they render
- **THEN** only one listener on `users/{uid}/categories` is open

#### Scenario: Live updates
- **GIVEN** a category is created, edited or deactivated
- **WHEN** the change is committed
- **THEN** all consumers of the store reflect it without a reload

#### Scenario: Resolve by id
- **GIVEN** a loaded store
- **WHEN** display data is requested for a known `categoryId`, active or inactive
- **THEN** the category's name, icon and color are returned

#### Scenario: Unknown id
- **GIVEN** a loaded store
- **WHEN** display data is requested for a `categoryId` that does not exist
- **THEN** a neutral fallback (placeholder name "Unknown category") is returned and no error is thrown

#### Scenario: Sign-out clears data
- **GIVEN** a signed-in user with loaded categories
- **WHEN** they sign out
- **THEN** the listener is closed and the store is emptied, so the next user never sees them

#### Scenario: Listener failure
- **GIVEN** the listener reports an error
- **WHEN** the store receives it
- **THEN** the Categories screen shows an error message and no stale data is presented as current

### Requirement: Category selector lists active categories only
The system SHALL provide a reusable searchable category selector that lists only active categories, shows each category's icon and color, and yields the selected `categoryId`.

#### Scenario: Select a category
- **GIVEN** active categories "Food" and "Rent"
- **WHEN** the user opens the selector, searches "Re" and picks "Rent"
- **THEN** the selector's value is Rent's `categoryId`

#### Scenario: Previously selected inactive category
- **GIVEN** the selector's current value is the `categoryId` of a category that has since been deactivated
- **WHEN** the selector renders
- **THEN** the current value is still displayed by name, but the category is not offered as a new choice

### Requirement: Categories management screen
The system SHALL provide an authenticated Categories screen listing the user's active categories with actions to create, edit and delete, and SHALL show an empty state when there are none.

#### Scenario: Empty state
- **GIVEN** an authenticated user with no active categories
- **WHEN** they open the Categories screen
- **THEN** an empty state with a create action is shown

#### Scenario: Dialogs close on confirm
- **GIVEN** the create/edit dialog or the delete confirmation is open and the input is valid
- **WHEN** the user presses Save or Delete
- **THEN** the dialog closes immediately without waiting for the server to acknowledge the write
- **AND** the change appears in the list through the real-time listener

#### Scenario: Failed write is reported
- **GIVEN** a dialog was closed after Save or Delete
- **WHEN** the write fails
- **THEN** an error message is shown on the Categories screen

#### Scenario: Delete requires confirmation
- **GIVEN** the Categories screen
- **WHEN** the user chooses delete on a category
- **THEN** a confirmation is shown and the category is deactivated only after confirming

### Requirement: Category data is owner-only
The system SHALL allow only the authenticated owner to read or write `users/{uid}/categories`.

#### Scenario: Owner access
- **GIVEN** an authenticated user
- **WHEN** they read or write their own categories
- **THEN** the operation succeeds

#### Scenario: Another user is denied
- **GIVEN** user A's categories exist
- **WHEN** user B reads or writes `users/A/categories/*`
- **THEN** the operation is denied

#### Scenario: Unauthenticated access is denied
- **GIVEN** an unauthenticated client
- **WHEN** it reads or writes any `users/{uid}/categories/*` document
- **THEN** the operation is denied

### Requirement: Categories can be flagged as installment categories
The system SHALL store an optional boolean `isInstallment` on each category, treating a missing value as false, SHALL offer an "Installment category" switch in the category create/edit form (default off), and SHALL show an "Installment" chip on flagged categories in the Categories list.

#### Scenario: Flag a category
- **GIVEN** the category form is open
- **WHEN** the user turns on "Installment category" and saves
- **THEN** the category document has `isInstallment` true and the Categories list shows an "Installment" chip

#### Scenario: Default is off
- **WHEN** a category is created without touching the switch
- **THEN** `isInstallment` is false

#### Scenario: Legacy category
- **GIVEN** a category document without `isInstallment`
- **WHEN** it is loaded
- **THEN** it behaves as `isInstallment` false and no document is modified

#### Scenario: Unflagging
- **GIVEN** a flagged category
- **WHEN** the user turns the switch off and saves
- **THEN** `isInstallment` is false and the chip disappears

### Requirement: Installment categories are excluded from regular category pickers
The system SHALL NOT offer categories with `isInstallment` true in the category selector used to edit regular DRAFT items (AI and manual), while still displaying such a category by name when it is already the selected value.

#### Scenario: Hidden from the draft editor
- **GIVEN** active categories "Food" and a flagged "Installments"
- **WHEN** the user opens the category selector of a regular draft item
- **THEN** only "Food" is offered

#### Scenario: Still shown when already selected
- **GIVEN** a draft item whose current category is flagged `isInstallment`
- **WHEN** the item renders
- **THEN** the category is displayed by name but cannot be chosen for other items

#### Scenario: Budgets are unaffected
- **WHEN** the user adds categories to a budget
- **THEN** flagged categories remain selectable

### Requirement: Installment plans can only link installment categories
The system SHALL offer only categories with `isInstallment` true in the category selector of the installment plan form, while still displaying an already-linked category by name when editing a plan. When no active category is flagged, the plan form SHALL show guidance pointing to the Categories screen.

#### Scenario: Plan form lists installment categories only
- **GIVEN** active categories "Food" and a flagged "MSI Payment"
- **WHEN** the user opens the plan form category selector
- **THEN** only "MSI Payment" is offered

#### Scenario: No installment categories
- **GIVEN** no active category is flagged
- **WHEN** the user opens the plan form
- **THEN** guidance linking to the Categories screen is shown

#### Scenario: Existing plan linked to an unflagged category
- **GIVEN** a plan linked to a category that is not flagged
- **WHEN** the user edits the plan
- **THEN** the current category is displayed by name but is not offered as a new choice, and paying that plan remains blocked per `installment-payments`
