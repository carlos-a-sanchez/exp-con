# Story 11: Credit Card Statements and Budget Coverage

## Why
Shows total liability per card and whether budgeted funds cover it (PRD FR-3.2, FR-3.3, FR-3.4).

## Scope
- `monthlyStatements/{YYYY-MM}`: `{ previousRevolvingBalance, currentRevolvingCharges, totalInstallmentsDue, totalStatementBalance }`; manual or carried-over previous balance.
- Card detail view: three liability components, statement total, drill-down `v-data-table` of itemized charges for the month.
- Budget Coverage View: total statement liability per card versus available balance in linked categories, with coverage status.

## Acceptance Criteria (Given/When/Then)
- Given previous balance, installments, and current charges, when computing, then `totalStatementBalance` equals their sum in cents.
- Given a card, when opening a month, then the itemized approved expenses for that card and cycle are listed and sum to `currentRevolvingCharges`.
- Given linked-category available funds lower than the statement liability, when viewing coverage, then a shortfall is shown.

## Dependencies
08, 10.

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
