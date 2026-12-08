# December 6 — Account password card and Finder roster

- Scope is Suite Smoke. The branch starts at Adventure commit `6e022d9bc2c5ff4856f6f6c8bcf79d469d51ba65` and the rollback target is `dpl_7mmRU3NPR32MeXFo9ukNWUSNKHpP`.
- Workspace Account distinguishes setting from changing a password, with per-field visibility controls and the Finder sign-in line. Password status returns an authenticated boolean. Migration `20261206213239` is recorded on Suite Smoke.
- The private `GET /api/internal/finder/rep-roster` matches Finder's reconcile contract and reads active paying customer reps from Suite Smoke. Server configuration uses `SPARKLE_FINDER_TO_SUITE_ROSTER_TOKEN`.
- Seven focused tests, changed-file lint, typecheck, and the build passed. The draft PR records deployment provenance. Rocky owns browser review, and the paired roster settings and runtime remain to be verified.
