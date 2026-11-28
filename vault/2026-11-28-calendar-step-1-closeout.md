# Calendar upgrade, Step 1

- Started from verified Sparkle Suite tip `190427092031ea2038b3292bca6a3a822c187b92`. The Step 1 work is on PR branch `codex/calendar-upgrade-step-1`.
- Added the Calendar month read, five-step editor, create/edit/cancel/undo, and Mark done. M3 is in `scripts/cleanup-past-scheduled-calendar-events.sql`. No database cleanup or migration was run.
- Production build and type check passed. Calendar tests and two local browser fixture loads passed. The verified base already has drift in the support route manifest and four Dashboard lint errors.
- The PR branch is absent from the Smoke allowlist. Live was untouched. Next session should resolve Smoke branch authorization, verify the six flows on an isolated Smoke rep, and keep the separate M3 approval and Step 2 scope.
- The Open Brain capture tool was unavailable in this session.
