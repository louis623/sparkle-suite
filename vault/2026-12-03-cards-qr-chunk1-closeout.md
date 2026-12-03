# December 3, 2026 — Cards & QR shop, chunk 1

- Draft review stacks on PR #247 at `05556bca`. The changes cover navigation copy, postcard portrait controls and print copy, optional back-line fit, and the full-size print preview.
- Steps 1–4 match the base byte-for-byte. The regression test checks the existing controls, prices, proof gates, and both print products with synthetic data.
- Smoke preview only. The separate combined branch keeps the merged sign-up discount. No migration or browser session was used.
- Rocky's Smoke check starts at `/nic-nac?section=card-qr` with a synthetic rep. Check the Tools label, both products, Thank You with and without a portrait, both full-size sides, the print PDF, and QR scanning. Use a desktop half-screen and the 344 px phone width. Close the dialog and reopen the tool to reset the preview. Leave checkout unopened.
