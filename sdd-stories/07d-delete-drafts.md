# Story 07d: Delete Drafts

## Why
Users can create DRAFT expenses (AI scans, manual entries) but cannot remove them. Abandoned empty manual drafts, failed or duplicate scans, and mistaken entries pile up in the Drafts list. Users need to discard a draft safely without affecting budgets or card balances (extends PRD FR-1.4, FR-1.7).

## Scope
- "Delete" action on the draft review screen (`/drafts/:id`) and on each row of the Drafts list (and of the Expenses screen from Story 07c, for DRAFT rows only).
- Confirmation dialog (`v-dialog`) before deleting, naming the merchant (or "(No merchant)") and total; Cancel by default.
- Deleting removes `users/{uid}/expenses/{id}` and nothing else. No budget, category or credit card statement document is read or written. A discarded draft never had any balance effect.
- Only DRAFT expenses can be deleted. APPROVED expenses never show a delete action and the data layer keeps denying their deletion (Story 08).
- Bulk action: "Delete empty drafts" on the Drafts list removes all drafts that have no items and no merchant, after confirmation. Optional extra: multi-select delete is out of scope.
- AI drafts: the receipt file in Storage at `users/{uid}/receipts/{receiptId}` is kept (it may be needed for reprocessing); only the expense document is removed. Orphaned receipt cleanup is out of scope.
- After deleting from the review screen, navigate to the Drafts list with a "Draft deleted." confirmation. Pending debounced edits are discarded, not flushed, and must not recreate the document.
- If the Scan Ticket success card points at the deleted draft, it is cleared.
- Delete failures show an error and keep the draft in place.
- No data model change. Existing rules already allow the owner to delete a non-APPROVED expense; add emulator tests to lock this in.

## Acceptance Criteria (Given/When/Then)
- Given a DRAFT, when the user chooses Delete and confirms, then the expense document is removed and it disappears from the Drafts list without a reload.
- Given the confirmation dialog, when the user cancels, then nothing is deleted.
- Given a draft with unsaved pending edits open in the review screen, when it is deleted, then the pending save is cancelled and the document is not recreated.
- Given a DRAFT in a month with a budget and card statement, when it is deleted, then all `monthlyBudgets` and `monthlyStatements` documents are unchanged.
- Given an APPROVED expense, then no delete action is shown anywhere, and a client delete attempt is denied by the security rules.
- Given three empty manual drafts and one draft with items, when the user confirms "Delete empty drafts", then only the three empty ones are removed.
- Given the Scan Ticket success card references the deleted draft, then the card is cleared.
- Given the delete write fails, then an error message is shown and the draft remains listed.
- Given another user, when they try to delete `users/{A}/expenses/{id}`, then access is denied.

## Dependencies
07, 07b, 08. Optional integration with 07c.

---

## Tech Stack

### **Frontend: Vuetify 3 (Responsive Web UI)**
* **Mobile (xs / sm):** delete icon in the review screen app bar and swipe-free list action menu (`v-menu` on each row); confirmation in a `v-dialog`.
* **Tablet & Desktop (md+):** delete button next to Approve in the review screen; row action icon in the Drafts list.
* **Key components:** `v-dialog`, `v-btn`, `v-menu`, `v-snackbar`, `v-alert`.

### **Backend: Firebase**
* Cloud Firestore `deleteDoc` from the client, protected by owner-only rules that deny deletion of APPROVED expenses.

- Tests: Vitest + Vue Test Utils for components and store logic; Firebase Emulator Suite for rules.
- Runtime: `npm run dev` must start both frontend and backend concurrently.

## TDD Discipline (non-negotiable)
- Follow Red–Green–Refactor.
- For every behavior in the specs, write failing tests FIRST, then implement.
- Task lists must explicitly sequence: tests → implementation → refactor.
- Selecting "empty" drafts for bulk deletion is a pure function with plain unit tests (no Firebase).
