# Story 10: 0% APR Installment Plans (Meses Sin Intereses)

## Why
Installment obligations must be tracked per card and reserved against budget categories (PRD FR-3.2.1).

## Scope
- Subcollection `creditCards/{cardId}/installmentPlans/{planId}` with `{ description, totalAmount, monthlyAmount, remainingMonths, linkedCategoryId, active }`.
- CRUD UI per card; link each plan to a category from the Category Catalog.
- Monthly processing that computes `totalInstallmentsDue` into the card's `monthlyStatements/{YYYY-MM}` and decrements `remainingMonths`; plan becomes inactive at 0.
- Installment amount reflected against the linked category in the monthly budget.

## Acceptance Criteria (Given/When/Then)
- Given a plan of 12 x 500.00, when creating it, then `monthlyAmount` is 50000 cents and `remainingMonths` is 12.
- Given an active plan, when a new month's statement is generated, then `totalInstallmentsDue` includes its monthly amount.
- Given `remainingMonths` reaches 0, then the plan is set inactive and no longer counted.
- Given a plan linked to a category, when viewing the budget, then the installment obligation is attributed to that category.

## Dependencies
02, 04, 05.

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
