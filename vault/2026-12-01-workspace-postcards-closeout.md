# Workspace postcards draft

- Based on verified production tip `5472142f2e4e`. Candidate branch `codex/workspace-postcards-v5` is registered for Suite Smoke Preview. Remove the registration before merge.
- Added the 4×6 v5 product, 27 theme recipes, official Fontshare Rose Quartz faces at render time, Stripe test checkout, and the Louis-to-Amelia approval path. The separate card and free flyer paths were covered by focused regressions.
- Migrations 20261201150000 through 20261201150400 passed a local fake-row Postgres check. Apply them in order to Suite Smoke after a successful preview deployment.
- Smoke alias recorded at `dpl_Hpo4SFpkFtVuzpM95Y8zKSLV2MSM` before the deployment attempt. The draft PR holds the deployment receipt and rollback.
- Rocky owns the Smoke checklist. Codex made zero page loads.

## December 2 checkout failure follow-up

- PR #247 returns JSON for Stripe session creation failures and unexpected Cards & QR errors. Checkout shows the message below the button for both products.
- Both targeted test files passed all 25 tests and TypeScript passed. Codex made zero application page loads. Suite owns the Smoke deployment and records the alias rollback ID.
