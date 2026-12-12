# Expense Control

Vue 3 + Vuetify 3 + Firebase expense and budget manager.

## Prerequisites
- Node.js 22+ and npm
- Java 21+ (required by the Firestore/Storage emulators)

## Setup
```bash
npm install
npm --prefix functions install
cp .env.example .env.local   # optional locally; emulators use demo values
```

## Scripts
| Command | What it does |
| --- | --- |
| `npm run dev:emulators` | Starts the Firebase emulators (UI at http://127.0.0.1:4000), importing/exporting data from `.emulator-data/` |
| `npm run dev` | Starts Vite (http://localhost:5173) and the functions build watcher (run the emulators separately) |
| `npm run test` | Unit and component tests (Vitest, no emulator needed) |
| `npm run test:emulator` | Rules and `extractReceipt` integration tests against the Auth, Functions, Firestore and Storage emulators (stop `dev:emulators` first; ports are shared) |
| `npm run build` | Type-check and production build to `dist/` |

## Local development and emulator data
Run the emulators and the app in two separate terminals:

1. Terminal 1: `npm run dev:emulators`
2. Terminal 2: `npm run dev`

Emulator data (Auth users, Firestore, Storage) is kept in memory, so it is persisted to `.emulator-data/` (git-ignored) with `--import` / `--export-on-exit`.

- Stop the emulators with a **single** Ctrl+C and wait for `Export complete`. Otherwise nothing is saved.
- Do not run the emulators under `concurrently` (as part of `npm run dev`). Ctrl+C reaches the emulator twice (terminal and `concurrently`), the second signal forces exit mid-export and the data is lost.
- After a forced exit a Firestore Java process may stay alive on port 8080. Kill it with `kill <PID>` (the PID is printed on exit).
- In the Emulator UI, `users/{uid}` appears in grey italics because only its subcollections (`categories`, `budgetTemplates`, ...) exist. Click it to see them.
- To reset, delete `.emulator-data/` (or use "Clear all data" in the UI).

## Environment variables
See `.env.example`. In dev, the app connects to the emulators unless `VITE_USE_EMULATORS=false`. In production set all `VITE_FIREBASE_*` variables (e.g. as Vercel env vars); emulators are never connected unless `VITE_USE_EMULATORS=true`.

## Deployment
- Frontend: Vercel (`vercel.json` builds with `vite build`, serves `dist/`, SPA rewrite).
- Backend: `firebase deploy --only firestore:rules,storage` (rules are owner-only under `users/{uid}`; APPROVED expenses cannot be updated or deleted, so deploy rules together with the approval feature).

See [Vercel-Deployment.md](Vercel-Deployment.md) for the Vercel + Firebase deployment checklist.

## Receipt extraction
Callable `extractReceipt({ receiptId, mimeType })` returns `{ expenseId, merchant, totalAmount }` and writes a DRAFT `users/{uid}/expenses/{receiptId}` (`source: "AI"`; additive item fields `quantity`, `unitAmount`; nullable `categoryId`). Errors: `unauthenticated`, `invalid-argument`, `not-found`, `failed-precondition` (`details.reason` `UNREADABLE` or `NOT_DRAFT`), `internal`. In the Functions emulator, `functions/.env.local` (`RECEIPT_EXTRACTOR=fake`) swaps Gemini for a fake extractor; a file whose content starts with `UNREADABLE` simulates a blurry receipt.

## Manual expenses
For expenses without a usable receipt, use **Manual expense** (app bar button on desktop, small floating button above the bottom navigation on mobile). It creates an empty DRAFT `users/{uid}/expenses/{id}` with `source: "MANUAL"` and `receiptImageUrl: null`, then opens the draft editor. No Cloud Function is involved, and approval uses the same `approveExpense` transaction as AI drafts. Firestore rules reject any write with `status: "APPROVED"` that lacks a valid `paymentMethod` or has no `items`; deploy the rules with this feature.

## Expenses screen
**Expenses** (`/expenses`, fifth primary navigation destination) lists every expense in `users/{uid}/expenses` in real time, newest first. It defaults to Approved; switch to Draft or All and filter by month, payment method and source. The footer shows the exact total of the filtered rows (integer cents). A Draft row opens the draft editor; an Approved row opens a read-only detail at `/expenses/:id`. The screen is read-only, needs no new index or rules (one listener on the whole collection, filtered client-side), and uses a list on mobile and a data table on md+.
