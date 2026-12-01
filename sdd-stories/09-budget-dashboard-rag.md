# Story 09: Budget Dashboard and RAG Indicators

## Why
Real-time visibility into category burn rates (PRD FR-2.4).

## Scope
- Dashboard for the selected month with category cards/rows: Allocated, Utilized, Available/Overspent, `v-progress-linear` burn bar, `v-chip` RAG flag.
- Thresholds: Green < 75%, Yellow 75-99%, Red >= 100%; single shared flag calculation utility.
- Global summary banner: total allocated, spent, available/overspent, overall flag.
- `onSnapshot` real-time updates; multi-column grid on desktop, single column on mobile.

## Acceptance Criteria (Given/When/Then)
- Given spent 74% / 75% / 100% of allocation, when rendered, then flags are Green / Yellow / Red respectively.
- Given an expense approval, when it completes, then the dashboard updates without a page refresh.
- Given overspent categories, when rendered, then the available value is shown as an overspent amount.
- Given zero allocation, when computing the flag, then no division-by-zero occurs.

## Dependencies
04, 08.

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
