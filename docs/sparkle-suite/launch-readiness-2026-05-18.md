# Sparkle Suite Launch Readiness - 2026-05-18

## Ready for demo

- Operator runbook: `docs/sparkle-suite/demo-launch-runbook-2026-05-18.md`.
- Browser smoke walkthrough: `docs/sparkle-suite/browser-smoke-walkthrough-2026-05-18.md`.
- Sparkle Suite Control Center intake foundation now exists at `/control-center/intake`, reusing the existing operator-gated prelaunch intake data, Scout/Scribe visibility, and launch-gate readiness.
- Control Center intake now uses an Active Work Board skeleton instead of a count-heavy pipeline scoreboard, keeping the current build, agent touchpoint, attention state, and next action visible without sending email, SMS, Stripe, or SignWell actions.
- Control Center operators can mark eligible prelaunch leads as selected for a manual contact batch. This only updates the waitlist `lead_status`; it does not send email, SMS, Stripe checkout, SignWell agreements, or live queue actions.
- Control Center waitlist now has an `All leads` / `Contact batch view` filter plus a read-only manual roster so selected prelaunch leads can be worked as a group before any outreach automation exists.
- Control Center operators can mark selected batch leads as `contacted` after manual outreach. This is another state-only waitlist update with a dedicated `Contacted view`; it does not send provider traffic or advance calendar, Stripe, SignWell, SMS, or live queue work.
- Control Center operators can mark contacted leads as `meeting_scheduled` after Louis manually books the setup conversation. This only updates waitlist state and keeps calendar invites, transcript capture, SMS, email, Stripe, SignWell, and live queue actions operator-led.
- Control Center operators can mark scheduled waitlist conversations as `conversation_complete` after the manual setup call. This only records waitlist state; transcript import, profile drafting, Start Work decisions, calendar, SMS, email, Stripe, SignWell, and live queue work remain separate operator-led steps.
- Control Center operators can mark conversation-complete waitlist leads as `setup_profile_drafted` after a manual setup profile draft exists. This only records waitlist state; profile writeback, Start Work decisions, payment, agreements, build readiness, and live queue work remain separate operator-led steps.
- Control Center operators can mark drafted setup profiles as `start_work_ready` after Louis approves the profile for the Start Work decision lane. This only records waitlist state; Stripe, SignWell, build readiness, payment collection, agreements, and live queue work remain behind their own explicit gates.
- Control Center intake now starts with a compact company snapshot row for Comms, Needs attention, Leads, Reps, In build, Monthly net, and PMCS. The first version uses trusted intake/waitlist counts where available and shows `Please connect` for sources that are not wired yet.
- Control Center also includes a Client Roster placeholder for production clients after launch; expanded client dossiers are intentionally future work.
- Control Center waitlist cards now default to a compact lead overview: name, joined date, and confirmation status. Operator details and state-only actions stay available behind each card's expandable details area.
- The public prelaunch path stays low-friction at `/prelaunch`; `/prelaunch/intake` redirects back to `/prelaunch` so the internal setup-intake form is not presented as a public prelaunch signup step.
- Stripe subscription checkout and billing portal routes now return actionable configuration errors and use the authenticated rep identity for checkout metadata.
- Stripe webhook handling has focused coverage for signature-gated subscription updates.
- `npm run smoke:stripe:webhook-test-config` now checks Stripe test-mode webhook endpoint configuration with a read-only provider call.
- `npm run smoke:stripe:webhook-local-signature` now proves the running local app accepts a correctly signed Stripe webhook payload without contacting Stripe or changing subscription state.
- The guarded `stripe:live-prices` helper checks the approved $49.99 monthly price. Creating a missing price still requires `--apply` and an approval timestamp.
- `npm run stripe:ensure-live-webhook -- --env-file <ignored-production-env> --target https://www.yoursparklesuite.com --json` is available for live webhook endpoint readiness once a live Stripe key is installed; creating/updating a live webhook endpoint requires `--apply` plus an approval timestamp.
- SignWell agreement onboarding can build a sandbox payload and blocks live sends unless `SIGNWELL_ALLOW_LIVE_SEND=true`.
- SignWell sandbox provider smoke is implemented as `npm run smoke:signwell:sandbox-provider`; it requires `SIGNWELL_SANDBOX_PROVIDER_CALL=true`, `test_mode=true`, `draft=true`, and `send_email=false`.
- Demo account seed planning is repeatable by `DEMO_REP_EMAIL`, includes 2 upcoming shows, 10 listings, 5 audience members, and no live-provider actions.
- `npm run smoke:demo -- --category local_static` now executes a provider-free static smoke check against the demo seed shape.
- `npm run smoke:demo -- --category local_static --json` emits a machine-readable report without env secrets or dotenv noise.
- `npm run smoke:demo -- --category supabase_demo --json` has been run for `louis+sparkle-demo@neonrabbit.net`; it seeded the account and verified demo login/read access.
- `npm run smoke:demo -- --category local_app --json` has been run against `http://localhost:3000`; it verified `/api/nic-nac/me` and the `/nic-nac` shell for the demo rep.
- `npm run stripe:demo-price -- --json` prepares a single $49.99/month test price and prints `STRIPE_PRICE_FOUNDER_MONTHLY`.
- `npm run smoke:demo -- --category stripe_test --json` requires the monthly price ID.
- Checkout fulfillment leaves the schedule ID and founder duration empty.
- `npm run smoke:launch -- --categories local_static,stripe_test --json --write-report` is available for a repeatable safe aggregate smoke report.
- `npm run smoke:demo -- --category stripe_local_routes --json` passed against `http://localhost:3000`, creating Stripe test-mode checkout and portal sessions only.
- Suite must confirm the monthly price ID in each environment before release.
- Protected Vercel Preview `https://sparkle-suite-2chlrqw8y-louis-2849s-projects.vercel.app` passed demo auth, Nic-Nac shell, Stripe test checkout session, and Stripe test portal session smoke through authenticated `vercel curl`.
- Most recently smoke-tested protected Vercel Preview `https://sparkle-suite-lxmbprga8-louis-2849s-projects.vercel.app` passed with a temporary rotated demo password, verifying demo auth, Nic-Nac shell, Stripe test checkout session, and Stripe test portal session through authenticated `vercel curl`.
- `npm run smoke:launch:preview-temp-demo -- --target https://sparkle-suite-lxmbprga8-louis-2849s-projects.vercel.app` passed on 2026-05-19 for the most recently smoke-tested protected preview; report: `.local/launch-smoke-results/launch-preview-2026-05-19T18-26-00-116Z.json`.
- Production deploy `https://sparkle-suite-nomj5q272-louis-2849s-projects.vercel.app` is aliased to `https://www.yoursparklesuite.com` and passed public-domain route smoke for demo auth, Nic-Nac shell, Stripe test checkout session, and Stripe test portal session; report: `.local/launch-smoke-results/launch-preview-2026-05-19T20-21-18-744Z.json`.
- Production deploy `https://sparkle-suite-172smwbr3-louis-2849s-projects.vercel.app` from commit `e7826cf` is aliased to `https://www.yoursparklesuite.com` and passed public-domain route smoke for demo auth, Nic-Nac shell, Stripe test checkout session, and Stripe test portal session; report: `.local/launch-smoke-results/launch-preview-2026-05-19T21-16-46-317Z.json`.
- Vercel env now has `SIGNWELL_API_KEY`, `SIGNWELL_API_BASE_URL`, and `SIGNWELL_TEMPLATE_ID` in Development and Preview for `codex/sparkle-cross-phase-hardening`; `SIGNWELL_TEMPLATE_RECIPIENT_PLACEHOLDER=Client` is set in Development, branch Preview, and Production.
- `npm run smoke:demo -- --category signwell_sandbox --json` passed for `louis+sparkle-demo@neonrabbit.net`, building a non-sending payload with `send_email=false`.
- `npm run smoke:signwell:live-preflight` passed on 2026-05-18 for `louis+sparkle-demo@neonrabbit.net`, building a live-like non-sending payload with `send_email=false`, `test_mode=false`, production SignWell base URL mode, and `SIGNWELL_ALLOW_LIVE_SEND` unset.
- The guarded live preflight requires the configured monthly ID to match its approved live value.
- `npm run smoke:nic-nac:paid-preflight` passed on 2026-05-18 with approved requests capped at 1, `NIC_NAC_ALLOW_PAID_SMOKE` unset, and `paid_calls_executed=false`.
- `npm run smoke:demo -- --category stripe_test --json` requires the monthly price ID.
- `npm run smoke:launch:restored` passed on 2026-05-18 for `local_static`, `local_app`, `stripe_test`, `stripe_local_routes`, and `signwell_sandbox`; report: `.local/launch-smoke-results/launch-local-2026-05-18T21-54-56-095Z.json`. The restored batch now also includes `stripe_webhook_local_signature` for future runs.
- Local browser walkthrough passed on 2026-05-18 for demo login, `/nic-nac` shell, Trade Board demo data, Calendar demo shows, customer roster, Account Billing, Stripe test checkout cancel/return, and Stripe test billing portal reachability/return by browser back.
- Account Billing now exposes Stripe portal access when a Stripe test customer exists before subscription activation, so the local browser smoke can verify the portal without completing a checkout charge.

