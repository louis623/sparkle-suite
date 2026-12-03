# Sign-up discount autosave follow-up

- Draft PR #250 on `codex/signup-discount-simplify`, starting at `487f07e8b2719b370c8a1467d4bd8da627ed0f13`.
- Workspace autosave keeps the switch and invalid input in the draft while preserving the last saved code. Explicit Off still saves. Off shows a hint above the editable settings.
- The two targeted files passed all 23 tests. Typecheck and build passed. Edited files retain existing lint findings only.
- Codex page loads totaled zero. No deployment or data change. Next, Suite can deploy the PR head to Smoke for Rocky to check typo-while-On and explicit Off while the typo is still visible.
