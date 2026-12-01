# Tasks

## 1. Project Scaffold

- [x] 1.1 Create Vite + Vue 3 + TS (strict) app; add vue-router, pinia, vuetify; verify `npm run build` succeeds
- [x] 1.2 Register Vuetify, Router and Pinia in `main.ts` with a root `App.vue`; verify app renders in `npm run dev:web`
- [x] 1.3 Add Vitest + Vue Test Utils (jsdom) with a trivial passing test; verify `npm run test` passes
- [x] 1.4 Create `functions/` TS package and `shared/` types dir with path alias; verify `npm --prefix functions run build` succeeds and app imports a shared type
- [x] 1.5 Add `.env.example`, `.gitignore` entries and `vercel.json` (SPA rewrite, `dist`); verify file contents match design

## 2. Firebase Init (unit-testable)

- [x] 2.1 Write failing test: emulators are connected only when dev/emulator flag is on (design: Firebase init); then implement `src/firebase.ts` and verify the test passes
- [x] 2.2 Refactor config reading into a typed env helper (`src/config/env.ts`), including the emulator-mode demo `authDomain` needed for Google popup sign-in; verify tests still pass

## 3. Path Scoping (unit tests, no Firebase)

- [x] 3.1 Write failing tests for `userPath(uid, ...segments)` incl. rooted at `users/abc123` and throwing without uid (spec: Data paths are scoped to the authenticated uid)
- [x] 3.2 Implement `paths.ts` and `useUserPaths()`; verify tests pass
- [x] 3.3 Refactor for clarity; verify tests still pass

## 4. Auth Store and Service (unit tests with fake service)

- [x] 4.1 Write failing tests for `useAuthStore`: `ready` resolves on first auth callback, `uid` exposed, sign-out clears user (spec: Session restoration, Sign-out)
- [x] 4.2 Write failing tests for email sign-in, register, and error mapping for invalid credentials (spec: Email and password sign-in)
- [x] 4.3 Write failing tests for Google sign-in, treating popup-closed/cancelled as non-errors (spec: Google sign-in)
- [x] 4.4 Implement `authService` (Firebase wrapper) and `useAuthStore`; verify 4.1-4.3 tests pass
- [x] 4.5 Refactor store/service boundary; verify tests still pass

## 5. Route Guard and Login UI (component/unit tests)

- [x] 5.1 Write failing router tests: signed-out to `/login?redirect=`, unknown route redirect, signed-in `/login` to `/`, guard waits for `ready` (spec: Unauthenticated users are redirected to login)
- [x] 5.2 Write failing component tests for `LoginView`: validation errors block submission, error message on failure, Google button, register toggle (spec: Email and password sign-in)
- [x] 5.3 Implement router with `meta.public` and `beforeEach` guard, redirect-after-login handling; verify 5.1 tests pass
- [x] 5.4 Implement `LoginView.vue` using Vuetify forms with logic in the store; verify 5.2 tests pass
- [x] 5.5 Refactor guard/login code; verify tests still pass

## 6. App Shell (component tests)

- [x] 6.1 Write failing tests: bottom nav + FAB on xs/sm and no drawer; drawer on md+ and no bottom nav; shared destinations (spec: app-shell navigation requirements)
- [x] 6.2 Write failing tests: default route is Dashboard, Scan Ticket control routes to Scan Ticket, active destination marked, user menu shows identity and Sign out which redirects to `/login`
- [x] 6.3 Implement `navigation.ts`, `AppShell.vue`, user menu, and placeholder Dashboard/Scan/Cards/Budgets views; verify 6.1-6.2 tests pass
- [x] 6.4 Refactor shell components; verify tests still pass and viewport resize keeps the route

## 7. Firebase Emulator and Rules Tests

- [x] 7.1 Add `firebase.json`, `.firebaserc`, `firestore.rules`/`storage.rules` stubs (deny all), and `test:emulator` script using `firebase emulators:exec`; verify the script runs an empty rules test
- [x] 7.2 Write failing rules tests with `@firebase/rules-unit-testing`: owner allowed, other user denied, unauthenticated denied, unknown path denied, for Firestore and Storage (spec: Owner-only baseline security rules); verify they fail against deny-all
- [x] 7.3 Implement owner-only rules per design; verify `npm run test:emulator` passes
- [x] 7.4 Refactor rules for readability; verify `npm run test:emulator` still passes

## 8. Dev Runtime, Docs and Integration

- [x] 8.1 Add `npm run dev` using `concurrently` to start Vite, emulators and functions build watch; verify the app loads and sign-up works against Auth emulator
- [x] 8.2 Write README covering setup, env vars, emulator prerequisites (Java), scripts, and Vercel/Firebase deploy; verify commands run as written
- [x] 8.3 Verify end-to-end manually: signed-out redirect, email and Google sign-in on emulator, shell on mobile and desktop widths, sign-out
- [x] 8.4 Run `npm run test`, `npm run test:emulator`, `npm run build` and type-check; verify all pass
