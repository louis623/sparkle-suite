# Calendar Upcoming count

- PR #243 uses the Calendar range response to show the rep-wide count of future scheduled shows. The viewed month still determines the This month card.
- Eleven focused tests, changed-file lint, and the local build passed. Repository-wide lint reported 367 existing errors. Codex made zero application page loads.
- Smoke Preview rollback target before the alias move is `dpl_2F4Jms2Y9KK1pgi9UtpSxS9vqKWo`. Rocky can verify the count at `/nic-nac?section=show-calendar` by switching between months with different totals using a dedicated Smoke reviewer account.
- Open Brain capture was unavailable.
