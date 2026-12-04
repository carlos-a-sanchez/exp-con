# Design

## Context

Phase 1 delivered auth, the shell (Scan Ticket route and a placeholder `ScanTicketView`), `userPath()`, injected-service Pinia stores, blanket owner-only Firestore and Storage rules, the category catalog and `src/domain/money.ts`. `functions/src/index.ts` is an empty stub; `src/firebase.ts` already exports `storage` and `functions` and connects their emulators. This change starts Phase 2: first Cloud Function, first use of Storage, first `expenses` documents. See proposal.md for motivation; requirements are in `specs/receipt-extraction/spec.md`.

## Goals / Non-Goals

**Goals:**
- Upload receipt, get an itemized DRAFT with category mapping, retry on failure.
- Gemini behind an interface so everything but the adapter is deterministic and testable.
- Pure, Firebase-free validation/normalization shared by functions and tests.

**Non-Goals:**
- Draft review/editing UI, draft list (Story 07); manual drafts (07b); approval transaction and budget effects (08).
- Field-level Firestore rules, restricting client writes to `status` (Story 12).
- Storage-triggered (background) extraction, multi-page PDFs beyond what the model accepts, image resizing/compression.

## Decisions

1. **Callable, not Storage trigger.** The client uploads, then calls `extractReceipt({ receiptId, mimeType })` and awaits the result. This gives synchronous UX feedback and reuses the same entry point for "Try Again". Alternative: `onObjectFinalized` trigger - rejected (no direct error channel to the UI, retry would need a second path).
2. **`expenseId === receiptId`.** One draft per receipt makes re-extraction idempotent and avoids a lookup. The client generates `receiptId` (Firestore auto-id style via `doc(collection(...)).id`) before upload.
3. **Interface `ReceiptExtractor`.** `extract({ bytes, mimeType, categories: {id,name}[] }): Promise<RawExtraction>` in `functions/src/receiptExtractor.ts`; `geminiReceiptExtractor.ts` is the only file importing the AI SDK. It sends the image part, a short instruction prompt, and `responseMimeType: "application/json"` with `responseSchema` built from `receiptJsonSchema` (exported from `shared/receipt.ts` so tests assert on it). The schema includes a boolean `readable`; categories constrain `categoryId` via the prompt, and the validator enforces it. SDK choice (Firebase AI Logic server-side vs `@google-cloud/vertexai`) is confirmed during task 1 spike with the model id read from a function config constant, not hard-coded in logic.
4. **Pure validator `normalizeExtraction(raw, activeCategoryIds, now)` in `shared/receipt.ts`.** Returns `{ ok: true, value: ExtractedDraft }` or `{ ok: false, reason: 'UNREADABLE' }`. Rules: `readable === false` or empty `items` fails; amounts parsed from decimal strings/numbers through string-based cents conversion (reusing the `parseCents` approach; no float sums); negative or non-finite fails; date must be a valid `YYYY-MM-DD` calendar date (otherwise fails); `monthKey = date.slice(0,7)`; unknown or missing `categoryId` becomes `null`; `aiConfidence` clamped to [0,1], missing becomes 0; `totalAmount` is recomputed as the sum of item amounts (the model total is advisory and ignored when it disagrees, so items always sum exactly). `quantity` defaults to 1; `unitAmount` kept when provided. `itemId` generated per item.
   Money parsing moves to/duplicates a minimal helper in `shared/` because functions cannot import from `src/` (alias and Vue-free requirement); `src/domain/money.ts` is left untouched to avoid churn.
5. **Write semantics.** The function writes with a Firestore transaction on `expenses/{receiptId}`: if the doc exists and `status !== "DRAFT"` abort with `failed-precondition`; if it exists as DRAFT, `update` only AI fields (`merchant`, `date`, `monthKey`, `items`, `totalAmount`, `updatedAt`); otherwise `set` the full draft with `createdAt`. Validation happens before the transaction, so a failed extraction never writes. Authorization: `request.auth.uid` determines every path; the file is read from `users/{uid}/receipts/{receiptId}` via the Admin Storage SDK, so another user's `receiptId` yields `not-found`.
6. **Error contract.** `unauthenticated` (no auth), `invalid-argument` (bad `receiptId`/`mimeType`), `not-found` (no file), `failed-precondition` with `details.reason = "UNREADABLE"` (validation failure) or `"NOT_DRAFT"`, `internal` (model/infrastructure). The client maps `UNREADABLE` to "We couldn't read this receipt. Try a clearer photo." and anything else to a generic retry message.
7. **Client structure.** `ReceiptService` interface (`upload(uid, receiptId, file, onProgress?)`, `extract(receiptId, mimeType)`) in `src/services/receiptService.ts`; `firebaseReceiptService.ts` uses `uploadBytesResumable` and `httpsCallable` and is the only Firebase importer. `useReceiptsStore` (state machine `idle | uploading | extracting | success | error`, `lastReceiptId`, `result`, `error`) validates files via a pure `validateReceiptFile` in `src/domain/receipt.ts` (types, 10 MB), exposes `submit(file)` and `retry()` (re-calls `extract` for `lastReceiptId` without re-uploading). `setReceiptService` for injection, wired in `main.ts`.
8. **UI.** `ScanTicketView.vue`: `v-file-input` (`accept="image/*,application/pdf"`, `capture="environment"`), `v-skeleton-loader` while uploading/extracting, `v-alert` with "Try Again" for errors, success `v-card` with merchant and formatted total. Responsive by default; no new UI dependencies. Review/navigation to the draft is not linked yet (Story 07); the success card is informational.
9. **Types.** `shared/types.ts` gains `ExpenseStatus`, `ExpenseSource`, `PaymentMethod`, `ExpenseItem`, `Expense` (additive, documented fields plus `source`, `receiptId`-implied-by-id, `updatedAt`).

**Client vs server**: file validation, upload and screen state are client-side; category loading, model call, validation, and the draft write are server-side in the callable (Admin SDK bypasses rules, so the function enforces ownership by path).

**Firestore schema/index**: new `expenses` subcollection, single-document reads/writes only, no composite index. Security-rule implication: covered by the existing wildcard; emulator tests assert it for `expenses` and Storage receipts. Because the wildcard lets a client write any expense, Story 12 must restrict this.

## Risks / Trade-offs

- [Model hallucinates amounts or categories] -> Draft only; human review (Story 07) and approval gate (Story 08); category ids validated server-side.
- [Recomputing total ignores model total] -> Items are the unit of budget deduction; mismatch is surfaced at review. Accepted.
- [Latency of a synchronous callable (Gemini on large PDFs)] -> Skeleton loader; callable timeout raised to 60 s; client treats timeout as retryable.
- [Cost/abuse of the model endpoint] -> Auth required; 10 MB cap; per-user rate limiting deferred to Story 12.
- [Wildcard rules let clients forge `source: "AI"` or write APPROVED] -> Accepted for Phase 2 until Story 12.
- [Functions cannot import `src/`] -> Shared logic lives under `shared/`, already included by `functions/tsconfig.json`.
- [Gemini model/SDK availability varies by region] -> Model id and region are config constants; adapter is isolated and the only live-model touchpoint (not tested live).

## Migration Plan

New collection and function only; additive types; no data migration. Deploy functions (`firebase deploy --only functions`) before the frontend that calls them. Rollback: undeploy `extractReceipt`, revert the frontend; leftover drafts and receipt files are inert.

## Open Questions

- Which Gemini SDK/model id does the team have enabled (Firebase AI Logic vs Vertex AI)? Resolved in task 1.1 with a config constant; does not affect specs.
