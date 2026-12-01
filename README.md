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
| `npm run dev` | Starts Vite (http://localhost:5173), Firebase emulators (UI at http://127.0.0.1:4000) and the functions build watcher |
| `npm run test` | Unit and component tests (Vitest, no emulator needed) |
| `npm run test:emulator` | Security rules tests against the Firestore and Storage emulators |
| `npm run build` | Type-check and production build to `dist/` |

## Environment variables
See `.env.example`. In dev, the app connects to the emulators unless `VITE_USE_EMULATORS=false`. In production set all `VITE_FIREBASE_*` variables (e.g. as Vercel env vars); emulators are never connected unless `VITE_USE_EMULATORS=true`.

## Deployment
- Frontend: Vercel (`vercel.json` builds with `vite build`, serves `dist/`, SPA rewrite).
- Backend: `firebase deploy --only firestore:rules,storage` (rules are owner-only under `users/{uid}`).
