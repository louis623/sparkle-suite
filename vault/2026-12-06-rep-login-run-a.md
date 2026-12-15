# Rep login Run A

- Draft PR #258 on `codex/account-password-finder` continues from `597b98cfc3724e62b9e831f0ea7ef76768e8c537` and retains Adventure commit `6e022d9bc2c5ff4856f6f6c8bcf79d469d51ba65`.
- Corrected migration `20261206213239` was reapplied only on Suite Smoke. SQL verified the caller-scoped boolean and restricted grants. Apply the corrected migration to Suite Live before a separately approved Live release.
- The roster uses the matching Suite database and accepts active and trialing customer entitlements, including comped reps. The account card updates the Finder sign-in note and confirms first-time password setup.
- Previous shared Suite Smoke alias deployment for rollback is `dpl_8T4Wxx4xqvzE4aEqLBQBoLhAUSrD`.
- Next action is Rocky's Smoke review using synthetic reps at `/nic-nac?section=account` and validation of the paired Finder reconciliation flow. Codex performed code-level checks only.
