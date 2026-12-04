# Proposal

## Why

Manual entry of every receipt is the main friction in expense tracking. Phase 2 starts by letting the user photograph or upload a receipt and receive an itemized DRAFT expense extracted by Gemini (PRD FR-1.1 to FR-1.4, FR-1.6). The Scan Ticket screen is currently an empty placeholder, and Stories 07 (draft review) and 08 (approval) need drafts to exist before they can be built. Categories (Story 02) already exist, so extraction can map items to the user's active categories.

## What Changes

- Replace the `ScanTicketView` placeholder with a capture/upload screen: `v-file-input` with `capture="environment"` (mobile camera), image/PDF accepted on desktop, client-side type and size validation, `v-skeleton-loader` while processing, and a friendly retry prompt on failure.
- Upload the file to Cloud Storage at `users/{uid}/receipts/{receiptId}` (existing owner-only storage rule already covers it).
- Add a callable Cloud Function `extractReceipt` that loads the image from Storage, loads the caller's active categories, calls Gemini through an injected `ReceiptExtractor` interface with a JSON Schema Structured Output, validates the response, and writes `users/{uid}/expenses/{expenseId}` with `status: "DRAFT"` and `source: "AI"`.
- Add a pure validation/normalization module (shared by functions): money to integer cents, date to `YYYY-MM-DD` plus `monthKey`, unknown `categoryId` becomes `null` (uncategorized), `aiConfidence` clamped to 0-1, item amounts sum exactly to `totalAmount`.
- "Try Again" re-invokes `extractReceipt` for the same receipt; a successful result replaces the previous AI output on the same draft, a failed one leaves the existing draft untouched.
- Extraction failures (unreadable image, schema-invalid output, model error) return a typed error and commit no document.
- Add shared `Expense`/`ExpenseItem` types, a client `ReceiptService` interface with Firebase adapter (upload + callable), and a small store/composable driving the screen state.
- Drafts never touch `monthlyBudgets` or `creditCards` statements. No approval logic here (Story 08), no review/edit UI (Story 07), no manual drafts (Story 07b).
- No **BREAKING** changes.

## Capabilities

### New Capabilities
- `receipt-extraction`: receipt upload to Storage, AI extraction via a callable function with structured output, validation, DRAFT persistence with `source: "AI"`, retry/re-extraction, and the capture screen states.

### Modified Capabilities
<!-- None: the app-shell Scan Ticket route already exists; only its placeholder content changes. -->

## Impact

- **Delivery phase**: Phase 2 (AI Receipt Capture & Drafts), Story 06.
- **Firestore data model**: introduces the documented `expenses` collection. Additive fields beyond the documented shape: `source: "AI" | "MANUAL"`, `receiptId`, optional per-item `quantity` and `unitAmount` (cents), nullable `categoryId` on items, and `aiConfidence` on items. `paymentMethod`, `creditCardId`, `approvedAt` are `null` on drafts. No existing document shape changes, so no migration; a migration note is not required beyond documenting the new shape.
- **Security rules**: Firestore owner-only wildcard already covers `expenses`; Storage rule already covers `users/{uid}/receipts/**`. New emulator tests assert owner access and cross-user/unauthenticated denial for `expenses` and receipt files. Field validation and write-restriction on `status` are deferred to Story 12.
- **Cloud Functions contracts**: new callable `extractReceipt` (request `{ receiptId, mimeType }`, response `{ expenseId }`; errors `unauthenticated`, `invalid-argument`, `not-found`, `failed-precondition` with reason `UNREADABLE`, `internal`). Contract must remain backwards compatible once released.
- **Code**: `shared/types.ts`, new `shared/receipt.ts` (validation), `functions/src/` (callable, extractor interface, Gemini adapter), `src/services/receiptService.ts` + Firebase adapter, `src/stores/receipts.ts`, `src/views/ScanTicketView.vue`, `src/main.ts`, `rules-tests/`.
- **Dependencies**: functions gains `@google-cloud/vertexai` or the Firebase AI Logic server SDK (to confirm in design), and a test runner for functions; web adds none.
- **Affected teams**: frontend (Scan Ticket UI), backend/functions (callable, Gemini adapter), AI/prompt owners; Stories 07, 07b, 08 consume the draft shape.
- **Rollback**: revert the commit and undeploy `extractReceipt`; leftover draft `expenses` documents and receipt files are inert (drafts never affect balances) and can be ignored or deleted.
