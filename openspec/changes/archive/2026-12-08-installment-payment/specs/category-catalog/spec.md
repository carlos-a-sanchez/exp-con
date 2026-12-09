## ADDED Requirements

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
