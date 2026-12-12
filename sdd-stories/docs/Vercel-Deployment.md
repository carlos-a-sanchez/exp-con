# Vercel and Firebase deployment

The UI is deployed on Vercel. The backend (Auth, Firestore, Storage, Cloud Functions) is on Firebase project `expense-control-d0dcd`. Vercel only serves the static UI. The browser calls the `extractReceipt` callable function directly. Keep the Gemini key and the Vertex/Agent Platform setup out of Vercel entirely.

## Decisions

| Topic | Decision |
|---|---|
| Frontend host | Vercel (`vercel.json`: `vite build`, serves `dist/`, SPA rewrite). |
| Backend | Firebase project `expense-control-d0dcd`, Blaze plan, region `us-central1`. |
| Firestore | Named databases `prod-exp-control` and `uat-exp-control`. The `(default)` database is only used by the emulators (an empty one also exists in the project, created by the CLI). |
| Database selection | Web app: `VITE_FIRESTORE_DATABASE_ID`. Function: `FIRESTORE_DATABASE_ID`. Emulators always use `(default)`. |
| AI in production | Gemini through Vertex AI (now called Gemini Enterprise Agent Platform), authenticated with the function's service account. No API key is deployed. |
| AI locally | Fake extractor by default. Real Gemini through an AI Studio API key when `RECEIPT_EXTRACTOR=gemini`. |
| Emulators | Always run with `--project demo-exp-con` (set in the `dev:emulators` script), so they never touch the real project. |
| Model | `gemini-3.5-flash` in the `global` location. `gemini-2.5-flash` is unavailable (retired on the Gemini API, not found in this project on Vertex). `gemini-3.5-flash` is not available in `us-central1`. |

## Naming note: Vertex AI was renamed
Google renamed Vertex AI to Gemini Enterprise Agent Platform (docs also say "Gemini platform" or "Agent Platform"). The API ID is still `aiplatform.googleapis.com`. The role "Vertex AI User" is now shown as **Agent Platform User**, with the same ID `roles/aiplatform.user`. The Google AI Studio developer API (`generativelanguage.googleapis.com`, API key) is a separate product.

## Part 1: Firebase project (console.firebase.google.com)
1. Create a project. Note the Project ID (here `expense-control-d0dcd`).
2. Upgrade to the Blaze plan. Cloud Functions need it. Optionally set a budget alert.
3. Authentication: Build, Authentication, Sign-in method. Enable **Email/Password** and **Google**. The app supports both.
4. Firestore: create the databases in `us-central1`, production mode. This project uses the named databases `prod-exp-control` and `uat-exp-control`.
5. Storage: Build, Storage, Get started. Production mode, `us-central1`. The bucket is `expense-control-d0dcd.firebasestorage.app`.
6. Register a Web app (skip Firebase Hosting). Copy the `firebaseConfig` values. They are not secret.

## Part 2: Agent Platform (Vertex AI) access
The deploy enables the API for you, but you can do it manually:
```
gcloud services enable aiplatform.googleapis.com --project expense-control-d0dcd
```
The function runs as the Compute Engine default service account. Newer projects have no App Engine default account (`@appspot.gserviceaccount.com`). Find the account in use with:
```
gcloud run services describe extractreceipt --region us-central1 --project expense-control-d0dcd --format="value(spec.template.spec.serviceAccountName)"
```
For this project it is `814942746243-compute@developer.gserviceaccount.com`. Grant it the role (it has Editor (Legacy), but an explicit grant is safer):
```
gcloud projects add-iam-policy-binding expense-control-d0dcd \
  --member="serviceAccount:814942746243-compute@developer.gserviceaccount.com" \
  --role="roles/aiplatform.user"
```
Check you are on the right project. A project's display name can differ from its ID, and the project number (here `814942746243`) identifies it.

## Part 3: Deploy the backend
1. `.firebaserc` default project is `expense-control-d0dcd`.
2. `npx firebase login`. On a headless or agent terminal use the printed URL and then `npx firebase login <authorizationCode>`.
3. Firestore rules, to the named databases only. `firebase.json` also lists `(default)` for the emulators, and deploying to it would create an empty `(default)` database:
   ```
   npx firebase deploy --only firestore:prod-exp-control,firestore:uat-exp-control
   ```
4. Functions and Storage rules:
   ```
   npx firebase deploy --only functions,storage
   ```
5. If the deploy ends with a cleanup policy error, run `npx firebase functions:artifacts:setpolicy --force` (deletes container images older than 1 day, avoiding a small monthly bill).
6. The function reads `functions/.env.expense-control-d0dcd`, which is committed because it holds no secrets:
   ```
   FIRESTORE_DATABASE_ID=prod-exp-control
   ```
   Optional overrides: `GEMINI_MODEL` and `GEMINI_LOCATION`. The code defaults are `gemini-3.5-flash` and `global`.
7. The function finds the Storage bucket from Firebase's own config (`FIREBASE_CONFIG`). New projects use `<project>.firebasestorage.app`, not `<project>.appspot.com`.

A deployed function serves only one database (`prod-exp-control`). A UAT backend would need its own function deployment.

## Part 4: Vercel
1. Import the GitHub repo `carlos-a-sanchez/exp-con` at vercel.com. `vercel.json` handles build settings.
2. Add environment variables (Production, and Preview if wanted):
   - `VITE_USE_EMULATORS=false`
   - `VITE_FIRESTORE_DATABASE_ID=prod-exp-control` (use `uat-exp-control` for a UAT or Preview environment)
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID=expense-control-d0dcd`
   - `VITE_FIREBASE_STORAGE_BUCKET=expense-control-d0dcd.firebasestorage.app`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
3. The build command is `vite build`, which skips type checking. Run `npm run build` locally first to catch type errors.
4. Deploy.
5. In the Firebase console under Authentication, Settings, Authorized domains, add your `*.vercel.app` domain and any custom domain.
6. Test on the live site: sign in and scan a receipt.

## Local development with AI
`functions/.env.local` (git-ignored) controls the emulator:
```
RECEIPT_EXTRACTOR=fake        # default in the emulator, no AI, no cost
# RECEIPT_EXTRACTOR=gemini    # real AI
# GEMINI_API_KEY=...          # key from aistudio.google.com
# GEMINI_MODEL=gemini-3.5-flash
```
Without `GEMINI_API_KEY`, `gemini` mode uses Vertex with your gcloud credentials. The API key is ignored outside the emulator. Restart `npm run dev:emulators` after editing, because the emulator only reads the file at startup. Run the emulators with `npm run dev:emulators`; the script passes `--project demo-exp-con`.

## Verified and not verified
- Verified: the deploys succeeded, the function runs as the service account above, and `gemini-3.5-flash` answers on Vertex in `global` with a text prompt.
- Not verified: a full receipt scan on the deployed site, with an image and the JSON schema.
