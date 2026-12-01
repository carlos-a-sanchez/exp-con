## ADDED Requirements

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