## Launch path map

```mermaid
flowchart LR
  A["Build launch path"] --> B["Local automated smoke"]
  B --> C["Local browser walkthrough"]
  C --> D["Protected preview CLI route smoke"]
  D --> E["Protected preview in-browser walkthrough"]
  E --> F["First-client pilot"]
  F --> G["Controlled provider live checks"]
  G --> H["Broader launch"]

  B -. "PASS: local_static, local_app, stripe_test, stripe_local_routes, signwell_sandbox" .-> B1["Done"]
  C -. "PASS: login, Nic-Nac shell, demo data, test checkout, test portal" .-> C1["Done"]
  D -. "PASS: protected preview via vercel curl" .-> D1["Done"]
  E -. "CURRENT GATE: needs Louis/Vercel SSO or approved preview access" .-> E1["Next"]
  G -. "PARTIAL: SignWell sandbox provider passed; one paid Nic-Nac request passed; live SMS/SignWell/Stripe still gated" .-> G1["Later"]
```

## P0 launch blockers

- Telnyx 10DLC approval is still pending. Do not attach `+19044383050` or send live SMS until campaign approval and number attachment are confirmed.
- Live Stripe readiness still requires an authorized preflight of the $49.99/month price and the production webhook.
- Stripe test webhook endpoint configuration now exists for `https://www.yoursparklesuite.com/api/stripe/webhook`. Louis approved installing the generated secret into Vercel Production on 2026-05-19, Production was redeployed from clean commit `5606fb0`, and public-domain route smoke passed afterward.
- Live SignWell sends are not approved. Sandbox/dry-run payloads and live preflight are ready, but real agreements require explicit Louis approval.
- One paid Nic-Nac public-domain smoke request has run under Louis's $5 stop cap and passed. Any additional paid Nic-Nac requests still need an explicit scope/request-count approval.

