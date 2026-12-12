# 0010 Enabling gemini usage

## Original issue
Scan Ticket only worked with a fake extractor (`RECEIPT_EXTRACTOR=fake` in `functions/.env.local`). We wanted to use real AI locally, while keeping a way to run without it. The code only knew Vertex AI, which needs Google Cloud credentials and a real project. The emulator runs under the fake project `demo-exp-con`, so Vertex was not practical locally.

After enabling a Gemini API key, scanning failed with `ReceiptError: internal [500]`. The cause was that `gemini-2.5-flash` returned a 404 from the Gemini API: "no longer available to new users".

## Actions taken
1. `functions/src/index.ts`: the extractor is now chosen as follows.
   - Emulator, default or `RECEIPT_EXTRACTOR=fake`: fake extractor (no AI, no cost).
   - Emulator, `RECEIPT_EXTRACTOR=gemini` with `GEMINI_API_KEY`: Gemini API using the key.
   - Emulator, `RECEIPT_EXTRACTOR=gemini` without a key: Vertex AI with gcloud credentials.
   - Deployed on Firebase: always Vertex AI. The API key is ignored there.
2. Created an API key at aistudio.google.com and put it in `functions/.env.local`, which is git-ignored:
   ```
   RECEIPT_EXTRACTOR=gemini
   GEMINI_API_KEY=<key>
   GEMINI_MODEL=gemini-3.5-flash
   ```
   To go back to no AI, set `RECEIPT_EXTRACTOR=fake`.
3. Diagnosed the 500 by calling the Gemini API directly with the key. The key was valid, but the model was retired for new users. `gemini-3.5-flash` and `gemini-3.5-flash-lite` both answered.
4. Added an optional `GEMINI_MODEL` env var, read in `index.ts`, so the model can change without a code change.
5. Restarted `npm run dev:emulators`, because the emulator only reads `.env.local` on startup.

## Notes
- The deployed function still uses the code default `gemini-2.5-flash` on Vertex. Check it is still available in the project region before deploying, or set `GEMINI_MODEL` in the function environment.
- Vercel only serves the UI. See `Vercel-Deployment.md`.
