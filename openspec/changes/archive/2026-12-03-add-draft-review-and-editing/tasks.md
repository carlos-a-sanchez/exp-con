# Tasks

## 1. Draft domain logic (pure unit tests, no Firebase)

- [x] 1.1 RED: write `src/domain/draft.test.ts` for `setItemAmount`/`recomputeTotal` (1250+749 → edit to 1010 gives 1759; 10+20 cents = 30; invalid `abc`, `-3`, `1.234` rejected) — spec "Edit amount updates total exactly", "Invalid amount"; run `npx vitest run src/domain/draft.test.ts` and confirm failure
- [x] 1.2 GREEN: implement `src/domain/draft.ts` amount/total functions using `parseCents`/`sumCents`; tests from 1.1 pass
- [x] 1.3 RED: tests for `setItemCategory`, `setItemDescription`, `addItem` (unique `itemId`), `removeItem`, and zero-item total of 0 — spec "Change item category", "Add and delete items", "Zero items"
- [x] 1.4 GREEN: implement those functions immutably; tests pass
- [x] 1.5 RED: tests for `setDate` (monthKey `2026-12` from `2026-12-01`, invalid dates rejected) and `setPaymentMethod` (non-credit clears `creditCardId`) — spec "Edit date changes month", "Switching away clears the card"
- [x] 1.6 GREEN: implement `setDate` and `setPaymentMethod`; tests pass
- [x] 1.7 RED: tests for `validateDraft`/`canApprove` covering no items, uncategorized item, zero amount, no payment method, Credit Card without card, archived category, and a fully valid draft — spec "Approval readiness"
- [x] 1.8 GREEN: implement `validateDraft`/`canApprove`; REFACTOR domain module (shared helpers, types from `shared/types.ts`) with all tests green

## 2. Service and store (unit tests with a fake service)

- [x] 2.1 Define `ExpenseDraftService` interface in `src/services/expenseDraftService.ts` (`subscribeDrafts`, `subscribeDraft`, `save`, `getImageUrl`); verified by `npx vue-tsc --noEmit`
- [x] 2.2 RED: write `src/stores/drafts.test.ts` with a fake service: list contains only DRAFTs newest first, empty state, open draft exposes working copy, edit updates total immediately and calls `save` with recomputed `totalAmount`, `status` stays `DRAFT`, not-found/APPROVED id yields `notFound` — spec "Draft list", "Unknown or foreign draft", "Drafts do not affect balances"
- [x] 2.3 GREEN: implement `src/stores/drafts.ts` (working copy, debounced save, flush on leave, ignore snapshot while save pending); tests pass
- [x] 2.4 Implement `src/services/firebaseExpenseDraftService.ts` (`where status == DRAFT`, `updateDoc` with `updatedAt`, `getDownloadURL`) with a unit test using mocked Firebase SDK functions asserting query and patch shape, following `firebaseReceiptService.test.ts`
- [x] 2.5 Wire the service in `src/main.ts` via `setExpenseDraftService`; no composite index needed (draft query is filtered only; newest-first sorting is done in the store); verified by `npm run build`
- [x] 2.6 REFACTOR store/service naming and error handling to match `receipts` store conventions; all tests green

## 3. UI components and views (Vitest + Vue Test Utils)

- [x] 3.1 RED: `src/views/DraftsView.test.ts` for list rows (merchant, date, formatted total, AI/Manual label), empty state, row click navigates — spec "Draft list"
- [x] 3.2 GREEN: implement `DraftsView.vue` with `v-list` and `v-empty-state`-style message; tests pass
- [x] 3.3 RED: `src/views/DraftReviewView.test.ts` for editing merchant/date/amount/category/description, add/delete item, field errors for invalid amount, live total text — spec "Draft field and item editing"
- [x] 3.4 GREEN: implement `DraftReviewView.vue` and `DraftItemCard.vue` using `CategorySelector`, `v-text-field`, thin component logic delegating to the store; tests pass
- [x] 3.5 RED: tests for payment method `v-btn-toggle`/`v-select`, `CreditCardSelector` shown only for Credit Card, Approve disabled without card, enabled for a valid draft, unmet-conditions list — spec "Payment method selection", "Approval readiness"
- [x] 3.6 GREEN: implement payment section and Approve button gated by `canApprove` with a no-op `onApprove` placeholder for Story 08; tests pass
- [x] 3.7 RED: layout tests mocking `useDisplay` — `md+` renders split pane with image, `xs` renders thumbnail opening a zoom `v-dialog`, `receiptImageUrl: null` renders no image pane/thumbnail — spec "Responsive review layout"
- [x] 3.8 GREEN: implement `ReceiptImagePane.vue` (image, zoom in/out/reset, fullscreen dialog on mobile, load-failure fallback link); tests pass
- [x] 3.9 RED then GREEN: `ScanTicketView.test.ts` asserts the success card has a "Review draft" link to `/drafts/:expenseId`; update `ScanTicketView.vue` — spec "Navigate from scan"
- [x] 3.10 Add routes `/drafts` and `/drafts/:expenseId` (primary navigation stays at four destinations; Drafts is reached from a button on Scan Ticket); update `router.test.ts`; tests pass
- [x] 3.11 REFACTOR: extract shared pieces, ensure components hold no business logic; run `npm run test` fully green

## 4. Firebase Emulator tests (separate from unit tests)

- [x] 4.1 RED/GREEN: add `rules-tests/drafts.rules.test.ts` — owner can read, update and delete own DRAFT; user B and unauthenticated clients are denied read and write of `users/{A}/expenses/{id}` — spec "Unauthorized access to drafts"; run `npm run test:emulator`
- [x] 4.2 Add an emulator test that a draft update (items, `totalAmount`, `paymentMethod`) leaves `monthlyBudgets/**` and `creditCards/**/monthlyStatements/**` documents untouched — spec "Drafts do not affect balances"

## 5. Verification

- [x] 5.1 Run `npm run test`, `npm run test:emulator`, `npx vue-tsc --noEmit` and `npm run build`; all pass
- [ ] 5.2 Manual check with `npm run dev`: scan (or seed) a draft, edit an amount and observe the exact total, switch payment methods, verify mobile (xs) zoom dialog and desktop split pane
