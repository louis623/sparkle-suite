# Calendar upgrade, Step 1

- Started from verified Sparkle Suite tip `190427092031ea2038b3292bca6a3a822c187b92`. The Step 1 work is on PR branch `codex/calendar-upgrade-step-1`.
- Added the Calendar month read, five-step editor, and create/edit/cancel/undo. Step 1b installs M4 to complete scheduled shows after the end time plus 30 minutes and purge completed or cancelled shows after 90 days. Calendar displays past-grace shows as Past.
- Production build and type check passed. Calendar tests and two local browser fixture loads passed. The verified base already has drift in the support route manifest and four Dashboard lint errors.
- M4 installs the function without running it or scheduling a job. The reviewed job script is `scripts/enable-calendar-event-retention-cron.sql`. The first Live run and cron require Louis's separate approval of M4 by name.
