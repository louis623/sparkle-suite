# Rep login round 2 Run A

- Suite PR #258 returns valid, unambiguous Finder roster entries alongside skipped IDs and reasons. The Finder validator requires a nonblank slug, so rows without one are skipped. Pagination advances by rows read.
- Four focused route checks passed, including a bad row before a good row on separate pages. Changed-file lint and the local build passed.
- Smoke review uses the shared `sparkle-suite-smoke.vercel.app` alias. The previous deployment and rollback target is `dpl_3gSYFBVxKakhMUJDjNjcjfB5Lv7N`. Rocky owns page review, and the separate Finder run owns reconciliation and dry-run counts.
