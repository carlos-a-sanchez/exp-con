## ADDED Requirements

### Requirement: Regular expenses cannot use installment categories
The system SHALL reject approval of any regular (non-INSTALLMENT) expense that has an item whose category has `isInstallment` true, and the rejection SHALL change no budget, statement or expense document.

#### Scenario: Approval blocked
- **GIVEN** a DRAFT whose item points to a category flagged `isInstallment`
- **WHEN** the user approves it
- **THEN** the transaction fails with a message naming the category, the expense stays DRAFT and no budget changes

#### Scenario: Unflagged categories approve normally
- **GIVEN** a DRAFT whose items use only unflagged categories
- **WHEN** it is approved
- **THEN** approval behaves as before

#### Scenario: Readiness feedback
- **GIVEN** a draft item pointing to a flagged category
- **WHEN** the review screen renders
- **THEN** approval is disabled with a message asking to choose another category
