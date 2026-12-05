# Story 07c: Expenses Screen

## Why
Users can create and approve expenses but cannot browse them: the Drafts list shows only DRAFTs, and approved expenses are visible only as budget totals or a single card's charges. A single Expenses screen lets users review everything they have recorded, approved or still pending (extends PRD FR-1.4, FR-1.7).

## Scope
- New "Expenses" destination (route `/expenses`) listing the user's expenses, real-time, newest first by `date` then `createdAt`. Reachable from the primary navigation (bottom nav on xs/sm, drawer on md+).
- Status filter with options **Approved**, **Draft** and **All**, defaulting to **Approved**.
- Additional filters: month (`monthKey`, defaults to all months), payment method, and source (AI / Manual).
- Each row shows merchant (placeholder "(No merchant)" when blank), date, `totalAmount` formatted from integer cents, a status chip (Approved / Draft), and a source chip (AI / Manual). Credit card expenses also show the card name.
- Selecting a DRAFT row opens its review screen (`/drafts/:id`). Selecting an APPROVED row opens a read-only detail view showing items with category, amount, payment method, and card; no edit, approve or delete actions.
- Responsive: `v-list` on xs/sm, `v-data-table` on md+. Empty state per filter and a visible total of the filtered rows (integer cents, no floating point).
- Existing Drafts screen remains; it stays the draft-review entry point from Scan Ticket.
- Read-only: no data model changes. Reads `users/{uid}/expenses`; may add a Firestore index for `monthKey` + `status` queries if needed (migration note in the change).
- Category name, icon and color are resolved from the cached categories store, never copied.

## Acceptance Criteria (Given/When/Then)
- Given the user opens Expenses, when it loads, then only APPROVED expenses are listed and the status filter shows Approved.
- Given the user selects Draft, then only DRAFT expenses are listed; given All, then both are listed with a status chip each.
- Given a month filter of `2026-12`, then only expenses with `monthKey: "2026-12"` are listed and the footer total equals their exact sum in cents.
- Given a manual draft with no merchant, then its row shows "(No merchant)".
- Given the user taps a DRAFT row, then its review screen opens; given an APPROVED row, then a read-only detail view opens with no edit, approve or delete action.
- Given a filter that matches nothing, then an empty-state message is shown.
- Given an expense is approved while the screen is open, then it moves from the Draft list to the Approved list without a reload.
- Given another user, when they try to read `users/{A}/expenses`, then access is denied.
- Given an xs viewport, then the list layout is used; given md+, then the data table layout is used.

## Dependencies
02, 07, 07b, 08.

---

## Tech Stack

### **Frontend: Vuetify 3 (Responsive Web UI)**
* **Mobile (xs / sm):** `v-list` with `v-chip` status and source labels; filters in a `v-bottom-sheet` or collapsible `v-expansion-panels`.
* **Tablet & Desktop (md+):** `v-data-table` with filter toolbar (`v-btn-toggle` for status, `v-select` for month, payment method and source).
* **Key components:** `v-list`, `v-data-table`, `v-chip`, `v-btn-toggle`, `v-select`, `v-dialog` or detail route for the read-only approved view.

### **Backend: Firebase**
* Cloud Firestore `onSnapshot` listener on `users/{uid}/expenses`; owner-only security rules (unchanged).

- Tests: Vitest + Vue Test Utils for components and filter logic; Firebase Emulator Suite for rules.
- Runtime: `npm run dev` must start both frontend and backend concurrently.

## TDD Discipline (non-negotiable)
- Follow Red–Green–Refactor.
- For every behavior in the specs, write failing tests FIRST, then implement.
- Task lists must explicitly sequence: tests → implementation → refactor.
- Filtering and total calculation are pure functions with plain unit tests (no Firebase).
