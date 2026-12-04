# receipt-extraction Specification

## Purpose

Turn an uploaded receipt photo or PDF into an itemized, category-mapped DRAFT expense using AI, without ever affecting budgets or card balances until a later approval.

## Requirements

### Requirement: Receipt capture and upload
The system SHALL let an authenticated user pick an image (JPEG, PNG, WebP, HEIC) or PDF no larger than 10 MB on the Scan Ticket screen, using the device camera on mobile (`capture="environment"`), and SHALL upload it to Cloud Storage at `users/{uid}/receipts/{receiptId}`. Unsupported types or oversized files SHALL be rejected on the client with a visible message and nothing uploaded.

#### Scenario: Upload a receipt
- **GIVEN** an authenticated user on the Scan Ticket screen
- **WHEN** they select a valid receipt image
- **THEN** the file is stored at `users/{uid}/receipts/{receiptId}`
- **AND** extraction starts and a skeleton loader is shown until it finishes

#### Scenario: Invalid file
- **GIVEN** the Scan Ticket screen
- **WHEN** the user selects a `.txt` file or a file over 10 MB
- **THEN** a validation message is shown and no upload or extraction occurs

#### Scenario: Unauthorized access to receipt files
- **GIVEN** user A has uploaded a receipt and user B (or an unauthenticated client) is connected
- **WHEN** B reads or writes `users/{A}/receipts/{receiptId}`
- **THEN** the operation is denied

### Requirement: AI extraction request and response contract
The callable function `extractReceipt` SHALL require an authenticated caller and a `receiptId` whose file exists under that caller's receipts path. It SHALL send the receipt file, the caller's active categories (`id` and `name` only) and a JSON Schema to the model through a `ReceiptExtractor` interface, requesting merchant, date, total, line items (description, quantity, unit price, total price, `categoryId`, `aiConfidence`). Monetary values SHALL be converted to integer cents without floating-point arithmetic on sums.

#### Scenario: Request construction
- **GIVEN** a user with active categories "Groceries" and "Transport" and an archived category "Old"
- **WHEN** `extractReceipt` runs
- **THEN** the extractor receives the receipt bytes, exactly the two active categories, and the structured-output JSON Schema
- **AND** the archived category is not offered

#### Scenario: Unauthenticated call
- **GIVEN** a client with no auth
- **WHEN** it calls `extractReceipt`
- **THEN** the function fails with `unauthenticated` and nothing is written

#### Scenario: Receipt belonging to another user
- **GIVEN** user B calls `extractReceipt` with a `receiptId` that exists only under user A
- **WHEN** the function looks up the file under B's path
- **THEN** it fails with `not-found` and nothing is written

### Requirement: Draft persistence
On a valid extraction the system SHALL write `users/{uid}/expenses/{expenseId}` (where `expenseId` equals `receiptId`) with `status: "DRAFT"`, `source: "AI"`, `merchant`, `date`, `monthKey`, `receiptImageUrl` (the Storage path), `paymentMethod: null`, `creditCardId: null`, `approvedAt: null`, `totalAmount` in integer cents and `items` of `{ itemId, description, quantity, unitAmount, amount, categoryId, aiConfidence }`. `totalAmount` SHALL equal the exact sum of item `amount` values.

#### Scenario: Itemized draft created
- **GIVEN** an uploaded receipt of a supermarket purchase and active categories
- **WHEN** extraction succeeds with items of 12.50 and 7.49
- **THEN** a DRAFT expense exists with `source: "AI"`, item amounts 1250 and 749, `totalAmount` 1999 and `monthKey` derived from the receipt date
- **AND** each item has an existing `categoryId` or `null`

#### Scenario: Drafts do not affect balances
- **GIVEN** a monthly budget and a credit card statement for the receipt's month
- **WHEN** a DRAFT expense is created
- **THEN** `spentAmount`, `totalSpent`, `remainingAmount`, flags and `currentRevolvingCharges` are unchanged

### Requirement: Model output validation
The system SHALL validate model output before writing: the response MUST match the schema, amounts MUST be non-negative and convertible to integer cents, and the date MUST be a valid calendar date. An item whose `categoryId` is not among the user's active categories SHALL be saved with `categoryId: null` for user review. `aiConfidence` SHALL be clamped to the range 0 to 1.

#### Scenario: Unknown category
- **GIVEN** the model returns `categoryId` "does-not-exist" for an item
- **WHEN** the output is validated
- **THEN** the item is saved with `categoryId: null` and the rest of the draft is kept

#### Scenario: Schema-invalid output
- **GIVEN** the model returns output missing `items` or with a negative amount
- **WHEN** validation runs
- **THEN** extraction fails as unreadable and no expense document is written

#### Scenario: Confidence clamped
- **GIVEN** the model returns `aiConfidence` 1.4 for an item
- **WHEN** the output is validated
- **THEN** the stored value is 1

### Requirement: Unreadable receipts
When the model cannot read the receipt (reports it unreadable, returns no items, returns invalid output, or the call fails), the function SHALL fail with `failed-precondition` and reason `UNREADABLE` (or `internal` for infrastructure errors), SHALL commit no partial draft, and the UI SHALL show a friendly retry prompt with a "Try Again" action.

#### Scenario: Blurry receipt
- **GIVEN** a blurry receipt the model reports as unreadable
- **WHEN** extraction runs
- **THEN** no expense document is created
- **AND** the user sees a retry prompt

#### Scenario: Model service failure
- **GIVEN** the model call throws
- **WHEN** extraction runs
- **THEN** the function fails with `internal`, no document is written, and the UI shows the retry prompt

### Requirement: Try Again re-extraction
The system SHALL allow re-running extraction for an existing receipt. A successful re-extraction SHALL replace the AI-produced fields (`merchant`, `date`, `monthKey`, `items`, `totalAmount`) of the same draft document, preserving `createdAt` and `source`. A failed re-extraction SHALL leave the existing draft unchanged. Re-extraction SHALL be refused with `failed-precondition` if the expense is no longer `DRAFT`.

#### Scenario: Replace previous output
- **GIVEN** an existing AI draft with 3 items
- **WHEN** the user clicks "Try Again" and the model now returns 4 items
- **THEN** the same draft document contains exactly the 4 new items and an updated total

#### Scenario: Failed retry keeps draft
- **GIVEN** an existing AI draft
- **WHEN** "Try Again" fails with `UNREADABLE`
- **THEN** the draft is unchanged and the retry prompt is shown

#### Scenario: Approved expense is not overwritten
- **GIVEN** an expense with `status: "APPROVED"` for the receipt
- **WHEN** `extractReceipt` is called for it
- **THEN** it fails with `failed-precondition` and the expense is unchanged

### Requirement: Expense data isolation
Expense documents SHALL be readable and writable only by their owner.

#### Scenario: Unauthorized access to expenses
- **GIVEN** user A has a draft expense and user B (or an unauthenticated client) is connected
- **WHEN** B reads or writes `users/{A}/expenses/{expenseId}`
- **THEN** the operation is denied

### Requirement: Scan Ticket screen states
The Scan Ticket screen SHALL show an idle state with the capture control, a processing state with `v-skeleton-loader`, a success state linking to the created draft, and an error state with a retry prompt, and SHALL keep this logic in a store/composable rather than the component.

#### Scenario: Processing state
- **GIVEN** an upload in progress or extraction pending
- **WHEN** the screen renders
- **THEN** a skeleton loader is visible and the capture control is disabled

#### Scenario: Success state
- **GIVEN** extraction succeeded
- **WHEN** the screen renders
- **THEN** a success message with the merchant and total is shown and the capture control is available again
