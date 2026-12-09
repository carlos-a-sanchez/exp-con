# Story 01: Project Scaffold and Authentication

## Why
Foundation for every other story: a runnable Vue 3 + Vuetify 3 app wired to Firebase, with per-user data isolation.

## Scope
- Vite + Vue 3 + TypeScript + Vuetify 3 app; Vue Router; Pinia.
- Firebase SDK init (Auth, Firestore, Storage, Functions); emulators for local dev.
- Email/Password and Google Sign-In; sign-out; route guards for unauthenticated users.
- Responsive app shell: `v-bottom-navigation` (xs/sm) with Dashboard, Scan Ticket (FAB), Cards, Budgets; `v-navigation-drawer` (md+).
- Deployment config for Vercel.
- `npm run dev` starts frontend and emulators/functions concurrently.

## Acceptance Criteria (Given/When/Then)
- Given an unauthenticated user, when opening any app route, then they are redirected to the login page.
- Given valid credentials or a Google account, when signing in, then the user lands on the Dashboard and their `uid` scopes all data paths.
- Given a mobile viewport, when the app shell renders, then bottom navigation is shown; given desktop, then the navigation drawer is shown.

## Dependencies
None.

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
