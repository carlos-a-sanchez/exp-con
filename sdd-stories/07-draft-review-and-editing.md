# Story 07: Draft Review and Editing UI

## Why
Human-in-the-loop review ensures no unapproved AI data pollutes the ledger (PRD FR-1.5).

## Scope
- Responsive review screen: side-by-side split pane on md+; stacked layout with zoomable image `v-bottom-sheet`/`v-dialog` on mobile.
- Edit item description and amount, add and delete items, reassign category per item, edit merchant/date.
- Payment method selection: Cash, Debit Card, Credit Card (requires choosing a card from the catalog).
- Live total recalculation using integer cents; draft list view.

## Acceptance Criteria (Given/When/Then)
- Given a draft, when the user edits an item amount, then the draft total updates immediately and exactly (no floating-point drift).
- Given payment method Credit Card, when no card is chosen, then Approve is disabled.
- Given an item, when the category is changed, then the new `categoryId` is persisted on the draft only.
- Given mobile viewport, when opening the review, then the receipt image is available in a zoomable drawer above the item cards.

## Dependencies
02, 05, 06.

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
