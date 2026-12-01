# Story 08: Expense Approval Transaction

## Why
Approval commits a draft to the ledger atomically (PRD FR-1.7, FR-2.3, FR-3.3, section 5).

## Scope
- `approveExpense` using Firestore `runTransaction`:
  1. Set `expenses/{id}.status = "APPROVED"` and `approvedAt`; lock further edits.
  2. For each item, increment `spentAmount`, recompute `remainingAmount` and `flag` on `monthlyBudgets/{monthKey}/categories/{categoryId}`.
  3. Update `monthlyBudgets/{monthKey}` aggregates (`totalSpent`, `statusFlag`).
  4. If `CREDIT_CARD`, increment `creditCards/{cardId}/monthlyStatements/{monthKey}.currentRevolvingCharges` (and `totalStatementBalance`).
- Expense stores `creditCardId` and `monthKey`; drill-down list of a card's itemized charges.
- Error handling when the monthly budget or category document is missing.

## Acceptance Criteria (Given/When/Then)
- Given a draft with items in two categories, when approved, then each category's `spentAmount` increases by its items' sum and totals update atomically.
- Given a credit-card draft, when approved, then the card's `currentRevolvingCharges` increases by the receipt total.
- Given cash or debit payment, when approved, then no card statement changes.
- Given a transaction failure, when approving, then no partial writes persist.
- Given an APPROVED expense, when attempting to edit or re-approve, then the action is rejected.

## Dependencies
04, 05, 07.

---





## Tech Stack

### **4.1 Frontend: Vuetify 3 (Responsive Web UI)**

* **Responsive Breakpoints & Adaptive Layout:**  
  * **Mobile (xs / sm):** Bottom navigation bar (v-bottom-navigation) for quick thumb access to *Dashboard*, *Scan Ticket (FAB)*, *Cards*, and *Budgets*. Receipt review uses a stacked layout with a collapsible/zoomable image drawer (v-bottom-sheet or v-dialog) above editable item cards.  
  * **Tablet & Desktop (md / lg / xl):** Persistent collapsible navigation drawer (v-navigation-drawer), multi-column dashboard grid (v-row / v-col), side-by-side split-pane receipt image viewer and line-item editor, and dense data tables (v-data-table) for card ledger drill-downs.  
* **Key Vuetify Components:** v-card, v-chip (RAG status flags), v-progress-linear (budget burn bars), v-data-table / v-list, v-select / v-autocomplete (category & payment method assignment), and v-file-input with capture="environment" for direct mobile camera invocation.

### **4.2 Backend & AI Pipeline: Firebase Ecosystem**

* **Firebase Authentication:** Email/Password and Google Sign-In to isolate user data via security rules.  
* **Cloud Storage for Firebase:** Stores raw uploaded receipt images under users/{uid}/receipts/{receiptId}.  
* **Cloud Functions \+ Gemini API (Firebase AI Logic / Vertex AI):**  
  * Triggered on receipt upload or callable via HTTPS function for synchronous UX feedback and "Try Again" retries.  
  * Passes the receipt image \+ the user's active list of Budget Categories to Gemini using **Structured Outputs (JSON Schema)** to guarantee deterministic line-item extraction and category ID mapping.  
* **Cloud Firestore (Real-Time Sync):** Uses onSnapshot listeners so dashboard RAG flags, category balances, and credit card totals update immediately upon draft approval.

- Tests: Playright + Vitest + Supertest for API tests
- Runtime: `npm run dev` must start both frontend and backend concurrently.


## TDD Discipline (non-negotiable)
- Follow Red–Green–Refactor.
- For every behavior in the specs, write failing tests FIRST, then implement.
- Task lists must explicitly sequence: tests → implementation → refactor.
