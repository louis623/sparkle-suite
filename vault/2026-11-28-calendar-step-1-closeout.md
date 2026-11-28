# Calendar upgrade, Step 1

- Started from verified Sparkle Suite tip `190427092031ea2038b3292bca6a3a822c187b92`. The Step 1 work is on PR branch `codex/calendar-upgrade-step-1`.
- Added the Calendar month read, five-step editor, and create/edit/cancel/undo. Step 1b installs M4 to complete scheduled shows after the end time plus 30 minutes and purge completed or cancelled shows after 90 days. Calendar displays past-grace shows as Past.
- Production build and type check passed. Calendar tests and two local browser fixture loads passed. The verified base already has drift in the support route manifest and four Dashboard lint errors.
- M4 installs the function without running it or scheduling a job. The reviewed job script is `scripts/enable-calendar-event-retention-cron.sql`. The first Live run and cron require Louis's separate approval of M4 by name.

## Step 1b Smoke result

- [PR #243](https://github.com/louis623/sparkle-suite/pull/243) at application commit `be07a4a0d628535df86b8da93f1bcfbb8c62f50c` reached Ready on Smoke Preview `dpl_HpcR2ftf8e5SoH2tD2YuCUqa3ApN`. Fourteen focused tests, TypeScript, changed-file lint, and the production build passed.
- M4 migration `20261128172948` was recorded on Smoke. The function was installed only. Live and its cron were untouched.
- The browser access host was unavailable. Signed-in Smoke stopped at zero of six loads, before creating fixtures or invoking retention. The preview-only branch allowance remains pending a successful Smoke pass.
- Open Brain capture was unavailable. Next session should resume on this exact preview with a dedicated paid Smoke rep, then remove the allowance in its own commit if the six checks pass.
