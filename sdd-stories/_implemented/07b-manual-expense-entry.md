# Story 07b: Manual Expense Entry

## Why
Some expenses have no usable receipt: cash purchases without a ticket, blurry photos, AI extraction failures, or one-off spends such as tips. Users need a way to capture them without the AI path, using the same human-in-the-loop draft and approval flow (extends PRD FR-1.4, FR-1.5, FR-1.7).

## Scope
- "Manual expense" action next to Scan Ticket (FAB / menu on mobile, button on md+) that creates an empty DRAFT expense: `source: "MANUAL"`, `receiptImageUrl: null`, today's date, no items.
- Reuse the Story 07 draft editor for merchant, date, items, categories and payment method; hide the receipt image pane when there is no image.
- No "Try Again" action on manual drafts.
- Data model: add `source: "AI" | "MANUAL"` to `expenses` (existing AI drafts are `"AI"`); `receiptImageUrl` becomes nullable.
- Approval reuses the Story 08 `approveExpense` transaction unchanged.
- Security rules (Story 12): an APPROVED expense still requires a valid `paymentMethod` and non-empty `items`, regardless of `source`.
- Manual drafts appear in the same draft list as AI drafts, labelled as manual.

## Acceptance Criteria (Given/When/Then)
- Given the user chooses Manual expense, when the draft opens, then it is saved as DRAFT with `source: "MANUAL"`, `receiptImageUrl: null`, zero items, and Approve is disabled.
- Given a manual draft, when it is open, then no image pane is shown and no "Try Again" action is available.
- Given a manual draft with at least one item with a category, and a payment method selected, when the user approves it, then the Story 08 transaction runs and deducts each item from its category exactly in integer cents.
- Given a manual draft paid by Credit Card with no card chosen, then Approve is disabled.
- Given a manual draft that is not approved, then no budget or credit card balance changes.
- Given a manual draft, when an item amount is entered, then the draft total updates immediately with no floating-point drift.
- Given an APPROVED expense with zero items, when written to Firestore, then the security rules reject it.
- Given another user, when they try to read or write the manual draft, then access is denied.

## Dependencies
02, 05, 07, 08.

---

## Tech Stack

### **4.1 Frontend: Vuetify 3 (Responsive Web UI)**

* **Responsive Breakpoints & Adaptive Layout:**  
  * **Mobile (xs / sm):** Bottom navigation bar (v-bottom-navigation) for quick thumb access to *Dashboard*, *Scan Ticket (FAB)*, *Cards*, and *Budgets*. Receipt review uses a stacked layout with a collapsible/zoomable image drawer (v-bottom-sheet or v-dialog) above editable item cards.  
  * **Tablet & Desktop (md / lg / xl):** Persistent collapsible navigation drawer (v-navigation-drawer), multi-column dashboard grid (v-row / v-col), side-by-side split-pane receipt image viewer and line-item editor, and dense data tables (v-data-table) for card ledger drill-downs.  
* **Key Vuetify Components:** v-card, v-chip (RAG status flags), v-progress-linear (budget burn bars), v-data-table / v-list, v-select / v-autocomplete (category & payment method assignment), and v-file-input with capture="environment" for direct mobile camera invocation.

### **4.2 Backend & AI Pipeline: Firebase Ecosystem**

* **Firebase Authentication:** Email/Password and Google Sign-In to isolate user data via security rules.  
* **Cloud Firestore (Real-Time Sync):** Uses onSnapshot listeners so dashboard RAG flags, category balances, and credit card totals update immediately upon draft approval.

- Tests: Vitest + Vue Test Utils for components and logic; Firebase Emulator Suite for rules and transaction tests.
- Runtime: `npm run dev` must start both frontend and backend concurrently.

## TDD Discipline (non-negotiable)
- Follow Red–Green–Refactor.
- For every behavior in the specs, write failing tests FIRST, then implement.
- Task lists must explicitly sequence: tests → implementation → refactor.
