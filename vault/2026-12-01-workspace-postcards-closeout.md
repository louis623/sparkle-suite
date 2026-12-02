# Workspace postcards draft

- Based on verified production tip `5472142f2e4e`. Candidate branch `codex/workspace-postcards-v5` is registered for Suite Smoke Preview. Remove the registration before merge.
- Added the 4×6 v5 product, 27 theme recipes, official Fontshare Rose Quartz faces at render time, Stripe test checkout, and the Louis-to-Amelia approval path. The separate card and free flyer paths were covered by focused regressions.
- Migrations 20261201150000 through 20261201150400 passed a local fake-row Postgres check. Apply them in order to Suite Smoke after a successful preview deployment.
- Smoke alias recorded at `dpl_Hpo4SFpkFtVuzpM95Y8zKSLV2MSM` before the deployment attempt. The draft PR holds the deployment receipt and rollback.
- Rocky owns the Smoke checklist. Codex made zero page loads.