## P1 onboarding blockers

- Demo login smoke no longer requires Louis to know or type the demo password when using `npm run smoke:launch:preview-temp-demo -- --target <preview-url>`; that helper rotates a temporary password for the run and does not print it. Set a stable customer-facing password only when the demo account is ready to share outside internal testing.
- Suite must verify Stripe mode and the monthly price ID before any authorized checkout smoke.
- Protected preview browser checkout walkthrough is documented but still needs a final in-browser pass with Louis/Vercel SSO and test-mode Stripe only.
- Vercel Deployment Protection remains enabled for browser access; authenticated `vercel curl` smoke passes on the latest preview, while browser walkthrough still needs Louis/Vercel SSO or an approved private bypass path.
- SignWell live preflight has passed. Keep `SIGNWELL_ALLOW_LIVE_SEND` unset unless Louis explicitly approves recipient, template, and timing for a real send.

## P2 post-launch polish

- Protected preview in-browser walkthrough remains before first-client pilot.
- Add a compact admin view link list for the demo rep once Louis chooses the first-user launch scope.

## Provider status

- Stripe checkout uses a single monthly item and fulfillment creates no subscription schedule.
- Stripe live webhook setup helper is available as `npm run stripe:ensure-live-webhook`; it defaults to read-only and requires `--apply` plus an approval timestamp before creating or updating a live webhook endpoint.
- `npm run smoke:launch -- --categories local_static,stripe_test --json --write-report` passed on 2026-05-19 with the itemized Stripe test prices; report: `.local/launch-smoke-results/launch-local-2026-05-19T16-20-01-436Z.json`.
- `npm run stripe:ensure-test-webhook -- --target https://www.yoursparklesuite.com --apply --write-secret-file .local\stripe-test-webhook-www.secret --json` created the Stripe test-mode endpoint for `https://www.yoursparklesuite.com/api/stripe/webhook` on 2026-05-19 with the required subscription events. The generated secret is stored only in ignored local storage.
- `npm run smoke:stripe:webhook-test-config` passed on 2026-05-19 for `https://www.yoursparklesuite.com`, reporting `endpoint matched=true`, `endpoint_status=enabled`, and `missing_events=none`.
- Louis approved replacing Vercel Production `STRIPE_WEBHOOK_SECRET` on 2026-05-19. Production was redeployed from clean commit `5606fb0` after the env change; public-domain route smoke passed against `https://www.yoursparklesuite.com`.
- `npm run stripe:live-prices -- --env-file .local\vercel-production.env --json` stopped safely because Production `STRIPE_SECRET_KEY` is still test mode. No live Stripe prices were created.
- `npm run smoke:stripe:webhook-local-signature` passed on 2026-05-19 against `http://localhost:3000`, using a synthetic signed Stripe event with `provider_call=none` and `subscription_state_changed=false`.
- `tests/stripe-webhook-route.test.ts` covers fulfillment without creating a subscription schedule.
- Supabase schema application completed on 2026-05-19. Local remote-history placeholder migrations were added for previously remote-only versions (`021`, `023`, `025`, `030`, `034`, `035`, `036`, `037`) so `supabase db push` could safely apply `20260513172454_ss_prelaunch_payment_gates.sql` and `20260519154500_ss_pricing_referrals.sql`. Verification passed for `reps.referral_code`, subscription pricing metadata columns, `sparkle_suite_intake_submissions.referral_code`, and `rep_referrals`.
- Fresh Vercel Preview deployed on 2026-05-19: `https://sparkle-suite-lxmbprga8-louis-2849s-projects.vercel.app`. Build passed. Protected preview route smoke passed after rotating a temporary demo password in-memory; do not put demo passwords in docs, commits, screenshots, or chat.
- SignWell: sandbox/dry-run payload and live preflight readiness implemented and passed with `send_email=false`; live send remains parked behind `SIGNWELL_ALLOW_LIVE_SEND=true` and explicit approval.
- SignWell sandbox provider contact passed on 2026-05-19 after a read-only template fetch showed the template recipient placeholder is `Client`. The successful provider smoke created a test-mode draft document with `send_email=false`, `draft=true`, `test_mode=true`, and no live agreement email.
- Production was redeployed from clean commit `e7826cf` on 2026-05-19 after SignWell draft-mode hardening and the `Client` placeholder env update. Public-domain route smoke passed afterward.
- Telnyx: live SMS parked until 10DLC approval and number attachment.
- Nic-Nac: one approved paid public-domain smoke request ran on 2026-05-19 against `https://www.yoursparklesuite.com/api/nic-nac` with a $5 stop cap; it returned HTTP 200, produced a stream, and stopped after exactly one request.
- Supabase: demo seed and login/read smoke passed for `louis+sparkle-demo@neonrabbit.net`; visible counts were reps=1, listings=10, shows=2, audience=5.

## Recommended first-user launch scope

- Launch with one seeded demo rep first.
- Local restored smoke, local browser walkthrough, protected preview CLI route smoke, and public production-domain route smoke have passed; next first-client readiness gate is protected preview or production in-browser verification.
- Keep SMS live sends, live SignWell sends, live Stripe charges, and paid Nic-Nac smoke out of the first pass unless Louis approves each provider scope separately.
