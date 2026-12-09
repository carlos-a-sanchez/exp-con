# Story 10b: Installment Payment

## Why
Story 10 tracks 0% APR installment plans and reserves them against a category. Users also need to record the actual payment of an installment (paid in cash or by debit card) and have it consume the budget set aside for installments, without mixing it with regular spending (extends PRD FR-3.2.1).

## Scope
- Category flag: add `isInstallment: boolean` (default `false`) to Budget Categories (Story 02). The category form gets an "Installment category" switch.
- A category flagged `isInstallment` accepts only installment payments: it is hidden from the category pickers of the regular draft editor (Stories 07, 07b) and rejected for regular expense items.
- "Pay installment" button on the Expenses screen (Story 07c), next to the existing actions. It opens a dialog with: installment plan (active plans, Story 10), amount (defaults to the plan's `monthlyAmount`, integer cents), date, and payment method.
- Payment method is restricted to `CASH` or `DEBIT_CARD`. `CREDIT_CARD` is not offered and is rejected by the transaction and security rules.
- Confirming creates an APPROVED expense in one Firestore transaction: `source: "INSTALLMENT"`, `installmentPlanId`, a single item whose category is the budget category flagged `isInstallment` (the plan's linked category), and `paymentMethod`. The amount is deducted from that category's monthly budget in integer cents, reusing the Story 08 deduction logic.
- If the user has no category flagged `isInstallment`, or the plan's linked category is not flagged, the button is disabled/dialog blocks with a message pointing to the Category Catalog.
- Data model: `expenses.source` adds `"INSTALLMENT"`; `expenses.installmentPlanId` is optional.
- Installment payments appear on the Expenses screen with an "Installment" source chip and are read-only once created.

## Acceptance Criteria (Given/When/Then)
- Given the category form, when the user toggles "Installment category" and saves, then `isInstallment` is persisted and shown as a chip in the catalog.
- Given a category with `isInstallment: true`, when the user edits a regular draft item, then that category is not selectable; and given a regular expense item pointing to it, when approved, then the transaction fails with no budget change.
- Given the Expenses screen, then a "Pay installment" button is visible.
- Given an active plan of 500.00/month linked to an installment category, when the user pays it with CASH, then an APPROVED expense of 50000 cents is created and the category's spent amount increases by exactly 50000 in the plan's `monthKey`.
- Given the payment dialog, then only Cash and Debit Card are offered; given a CREDIT_CARD payload, then the transaction and rules reject it.
- Given a payment amount with decimals, then it is converted to integer cents with no floating-point drift.
- Given the transaction fails, then neither the expense nor the budget changes.
- Given no category is flagged as installment, then the user cannot submit a payment and sees guidance.
- Given another user, when they try to read or write the payment, then access is denied.

## Dependencies
02, 04, 07c, 08, 10.

---

## Tech Stack

### **Frontend: Vuetify 3 (Responsive Web UI)**
* `v-btn` on the Expenses toolbar; `v-dialog` (full-screen on xs/sm) with `v-select` (plan, payment method), `v-text-field` (amount), `v-switch` (category flag), `v-chip` (installment labels).

### **Backend: Firebase**
* Cloud Firestore transaction (client or callable) reusing the Story 08 deduction logic; owner-only security rules extended with `isInstallment` and payment-method validation.

- Tests: Vitest + Vue Test Utils for components and logic; Firebase Emulator Suite for rules and transaction tests.
- Runtime: `npm run dev` must start both frontend and backend concurrently.

## TDD Discipline (non-negotiable)
- Follow Red–Green–Refactor.
- For every behavior in the specs, write failing tests FIRST, then implement.
- Task lists must explicitly sequence: tests → implementation → refactor.
- Category eligibility and payment validation are pure functions with plain unit tests (no Firebase).
