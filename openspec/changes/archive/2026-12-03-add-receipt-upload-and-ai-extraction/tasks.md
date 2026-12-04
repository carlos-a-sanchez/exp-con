# Tasks

## 1. Shared types and pure extraction logic (unit tests, no Firebase)

- [x] 1.1 Decide the Gemini SDK and model id (Firebase AI Logic server SDK vs `@google-cloud/vertexai`), add it to `functions/package.json` via `npm --prefix functions install`, and record the choice as a config constant; no behavior yet
- [x] 1.2 Write failing tests in `shared/receipt.test.ts` (or `src/shared-receipt.test.ts` following `src/shared-type.test.ts`) for cents conversion: "12.50" -> 1250, 7.49 + 12.50 sums to 1999, negative/NaN/3-decimals rejected; covers "Itemized draft created"; verify they fail
- [x] 1.3 Write failing tests for `normalizeExtraction`: valid input builds items and recomputed `totalAmount`; `readable: false`, empty items, missing `items`, negative amount and invalid date (`2025-02-30`) return `UNREADABLE`; unknown `categoryId` becomes `null`; `aiConfidence` 1.4 -> 1 and -0.2 -> 0; `monthKey` derived from date; archived/unknown category ids rejected; covers "Unknown category", "Schema-invalid output", "Confidence clamped", "Itemized draft created"; verify they fail
- [x] 1.4 Add `ExpenseStatus`, `ExpenseSource`, `PaymentMethod`, `ExpenseItem`, `Expense` to `shared/types.ts` and implement `shared/receipt.ts` (`receiptJsonSchema`, cents helper, `normalizeExtraction`); verify 1.2 and 1.3 pass
- [x] 1.5 Write a test asserting `receiptJsonSchema` requires merchant, date, items (description, quantity, unitAmount, amount, categoryId, aiConfidence) and `readable`; covers "Request construction"; implement any missing schema fields; verify green
- [x] 1.6 Refactor shared helpers; run `npm run test -- shared src/shared` and `npx vue-tsc --noEmit`

## 2. Client file validation, service interface and store (unit tests with a fake service)

- [x] 2.1 Write failing tests in `src/domain/receipt.test.ts` for `validateReceiptFile`: accepts JPEG/PNG/WebP/HEIC/PDF up to 10 MB, rejects `text/plain` and 10 MB + 1 byte with a message; covers "Invalid file"; verify they fail
- [x] 2.2 Implement `src/domain/receipt.ts`; verify 2.1 passes
- [x] 2.3 Write failing tests in `src/stores/receipts.test.ts` with a fake `ReceiptService`: `submit` generates a receiptId, uploads then extracts and ends in `success` with merchant and total; invalid file never calls the service; state is `uploading` then `extracting` while pending; `UNREADABLE` error maps to the friendly message; other errors to the generic message; `retry` calls `extract` only (no re-upload) and succeeds; retry after success replaces `result`; covers "Upload a receipt", "Invalid file", "Blurry receipt", "Model service failure", "Replace previous output", "Failed retry keeps draft", "Processing state", "Success state"; verify they fail
- [x] 2.4 Define `ReceiptService` in `src/services/receiptService.ts` and implement `src/stores/receipts.ts` (`setReceiptService`, state machine, `submit`, `retry`, `reset`); verify 2.3 passes
- [x] 2.5 Refactor store for naming and error-handling parity with `categories.ts`; run `npm run test -- src/stores src/domain`

## 3. Scan Ticket screen (component tests)

- [x] 3.1 Write failing tests in `src/views/ScanTicketView.test.ts`: idle shows the file input with `capture="environment"` and `accept` including `application/pdf`; selecting a valid file calls the store; invalid file shows a message; processing shows `v-skeleton-loader` and disables the input; error shows retry alert and "Try Again" triggers `retry`; success shows merchant and formatted total and re-enables input; covers "Upload a receipt", "Invalid file", "Processing state", "Success state", "Blurry receipt"; verify they fail
- [x] 3.2 Implement `src/views/ScanTicketView.vue` with Vuetify components only, logic kept in the store; verify 3.1 passes
- [x] 3.3 Refactor shared bits; run `npm run test -- src/views src/components` and confirm `src/router/router.test.ts` and `AppShell.test.ts` still pass unchanged

