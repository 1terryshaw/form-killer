# Form Killer — v1 Spec

**One-liner:** A local-first Chrome extension that fills in web forms for you — field mapping and data entry done by the machine, the final click always done by the human.

**Status:** built to submission readiness (Dec 6, 2026) — playbook runner, profiles, planner settings, tests and browser smoke all green. NOT launched. Chrome Web Store submission, Stripe LIVE objects, and any public launch require Terry's separate GO. See SUBMISSION.md for the GO-ready package.

**License:** AGPLv3 (see `LICENSE`). Open-source SaaS: the extension and the hosted service code live in this one repo.

---

## 1. The Hard Rule (product law, not a setting)

**Form Killer always stops before Submit / Save / Pay.** There is no toggle, no "pro mode," no per-playbook override. The fill engine has *no capability* to activate a submission control:

- The content script never dispatches click events to buttons, inputs of type submit/image, or elements with submit/save/pay semantics (see `extension/lib/guardrails.js` for the classification).
- The engine's action vocabulary is exactly: *read field metadata, set a field's value, dispatch the input/change events a real user's typing would produce, scroll a field into view, highlight a control as a human step.*
- Controls classified as submission controls are rendered in the side panel as **⛔ Human step** markers so the user sees precisely where the machine stopped and why.

This is the trust proposition of the product: it does the typing, never the committing. It is also what makes running inside the user's own logged-in session acceptable — the extension can prepare work in Meta Business Manager or Google Cloud, but a human being presses every consequential button.

## 2. Architecture

```
┌──────────────────────────── Chrome (user's own browser, user's own sessions) ─┐
│  Side Panel (extension/sidepanel)                                             │
│    • pick a playbook / ad-hoc mode   • review the proposed field map          │
│    • supply values (paste, profile, or AI-proposed)  • press FILL             │
│  Content Script (extension/content)                                           │
│    • discovers fields (DOM scan)     • applies the fill plan (React-safe)     │
│    • guardrails: submission controls are classified, never activated          │
│  Service Worker (extension/background)                                        │
│    • panel lifecycle, message routing, NO network calls of its own            │
└───────────────────────────────────────────────────────────────────────────────┘
            │  (hosted tier only, and only when the user opts in per-fill)
            ▼
┌──────────────────────────── Hosted tier (hosted/) ────────────────────────────┐
│  ONE Next.js API route on Vercel: POST /api/fill-plan                         │
│    Input:  field metadata (names, labels, types — never values the user      │
│            hasn't approved sending) + the user's goal in plain words          │
│    Output: a fill plan (field → value intent) the panel shows for approval    │
│  BYOK toggle: free/OSS users bring their own model API key (sent per-request, │
│  never stored server-side). Hosted subscribers ($19/mo) use our key,      │
│  metered via Supabase; billing via Stripe.                                    │
└───────────────────────────────────────────────────────────────────────────────┘
```

**Local-first means:** with no account, no key, and no network, the extension still works — the user (or a saved profile/playbook) supplies values, the panel proposes the field map from DOM metadata alone, and the fill is entirely local. The hosted tier only *proposes better mappings*; it is never required to fill.

## 3. Core flows

### 3.1 Playbook fill (the flagship flow)
1. User navigates to the target admin (already logged in — their session, their credentials; the extension never sees passwords).
2. User opens the side panel, picks a playbook (e.g. *Meta Business Manager — add a user*).
3. The content script scans the page; the panel shows the playbook's steps with matched fields and the values to be entered (from the playbook's inputs the user just supplied).
4. User presses **Fill this step**. The engine fills; submission controls are marked ⛔.
5. User reviews on the page itself, clicks the real Submit/Save themselves, advances the playbook.

### 3.2 Ad-hoc fill
User describes the job ("fill this claim form with my business details"), supplies values or a saved profile; the panel maps fields by label/name heuristics locally, or via the hosted planner when enabled. Same hard stop.

