## Context

See proposal.md - Why. Today: `approveExpense` (`src/services/firebaseExpenseApprovalService.ts`, pure part in `src/domain/approval.ts`) deducts per item category in a transaction and touches card statements only for CREDIT_CARD. Plans live at `creditCards/{cardId}/installmentPlans` (no collection-group listener yet; `installmentPlanService.subscribe` is per card). `recomputeCategory` treats `spentAmount + installmentsAmount` as committed. Rules (`firestore.rules`) validate approved expenses via `validApproved`; everything else under the user is owner-only. `ExpenseSource` is `'AI' | 'MANUAL'`.

## Goals / Non-Goals

**Goals:** pure, Firebase-free validation and computation for payments; reuse of the existing deduction maths; no change to Story 10 plan scheduling.

**Non-Goals:** preventing multiple payments for the same plan/month, advancing `remainingMonths` on payment, paying by credit card, editing or reversing a payment, Cloud Functions.

## Decisions

1. **Client-side transaction, not a Cloud Function.** A new `InstallmentPaymentService.pay(uid, input)` runs `runTransaction` like `approveExpense`. Consistent with the existing pattern and emulator-testable. Alternative (callable) rejected: no server-only secret or cross-user need.

2. **Pure domain module `src/domain/installmentPayment.ts`.**
   - `isEligibleInstallmentCategory(category)` / `isRegularCategory`: `isInstallment === true`.
   - `validateInstallmentPayment(raw)`: parses the amount with `parseCents`, validates plan, date (`YYYY-MM-DD`), method in `CASH | DEBIT_CARD`; returns field errors.
   - `defaultPaymentAmount(plan)` = `installmentDue(plan)` (existing helper, handles the final-installment remainder).
   - `computeInstallmentPayment(input, budget, row)` returns the new expense document, updated row and budget. It reuses `recomputeCategory` and `ragFlag`. Throws `ApprovalError`-style codes (`BUDGET_MISSING`, `CATEGORY_MISSING`, `PLAN_INACTIVE`, `CATEGORY_NOT_INSTALLMENT`).

3. **Month of the payment = `monthKey` of the payment date.** Plans have no month of their own; the story's "plan's monthKey" is read as the month the payment is recorded in. The budget row for that month and the plan's linked category must exist; the budget is never created.

4. **Release the reservation as it is consumed.** `recomputeCategory` counts `spent + installmentsAmount`, so adding spend without releasing the reservation would count one obligation twice. The payment sets `installmentsAmount = max(0, installmentsAmount - amount)` and then recomputes, so committed stays the same for an exact payment. Alternative (leave reservation) rejected: double counts; alternative (store a per-plan reservation) rejected as out of scope.

5. **Expense shape.** `source: 'INSTALLMENT'`, `status: 'APPROVED'`, `approvedAt`/`createdAt` server timestamps, `creditCardId: null`, `receiptImageUrl: null`, `merchant` = plan description, one item `{ description: plan description, quantity: 1, unitAmount: amount, amount, categoryId, aiConfidence: 1 }`, plus `installmentPlanId`. The plan's card id is read for the plan lookup only and is not stored on the expense. Types: `ExpenseSource` += `'INSTALLMENT'`; `Expense.installmentPlanId?: string`; `Category.isInstallment?: boolean`.

6. **Regular-path guard in approval.** `computeApproval` gains a `categoryFlags` input (or the service passes the loaded category docs); items pointing to an `isInstallment` category throw a new `ApprovalError` code `INSTALLMENT_CATEGORY`. The approval transaction additionally reads the category documents for its item categories (extra reads, same transaction). The draft editor excludes flagged categories via a new `CategorySelector` filter prop (default shows all), set by the draft/manual editors only; Budgets keep the default. The plan form passes `installmentOnly` so it lists only flagged categories (the current value is still displayed when already linked), with a hint linking to Categories when none are flagged.

7. **Plan listing for the dialog.** The dialog needs active plans across cards. Reuse per-card `installmentPlanService.subscribe` through a small store that subscribes for each active card, avoiding a collection-group query and its index/rules wildcard. Alternative (collection-group `installmentPlans` query) rejected: requires an index and a `{path=**}` rules rule.

8. **Security rules.** Extend `validApproved` / create rule: when `source == 'INSTALLMENT'` then `status == 'APPROVED'`, `paymentMethod in ['CASH','DEBIT_CARD']`, `installmentPlanId is string`, and `creditCardId == null`. Category eligibility is enforced in the transaction, not in rules (rules cannot see the budget row); the plan/category cross-check stays client-side. No new collections, no index changes.

9. **Dashboard credit card balances.** A presentational `CreditCardBalances` component reuses the existing `cardStatements` store (`load(cardIds, month)`, `balanceOf`, `installmentsOf`) and the credit cards store; no new Firestore reads, rules or indexes. It is a single `v-expansion-panel`, collapsed by default (no persisted state), with the total in the always-visible header. Totals use `sumCents`. The store listener is stopped when the section unmounts.
10. **Presentation refinements.** `percentSpent` (uncapped, floored, `spentAmount` only) lives in `domain/dashboard.ts` beside `burnPercent`, which still drives the bar using spent plus installments. Dashboard cards reuse `sortBudgetCategories`. Back arrows call `router.back()` when `history.state.back` exists and otherwise push a fixed route (Dashboard or drafts list).

## Risks / Trade-offs

- [Payment made before that month's plan processing, so `installmentsAmount` is 0 when released, and processing later adds the reservation again] -> release floors at 0; the Expenses/plans screens process the current month on open, which normally precedes a payment. Documented limitation; a follow-up could track paid installments per plan-month.
- [Duplicate payments of the same installment] -> not prevented (non-goal); the user sees each payment in the list.
- [Client-side enforcement only for category eligibility] -> single owner-only user model; transaction check plus tests; rules cover payment method and source.
- [Extra category reads on every approval] -> small, bounded by distinct item categories.

- [Percentage spent ignores installment reservations while the bar includes them, so the two can differ] -> Accepted; the label states "Spent" and the bar tooltip/aria-label stays "used".

## Migration Plan

Additive only: no backfill (`isInstallment` missing = false). Deploy rules together with the client. Rollback: revert the client and rules; INSTALLMENT expenses already created stay valid APPROVED documents.
