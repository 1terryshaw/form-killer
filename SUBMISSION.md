# Form Killer — GO-Ready Package (for Terry's single decision)

**State:** built to submission readiness on the existing authorization. Everything below the line marked GATED has not been done and will not be done without the GO.

## What's built and verified

- **The extension (MV3)** — side panel + content script + service worker:
  - **Playbook runner:** the 4 seeded playbooks (directory claim flows, Meta Business Manager, Google Cloud OAuth/API setup, Google Search Console) are compiled from `/playbooks` YAML into the extension; the panel walks steps, collects the playbook's inputs, maps fields on the live page, fills on command, and shows each step's ⛔ human step.
  - **Ad-hoc mode:** scan any form, supply values, fill.
  - **Profiles:** reusable details saved in the browser only (chrome.storage.local), prefilling playbook inputs and ad-hoc fields.
  - **Planner settings:** Local (default, nothing leaves the browser) / BYOK (user's own key, stored only in their browser) / Hosted. The hosted call sends field *metadata* + the goal — never unapproved values.
  - **The hard rule, enforced in code:** the fill engine has no path to activate a submission control; password/file inputs are never filled; submission controls are classified and surfaced as ⛔ Human steps.
- **Onboarding:** a full-tab setup page (autocomplete attributes present and verified) — but Chrome does not offer its autofill on chrome-extension:// pages (platform rule, confirmed in Terry's Dec 6 live test), so the setup page is type-it-once with a loud saved state and a "Back to your form" exit. Plus **capture-from-page**: on any form the user just let Chrome autofill, one click under "Your details" reads the filled values (sensitive fields excluded, as always), maps them to profile slots (each field feeds exactly one slot), and saves after review. The panel's manual form remains as fallback.
- **Verification:** unit tests 7/7 (guardrail classification incl. Submit/Save/Pay patterns; mapper matching, no field-stealing, unmatched reported not guessed). Browser smoke (real Chromium, test claim form): 3/3 fields mapped and filled, password untouched, **form not submitted, "Save draft" button detected as a human step and not clicked**.
- **Hosted tier (code only):** the single Next.js `/api/fill-plan` route with the BYOK toggle; stub planner response so the contract is testable end-to-end. No deployment, no Stripe objects.
- Icons, store-listing copy (below), privacy posture per SPEC §6. AGPLv3.

## Store listing draft

- **Name:** Form Killer — fills forms, never submits
- **Summary:** Form Killer does the typing in the admin screens that eat your day — claim flows, Meta Business Manager, Google Cloud, Search Console — inside your own logged-in session, and always stops before Submit, Save, or Pay. The final click is always yours. Hosted tier: Founding 1,000 — the first 1,000 subscribers pay $9/mo, locked for as long as they stay subscribed (list $19/mo).
- **Permissions justification:** `activeTab` (fill only the tab you're looking at), `storage` (your profile/settings, in your browser), `sidePanel` (the UI). The fill script is the declared content script (matches https pages only); no `scripting` permission and no optional host permissions are requested (removed in 0.1.1). No data collection; no analytics in v1.

## What the GO unlocks, step by step

1. **Chrome Web Store submission** — needs a Chrome Web Store developer account (one-time **US$5** registration, Terry's Google account + payment). I prepare the package (.zip is built), listing, and screenshots; submission itself fires only on the GO. Review typically takes days; rejection risk is low but real (single-purpose + permissions are clean).
2. **Hosted tier deployment** — deploy `hosted/` to Vercel (existing account, no new spend expected at this scale), wire Supabase (existing fleet project) for accounts/metering.
3. **Stripe LIVE objects** — create the hosted plan's live product/prices — **price decided Dec 6, 2026: $19/mo, annual $190** (Terry's ladder rule) — and connect checkout. **Founding 1,000 (Terry, Dec 6, 2026): the first 1,000 hosted subscribers pay $9/mo ($90/yr), locked while subscribed** — implemented as gated founding prices on the live product (the cap enforced in the checkout wiring against the metering count). The 7-day free trial (`trial_period_days=7`: card upfront, auto-converts at day 7 unless cancelled, one-click cancel; the trial clock starts on the user's first hosted planner use, not at install) converts at the subscriber's locked price — $9 while the founding cap lasts, $19 after. LIVE objects created Dec 6, 2026 on Terry's launch GO: product prod_VlFiNEapEatitW; list $19/mo price_1UjjCeB4nhVx1nmUqTQyqYH8, $190/yr price_1UjjCeB4nhVx1nmUR1YEksCH; founding $9/mo price_1UjkJsB4nhVx1nmUafJCi8IV, $90/yr price_1UjkJsB4nhVx1nmUs6RqdbPB.
4. **Public launch** — the listing goes public, the repo goes public (AGPLv3), announcement posts (Terry's channels, his call).

## What Terry would be committing to

- US$5 one-time developer registration.
- A public AGPLv3 codebase (anyone may fork; the hosted tier is the moat).
- The standing product rule stays: no build ever submits on a user's behalf — that's the brand promise, not a v1 limitation.

## Not in this package

Marketing/launch posts, any outreach. (Pricing is settled: $19/mo list, $190/yr; Founding 1,000 at $9/mo, $90/yr, locked.) The email send-hold is untouched by all of this.
