## ADDED Requirements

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
