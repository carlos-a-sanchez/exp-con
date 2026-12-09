## Context

The app has a credit card catalog (`creditCards`, with `monthlyStatements/{YYYY-MM}` already holding `totalInstallmentsDue`, currently always 0), monthly budgets with per-category rows, and `approveExpense` (client `runTransaction`, `src/services/firebaseExpenseApprovalService.ts`) which increments `currentRevolvingCharges` and `totalStatementBalance`. Layering follows service interface + `firebase*Service` + Pinia store + thin view (see `creditCardService`, `stores/creditCards.ts`, `CardsView.vue`). Pure logic lives in `src/domain/*` with unit tests; rules tests live in `rules-tests/` and run against the emulator. `functions/` only hosts the receipt extraction callable. The existing wildcard rule `users/{userId}/{collectionId}/{rest=**}` already grants owner-only access to new subcollections. Motivation: see proposal.

## Goals / Non-Goals

**Goals:** plan CRUD per card; exact-cents installment schedule; idempotent monthly processing into the statement; installment attribution to the linked category's budget row; additive, backwards-compatible schema.

**Non-Goals:** full statement drill-down and coverage analysis (story 11); dashboard changes beyond what reads the category row; scheduled/cron processing; processing of multiple missed months in one run; creating budgets automatically; interest or late-fee modeling.

## Decisions

1. **Processing runs client-side in a Firestore transaction, triggered on view.** No scheduler exists in the project, `approveExpense` already sets the precedent of client transactions, and the emulator tests can cover it without new Functions infrastructure. Trade-off: processing only happens when the user opens the plans or charges screen. It is safe because it is idempotent per `(plan, month)` via `lastProcessedMonth`. A scheduled Cloud Function can later call the same pure domain logic without a contract change.
2. **Idempotency key is `lastProcessedMonth` on the plan** (`YYYY-MM`, null initially). A plan is due for month M iff `active` and (`lastProcessedMonth` is null or `< M`, lexicographic compare). Only the requested month is processed (no catch-up); months skipped by the user are not backfilled. Future months (greater than the current calendar month) are never processed.
3. **Exact cents schedule.** `monthlyAmount = floor(totalAmount / totalMonths)`; the last installment is `totalAmount - monthlyAmount * (totalMonths - 1)`. `totalMonths` is stored (additive field) so the final amount is derivable when `remainingMonths === 1`. Months are limited to 2..60; the total must be at least `totalMonths` cents.
4. **Immutability after processing.** Once `lastProcessedMonth` is set, only `description` and `linkedCategoryId` are editable. This avoids rewriting already-posted statement amounts. Changing `linkedCategoryId` after processing affects future months only (past `installmentsAmount` values are not moved). Delete = `active: false` after confirmation, matching the card/category soft-delete convention. Archiving does not reverse posted amounts.
5. **Budget attribution via a new optional `installmentsAmount` on category rows** rather than adding to `spentAmount`, because `spentAmount`/`totalSpent` are defined as APPROVED expense totals (a domain invariant) and approvals recompute from them. `recomputeCategory` becomes: `remainingAmount = allocated - spent - (installments ?? 0)`, `flag = ragFlag(spent + installments, allocated)`. The month-level `totalSpent` / `statusFlag` are left unchanged (documented limitation; the dashboard/story 11 can derive an obligations total from rows). Rows missing the field are treated as 0, so existing data and `computeApproval` tests keep passing; `computeApproval` and allocation edits spread the existing row, so the field is preserved.
6. **Missing budget/row skips attribution only.** The statement is the source of debt truth; the budget is optional context. Processing never creates budgets.
7. **Reuse existing components**: `CategorySelector` for the linked category, `ConfirmDeleteDialog` for archive, card store `resolve`, and the categories store for display names (never copied into plans).

### Client vs transaction split

| Concern | Where |
| --- | --- |
| Plan validation, cents math, due-amount, `isDue`, apply-to-statement, apply-to-category | Pure functions in `src/domain/installments.ts` (no Firebase) |
| Plan CRUD and listener | `installmentPlanService` + `firebaseInstallmentPlanService` + Pinia store |
| Monthly processing transaction (reads plans, statement, budget rows; writes all) | `firebaseInstallmentProcessingService` using `runTransaction`, calling the pure functions |
| Triggering | Views call `store.process(cardId, monthKey)` on mount / month change |

### Transaction shape

Query `installmentPlans` where `active == true` outside the transaction to get plan ids, then inside `runTransaction`: re-read each plan, the statement, the monthly budget doc (existence) and the linked category rows (each read before any write). Re-check `isDue` on the fresh reads (this makes concurrent sessions idempotent). Compute results with the pure functions; then `tx.set` the statement (only if at least one plan was due), `tx.update` each plan, `tx.update` each affected category row. If nothing is due, write nothing.

### Firestore schema and rules

- New: `users/{uid}/creditCards/{cardId}/installmentPlans/{planId}` = `{ description, totalAmount, totalMonths, monthlyAmount, remainingMonths, linkedCategoryId, active, lastProcessedMonth, createdAt }` (add `totalMonths`, `lastProcessedMonth`, `createdAt` to the shared type as per the data-model additive fields).
- New optional field `installmentsAmount` on category rows. `MonthlyBudgetCategory` gains `installmentsAmount?: number`.
- Indexes: the plans query is a single-field equality on `active`; no composite index required.
- Rules: no change needed (existing owner-only wildcard). Add emulator rules tests for owner allow, other user/unauthenticated deny on the plans subcollection, and for the processing transaction writes.
- Migration note: nothing to backfill; absent fields read as 0 / empty.

### Risks and trade-offs

- Processing on view means statements can lag until the user opens the card; mitigated by idempotency and a future scheduled trigger.
- Category RAG now reflects commitments, which changes flags visible on the dashboard once plans exist. Intended per Story 10 ("reserved against budget categories"); worth verifying with the product owner.
- Two sessions racing is handled by the transaction re-check.

## Migration Plan

Deploy client only (no rules or function changes). Existing users see no change until they create a plan. Rollback: revert client; extra fields are ignored by older code. Optionally reset `totalInstallmentsDue` and `installmentsAmount` with a one-off script.

## Open Questions

- Should a catch-up run process every missed month for a plan (currently: only the viewed month)?
- Should month-level `totalSpent`/`statusFlag` eventually include installments (currently: no)?
