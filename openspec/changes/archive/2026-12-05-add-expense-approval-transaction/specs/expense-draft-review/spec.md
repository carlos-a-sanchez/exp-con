## MODIFIED Requirements

### Requirement: Approval readiness
The review screen SHALL show an Approve button that is enabled only when the draft has at least one item, every item has a non-empty description, an amount greater than 0 cents and a `categoryId`, `merchant` and `date` are valid, a `paymentMethod` is chosen, and `creditCardId` is set when the method is Credit Card. Activating an enabled Approve button SHALL approve the expense as defined by the `expense-approval` capability. Until then the draft SHALL NOT affect budget or card balances.

#### Scenario: Incomplete draft cannot be approved
- **GIVEN** a draft with an uncategorized item or no payment method
- **WHEN** the screen is shown
- **THEN** Approve is disabled and the unmet conditions are indicated

#### Scenario: Complete draft can be approved
- **GIVEN** a draft with categorized items, a payment method, and a card if Credit Card
- **WHEN** the screen is shown
- **THEN** Approve is enabled and activating it approves the expense per `expense-approval`

#### Scenario: Zero items
- **GIVEN** a draft whose items were all deleted
- **WHEN** the screen is shown
- **THEN** Approve is disabled and `totalAmount` is 0
