# Christmas hero autoplay follow-up

- PR #246 continues from `e531c4643f94a33938892293dec311c1638d1946`. The two Christmas controllers now start muted playback on load without relying on estimated connection speed. Reduced motion, explicit Save-Data, and the Play fallback remain in effect.
- The 16 controller tests, typecheck, and production build passed. Codex made zero application page loads. The PR records the preview deployment and rollback details.
- Previous shared Smoke target `dpl_95dBuuLkxYtFZN4deSRJmapfZVAv`. Fall Owl review ID `fall_owl_harvest_moon`.
- Next review is Rocky's untouched-load desktop and phone check. Revert the temporary `17f5c17b` allowlist before merge.
