# payrollpilot-frontend

React UI for the PayrollPilot POC. A user uploads a client's payroll file, confirms the column mapping, reviews the
findings, fixes the file in Excel, uploads it again, signs off and reads the change-set. The UI talks to the API of
the separate repository `payrollpilot-backend`. Synthetic data only.

## What you need

- Node.js 22.18 or later. `npm test` runs the TypeScript test files directly, with Node's built-in type stripping.
  Tested with Node 24.
- The backend, running on http://localhost:8000. See "Run" in the backend README.

## Run

1. Start the backend. In `payrollpilot-backend`, run `docker compose up -d --build`.
2. Install the packages: `npm install`.
3. Start the dev server: `npm run dev`.
4. Open the address that Vite prints, by default http://localhost:5173.

Use `npm run dev` for the app. The dev server forwards every `/api/...` request to http://localhost:8000
(`vite.config.ts`). A static build from `npm run build` has no such proxy.

## Try it

1. Choose the user in the top bar, "Acting as": `ana` has both clients, `bruno` has `co-andes` only.
2. On the start page, choose the client, the period December 2026 and a file. The seed approves June to November
   2026, so December is the first open period. Use the files in `payrollpilot-backend/examples/`. Its README gives
   the expected findings of each file.
3. The first file of a client asks you to confirm every column. Map "Ret. mensual" (co-andes) and "Retribuzione
   lorda" (it-lumen) to `base_salary`. The model can propose `ignore` for "Ret. mensual". The next files of the same
   client match the saved mapping and go directly to review.
4. On the review screen, read the findings. Download the highlighted copy, fix it in Excel, and upload it as the next
   round.
5. When nothing blocks, sign off. Then read the change-set.

CAUTION: A sign-off closes December for that client. To test December again, reset the backend data (see "Reset the
data" in the backend README).

## Test

1. Run the unit tests: `npm test`. They test the logic of the screens (`src/*.test.ts`) and need no backend.
2. Check the types and build: `npm run build`. It runs `tsc --noEmit`, then writes the production build to `dist/`.
