# Story 12: Security Rules and Non-Functional Hardening

## Why
Owner-only access and data integrity (PRD section 6).

## Scope
- Firestore rules: `request.auth.uid == userId` on all subcollections; validation that APPROVED expenses have a valid `paymentMethod` and non-empty `items`, for both `source: "AI"` and `source: "MANUAL"` expenses (`receiptImageUrl` may be null for manual ones); credit card expenses require `creditCardId`.
- Storage rules limiting `users/{uid}/receipts/**` to the owner, with size/content-type limits.
- Rules unit tests using the Firebase emulator.
- Money utilities verified for integer-cent arithmetic; end-to-end Playwright flow: scan, review, approve, dashboard updates.

## Acceptance Criteria (Given/When/Then)
- Given user A, when reading or writing user B's documents or receipts, then the request is denied.
- Given an APPROVED expense write with empty items or invalid payment method, regardless of `source`, then it is rejected.
- Given an APPROVED manual expense with `receiptImageUrl: null`, items and a valid payment method, then it is accepted.
- Given a receipt split into several items, when summing, then totals match exactly with no floating-point drift.

## Dependencies
01-11.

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
