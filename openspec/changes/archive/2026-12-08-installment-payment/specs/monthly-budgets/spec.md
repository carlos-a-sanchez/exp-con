## ADDED Requirements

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
