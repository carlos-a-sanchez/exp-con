# Spec Delta

## ADDED Requirements

### Requirement: Approved expense data validity
The data layer SHALL reject any write that leaves an expense with `status: "APPROVED"` unless it has `paymentMethod` equal to `"CASH"`, `"DEBIT_CARD"` or `"CREDIT_CARD"` and a non-empty `items` list, regardless of `source`.

#### Scenario: Approved with zero items rejected
- **GIVEN** an owner writing an expense with `status: "APPROVED"` and `items: []`
- **WHEN** the write is committed
- **THEN** it is denied

#### Scenario: Approved without payment method rejected
- **GIVEN** a DRAFT with `paymentMethod: null`
- **WHEN** the owner updates it to `status: "APPROVED"`
- **THEN** it is denied

#### Scenario: Valid approval allowed
- **GIVEN** a DRAFT (AI or MANUAL) with items and a valid payment method
- **WHEN** the approval transaction sets `status: "APPROVED"`
- **THEN** the write is allowed

#### Scenario: Unauthorized approved write
- **GIVEN** user B or an unauthenticated client
- **WHEN** they create or update an expense under `users/{A}/expenses` with `status: "APPROVED"`
- **THEN** the operation is denied
