# Design

## Context

Greenfield repo: no app code, no `package.json`. See proposal.md for motivation. Stack, conventions and TDD rules come from project config: Vue 3 + TS strict + Vuetify 3, Firebase (Auth, Firestore, Storage, Functions), Vitest, Firebase Emulator Suite, Vercel. Later stories (02-12) build on the structure chosen here.

## Goals / Non-Goals

**Goals:**
- A single-package-root layout where app and functions share Firestore document types.
- Auth logic isolated in a composable/service so components stay thin and it is unit-testable without Firebase.
- One command (`npm run dev`) runs Vite and the emulators.
- Baseline owner-only rules tested against the emulators.

**Non-Goals:**
- No domain collections, schemas or indexes (categories, budgets, expenses, cards) - later stories.
- No real Cloud Functions or Gemini integration; the functions workspace only builds.
- No password reset, email verification, or profile management.
- No CI pipeline.

## Decisions

**Repository layout.** Root `package.json` for the Vite app (`src/`), a separate `functions/` package (own `package.json`, `tsconfig`), and `shared/` holding TS types imported by both via path alias/tsconfig `paths` (functions compiles them in via `rootDirs`/relative includes). Alternative: npm workspaces monorepo - rejected as heavier than needed for two packages; revisit if sharing gets awkward.

**State and auth.** A Pinia `useAuthStore` wraps `onAuthStateChanged` and exposes `user`, `uid`, `ready` (auth state resolved), `signInWithEmail`, `register`, `signInWithGoogle`, `signOut`. Firebase calls go through a thin `authService` interface so store and guard tests inject a fake. Alternative: VueFire - rejected to avoid an additional dependency (project rule: no extra libraries without reason).

**Route guard.** Global `router.beforeEach` awaits `authStore.ready` (a promise resolved on first auth callback), then: unauthenticated and route not `meta.public` -> `/login?redirect=<fullPath>`; authenticated and `/login` -> `/`. Unknown routes fall under a catch-all that is protected, so signed-out users go to `/login` (spec). Alternative: per-route guards - rejected as error-prone.

**Google sign-in.** `signInWithPopup` with `GoogleAuthProvider`; `auth/popup-closed-by-user` and `auth/cancelled-popup-request` are treated as non-errors. Popup chosen over redirect for simplicity and emulator support. Unmapped auth errors show a generic message and are logged to the console in dev (`[auth]`) to make failures diagnosable.

**uid-scoped paths.** `src/services/paths.ts` exports `userPath(uid, ...segments)` (pure function) and a `useUserPaths()` composable reading uid from the auth store; both throw when no uid. All later Firestore access builds paths via these, never by string concatenation.

**App shell.** `AppShell.vue` uses `useDisplay()` (`mdAndUp`) to choose `v-navigation-drawer` vs `v-bottom-navigation`, with a `v-btn` FAB for Scan Ticket on mobile (elevated center action). Destinations defined once in `navigation.ts` (label, icon, route) and consumed by both nav variants. User menu (`v-menu`) holds email and Sign out. Placeholder views for Dashboard, Scan Ticket, Cards, Budgets. Login page lives outside the shell.

**Firebase init and emulators.** Pure config logic lives in `src/config/env.ts` (`shouldUseEmulators`, `connectEmulators`, `readFirebaseConfig`) so it is unit-testable; `src/firebase.ts` holds the side-effecting SDK init and calls the `connect*Emulator` functions when `import.meta.env.DEV` is true (or `VITE_USE_EMULATORS=true`; `false` forces them off). When emulators are on and env vars are empty, `readFirebaseConfig` supplies demo values (`apiKey: demo-api-key`, `projectId: demo-exp-con`, `authDomain: localhost`). `authDomain` is required for the Google popup flow; without it sign-in fails with an unmapped error. In production no values are invented. `.env.example` committed; real values never committed. `firebase.json` configures Auth, Firestore, Storage, Functions emulators and rules paths.

**Security rules and schema.** No Firestore schema or index changes. Rules:
- `firestore.rules`: `match /users/{userId}/{document=**} { allow read, write: if request.auth != null && request.auth.uid == userId; }`, default deny elsewhere.
- `storage.rules`: same owner-only match on `users/{userId}/{allPaths=**}`.
Later stories add field-level validation (e.g. APPROVED expenses require `paymentMethod`/`items`) on top; baseline stays compatible. Rules tests run under `npm run test:emulator` with `@firebase/rules-unit-testing`, never mocked.

**Client vs. server logic.** All of this change runs client-side (auth, guard, shell) plus declarative rules. No Cloud Functions or transactions yet.

**Dev runtime.** `npm run dev` uses `concurrently` to run `vite` and `firebase emulators:start` (with functions build in watch mode). `npm run test` = Vitest unit/component tests (no emulator); `npm run test:emulator` = `firebase emulators:exec` running the rules tests (separate Vitest project/config selected by file pattern, e.g. `*.rules.test.ts`).

**Deployment.** `vercel.json` with SPA rewrite (`/(.*)` -> `/index.html`), build `vite build`, output `dist`. Firebase config values supplied as Vercel env vars.

## Risks / Trade-offs

- [Emulator-only wiring accidentally ships to prod] -> emulator connection gated on dev flag; unit test asserts it is not connected when flag is off.
- [Guard races auth initialisation causing flash redirect] -> guard awaits `ready`; covered by a test.
- [Shared types across app and functions break the functions build] -> include a `functions` build check in the scaffold tasks.
- [`firebase emulators:exec` needs Java and ports free] -> document in README; fail fast with clear error.
- [Missing `authDomain` breaks Google popup] -> demo `authDomain` fallback in emulator mode, covered by an env test; production requires `VITE_FIREBASE_AUTH_DOMAIN`.
- [Google popup blocked on some mobile browsers] -> accepted for now; error message shown; redirect flow can be added later.

## Migration Plan

Additive on an empty repo; no data migration. Deploy: set Vercel env vars, deploy frontend, `firebase deploy --only firestore:rules,storage`. Rollback: revert commit(s) and redeploy previous Vercel build and previous rules (`firebase deploy --only firestore:rules,storage` from the prior commit).
