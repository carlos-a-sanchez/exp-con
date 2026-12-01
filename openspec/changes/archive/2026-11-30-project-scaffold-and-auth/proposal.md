# Proposal

## Why

The repository is greenfield (only OpenSpec config and story docs exist). Every later story needs a runnable Vue 3 + Vuetify 3 app wired to Firebase, with authenticated, per-user data isolation. This is the foundation of Phase 1.

## What Changes

- **Delivery phase: 1 (Foundation & Budgets).**
- Scaffold a Vite + Vue 3 (`<script setup>`) + TypeScript (strict) app with Vuetify 3, Vue Router and Pinia.
- Initialise the Firebase SDK (Auth, Firestore, Storage, Functions) with emulator connections in dev.
- Add Email/Password and Google Sign-In, sign-out, and route guards redirecting unauthenticated users to the login page.
- Add a responsive app shell: `v-bottom-navigation` on xs/sm (Dashboard, Scan Ticket FAB, Cards, Budgets) and `v-navigation-drawer` on md+. Destination pages are placeholders.
- Add a `functions/` workspace (TypeScript) so emulators and shared Firestore types exist from the start.
- Add Firebase config (`firebase.json`, emulators, baseline owner-only Firestore and Storage rules) and Vercel deployment config (SPA rewrite).
- Add test tooling: Vitest + Vue Test Utils, `@firebase/rules-unit-testing`, and scripts `npm run dev` (frontend + emulators concurrently), `npm run test`, `npm run test:emulator`.
- No breaking changes (nothing exists yet).

## Capabilities

### New Capabilities
- `user-auth`: Email/Password and Google sign-in, sign-out, session state, route guarding, and uid-scoped data paths.
- `app-shell`: Responsive navigation shell (bottom navigation vs. navigation drawer) and primary route structure.

### Modified Capabilities
<!-- None: no existing specs. -->

## Impact

- **Firestore data model:** none yet beyond the `users/{userId}` root path convention. No document shapes are introduced, so no migration note is needed.
- **Security rules:** baseline owner-only rules (`request.auth.uid == userId`) for `users/{userId}/**` in Firestore and `users/{uid}/**` in Storage; everything else denied. Emulator-tested, including unauthorized access. Later stories extend these rules.
- **Cloud Functions contracts:** none defined; only an empty, buildable TypeScript functions workspace is added.
- **Dependencies:** vue, vuetify, vue-router, pinia, firebase, vite, vitest, @vue/test-utils, @firebase/rules-unit-testing, firebase-tools, a concurrent-runner dev tool (e.g. `concurrently`). Each is required by the stack or dev workflow; no extra UI libraries.
- **Deployment:** Vercel config for the frontend; Firebase config for backend services.
- **Affected teams:** frontend (app, shell, auth UI), backend/Firebase (rules, emulators, functions workspace), DevOps (Vercel and Firebase deploy config), QA (test tooling and conventions).
- **Rollback plan:** the change is purely additive on an empty repo. Revert the change's commit(s) to remove the scaffold. Because no production data or contracts exist yet, there is nothing to migrate. If deployed, remove the Vercel project/redeploy previous state and redeploy the previous Firebase rules.