### 3.3 React-safe fill (technical requirement)
Modern admin UIs (Meta, Google) are React apps: setting `.value` directly is invisible to their state. The engine therefore uses the native property setter + `input`/`change` event sequence a real keyboard produces (see `extension/lib/fill-engine.js`), and verifies the value stuck by re-reading the field. Fields that reject programmatic fill are reported as manual steps, never forced.

## 4. Playbooks

A playbook is a YAML file in `/playbooks`: target hosts, an ordered list of steps, each step's fields (by intent — label patterns, not brittle selectors alone), the values to request from the user, and the **human step** that ends it. Seeded in this kickoff:

- `directory-claim-flow.yaml` — our own directories' claim + list-your-business flows (the dogfood target).
- `meta-business-manager.yaml` — Business Manager admin chores (users, assets, verification starts).
- `google-cloud-oauth.yaml` — Google Cloud project + OAuth/API setup (the setup gauntlet every integration makes us run).
- `google-search-console.yaml` — property adds and verification prep.

## 5. Monetization shape (design only in v1)

- **Free / open-source:** the extension from this repo, local fills unlimited, BYOK for AI mapping.
- **Hosted ($19/mo, annual $190):** our API key + hosted planner, saved profiles/playbooks sync (Supabase), priority playbooks. Stripe billing — LIVE objects created on Terry's launch GO (Dec 6, 2026).
- **Founding 1,000 (Terry, Dec 6, 2026):** the first 1,000 hosted subscribers pay **$9/mo (annual $90)**, locked for as long as the subscription stays active — grandfathered, no expiry, no reversion. Implemented as gated founding prices in Stripe (price_1UjkJsB4nhVx1nmUafJCi8IV / price_1UjkJsB4nhVx1nmUs6RqdbPB on the live product); the checkout wiring serves founding prices while the redemption count is under 1,000 and list prices after. The 7-day trial converts at $9 while the cap lasts, $19 after it fills.
- **Hosted free trial (Terry, Dec 6, 2026): 7 days.** Card upfront; auto-converts at day 7 unless cancelled; cancel in one click. **The trial clock starts on the user's first hosted planner use, not at install.** Encoded as `trial_period_days=7` on the hosted subscription (set at checkout/subscription creation, alongside the first-use start rule the billing wiring must honour). Conversion price is the subscriber's locked price — $9 for Founding 1,000 members while the cap lasts, $19 after.
- **One extension listing** on the Chrome Web Store serves both tiers (freemium) — submission is out of scope for the kickoff.

## 6. Privacy posture

- Runs in the user's session but never reads cookies, never captures passwords (password fields are classified manual-only and are never filled), never phones home in local mode.
- Hosted planner receives field *metadata* and the user's stated goal — values are sent only when the user approves the specific request in the panel, and BYOK keys transit per-request and are never persisted server-side.
- No analytics in v1.

## 6b. Integration target — the universal slot (ratified by Terry, Dec 6, 2026)

Site Health's lead-magnet proposal defines a **universal slot** whose contract is now locked across all directories — including the 6 health routers and the 5 register routers that stayed up under the Track 1 pull. Form Killer v1 designs against that slot as its defined integration surface on our own properties:

- When FK is ready, it drops straight into the slot; the slot contract (as specified in Site Health's proposal) is the target — FK does not invent its own embed shape on fleet properties.
- Site Health owns the slot rollout and coordinates with this desk where it touches platform-side properties.
- This changes no v1 scope: spec + scaffold stand; Chrome Web Store submission, Stripe LIVE, and launch remain behind Terry's separate GO.

## 7. v1 scope lines

**In:** MV3 scaffold (side panel + content script + service worker), guardrails module, React-safe fill engine, playbook format + 4 seeded playbooks, hosted API route stub with BYOK toggle, spec.
**Out (needs Terry's GO):** Chrome Web Store submission, Stripe LIVE, public launch, any hosted deployment beyond a local/dev stub.
