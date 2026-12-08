# Spec Delta

## ADDED Requirements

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
