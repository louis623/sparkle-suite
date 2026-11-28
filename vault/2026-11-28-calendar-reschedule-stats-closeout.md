# Calendar rescheduling and show counts

- PR #243 adds a time-only Reschedule action, separate monthly Cancelled and Completed cards, and a rep-scoped all-time completed count. The existing versioned edit and confirmation handle rescheduling one show in a series.
- Smoke migration `20261128205530_calendar_completed_show_stats.sql` backfilled 46 retained completions. Two triggers count future completions in the same transaction as the show write. Retention leaves the count intact.
- The 223 focused tests, changed-file lint, and local build passed. Repository-wide lint reported 367 errors in unchanged files. Codex ran zero application page loads.
- Rocky's review path is `https://sparkle-suite-smoke.vercel.app/nic-nac?section=show-calendar`. Open a synthetic recurring show, select Reschedule, enter a new start, and select Save new time. Check the success toast, the unchanged sibling shows and show details, and the six stat cards on a phone. Use the same action to restore the fixture's original time.
- Smoke alias rollback target before this release was `dpl_AL4RBz7Te7AgV2zH5CZHc6db7keg`. Open Brain capture was unavailable.
