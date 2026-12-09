# Story 06: Receipt Upload and AI Extraction

## Why
Eliminates manual entry via multimodal AI extraction into a draft (PRD FR-1.1 to FR-1.4, FR-1.6).

## Scope
- `v-file-input` with `capture="environment"` for mobile camera; image/PDF upload on desktop.
- Upload to Cloud Storage at `users/{uid}/receipts/{receiptId}`.
- Callable Cloud Function using Gemini (Firebase AI Logic / Vertex AI) with Structured Output (JSON Schema): merchant, date, total, line items (description, quantity, unit/total price) and `categoryId` mapped from the user's active categories, plus `aiConfidence`.
- Persist result as `expenses/{expenseId}` with `status: "DRAFT"` and `source: "AI"` (manual drafts use `"MANUAL"`, see Story 07b); drafts never affect budgets or card balances.
- "Try Again" re-extraction; `v-skeleton-loader` while processing; friendly retry on blurry/unreadable receipts.

## Acceptance Criteria (Given/When/Then)
- Given a receipt image, when uploaded, then a DRAFT expense with `source: "AI"` is created with itemized lines each mapped to an existing `categoryId`.
- Given a DRAFT, when budgets and card statements are read, then they are unchanged.
- Given an unreadable receipt, when extraction fails, then the user sees a retry prompt and no partial draft is committed.
- Given an existing draft, when "Try Again" is clicked, then items are re-extracted and replace the previous AI output.
- Given the model returns an unknown `categoryId`, when validating, then the item is left uncategorized for user review.

## Dependencies
01, 02.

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
