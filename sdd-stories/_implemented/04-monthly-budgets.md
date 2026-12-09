# Story 04: Monthly Budgets (Create, Template, Clone)

## Why
Each calendar month is an isolated budget instance (PRD FR-2.1, FR-2.2).

## Scope
- Documents `users/{userId}/monthlyBudgets/{YYYY-MM}` with `{ month, totalAllocated, totalSpent, statusFlag }` and subcollection `categories/{categoryId}` with `{ categoryId, allocatedAmount, spentAmount, remainingAmount, flag }`.
- Initialize a month from a Budget Template, by cloning any historical month (allocations only; spent reset to 0), or blank.
- Edit allocated amounts per category; recompute `totalAllocated` and `remainingAmount`.
- Budgets list/selector UI by month.

## Acceptance Criteria (Given/When/Then)
- Given a template, when creating month 2026-12 from it, then a category subdocument exists per template category with `spentAmount = 0`.
- Given a historical month, when cloning to a new month, then allocations are copied and spent amounts are zero.
- Given an existing month, when attempting to create it again, then the action is rejected with a clear message.
- Given an edited allocation, when saved, then `remainingAmount` and `totalAllocated` are recalculated.

## Dependencies
01, 02, 03.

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