## 4. Cloud Function logic (unit tests with fake extractor and fake storage/firestore ports)

- [x] 4.1 Write failing tests in `functions/src/extractReceipt.test.ts` for the core handler `handleExtractReceipt(deps, uid, data)`: unauthenticated -> `unauthenticated`; bad args -> `invalid-argument`; missing file -> `not-found`; extractor receives bytes, mimeType, exactly the active categories (archived excluded) and the schema; extractor throws -> `internal`, nothing written; `UNREADABLE` -> `failed-precondition` with reason, nothing written; covers "Request construction", "Unauthenticated call", "Receipt belonging to another user", "Model service failure", "Blurry receipt"; verify they fail
- [x] 4.2 Write failing handler tests for persistence: new draft is written with `status: "DRAFT"`, `source: "AI"`, `paymentMethod: null`, `creditCardId: null`, `approvedAt: null`, `receiptImageUrl` path, `expenseId === receiptId`; existing DRAFT gets only AI fields replaced and keeps `createdAt`; existing APPROVED -> `failed-precondition` unchanged; covers "Itemized draft created", "Replace previous output", "Approved expense is not overwritten"; verify they fail
- [x] 4.3 Implement `functions/src/receiptExtractor.ts` (interface), `functions/src/extractReceipt.ts` (`handleExtractReceipt` with injected ports) using `shared/receipt.ts`; verify 4.1 and 4.2 pass
- [x] 4.4 Implement `functions/src/geminiReceiptExtractor.ts` (adapter only, not tested live) and export the `onCall` `extractReceipt` in `functions/src/index.ts` with 60 s timeout wiring Admin SDK ports; run `npm --prefix functions run build`
- [x] 4.5 Add a test (or type-level check) that the adapter builds its request with the image part and `receiptJsonSchema` using a stubbed SDK client; verify green
- [x] 4.6 Refactor handler/ports; ensure the functions test command is wired into `npm run test` (add `functions/src/**/*.test.ts` to `vitest.config.ts` include if needed)

## 5. Firebase adapter and app wiring

- [x] 5.1 Implement `src/services/firebaseReceiptService.ts` using `uploadBytesResumable`, `userPath(uid, 'receipts', receiptId)` and `httpsCallable(functions, 'extractReceipt')`, mapping `FunctionsError` codes/`details.reason` to typed errors consumed by the store; add a unit test for the error mapping with stubs
- [x] 5.2 Wire `setReceiptService(createFirebaseReceiptService(storage, functions))` in `src/main.ts`; verify `npm run test` and `npx vue-tsc --noEmit` pass

## 6. Emulator-backed tests (Firebase Emulator Suite)

- [x] 6.1 Write emulator rules tests in `rules-tests/receipts.rules.test.ts`: owner can upload/read `users/{uid}/receipts/{id}` in Storage and create/read `expenses/{id}` in Firestore; user B and unauthenticated are denied on both; covers "Unauthorized access to receipt files", "Unauthorized access to expenses"; run `npm run test:emulator` and confirm the denials exercise the intended paths
- [x] 6.2 Add `functions` to the emulator set in the `test:emulator` script if needed and write an integration test calling `extractReceipt` against the Functions/Firestore/Storage emulators with the fake extractor injected: success writes a DRAFT with `source: "AI"`, budgets/statements untouched, retry replaces items, failure writes nothing; covers "Drafts do not affect balances", "Itemized draft created", "Replace previous output"; verify it fails first
- [x] 6.3 Make 6.2 pass (extractor selection via env flag so emulator runs never call live Gemini); run `npm run test:emulator` green

## 7. Integration checks

- [x] 7.1 Run `npm run test`, `npm run test:emulator` and `npm run build`; verify all pass
- [x] 7.2 Manual check with `npm run dev` and the emulators using the fake extractor: upload an image and a PDF, see skeleton then success; force a failure and use Try Again; confirm the draft document in the emulator UI and that budgets are unchanged; check mobile and desktop widths
- [x] 7.3 Add a migration/contract note for the new `expenses` shape and `extractReceipt` contract to the project docs if a docs location exists
