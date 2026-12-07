# Form Killer

**Fills in web forms for you — and always stops before Submit.**

A local-first Chrome extension (Manifest V3) that does the typing in the
admin screens that eat your day — directory claim flows, Meta Business
Manager, Google Cloud, Search Console — inside *your own* logged-in browser
session, and then stops. The final click on Submit / Save / Pay is always a
human's. That stop is a hard product rule, not a setting (see `SPEC.md` §1
and `extension/lib/guardrails.js`).

## Layout

- `SPEC.md` — the v1 spec (architecture, flows, monetization shape, scope).
- `extension/` — the MV3 extension: side panel, content script, service
  worker, the guardrails module and the React-safe fill engine.
- `hosted/` — the hosted tier: one Next.js API route (`/api/fill-plan`) with
  a BYOK toggle; Supabase + Stripe behind the $15–$19/mo upgrade (test mode
  only — no LIVE objects).
- `playbooks/` — seeded admin-torture playbooks (YAML): directory claim
  flows, Meta Business Manager, Google Cloud OAuth/API setup, Google Search
  Console.

## Try the scaffold

Load `extension/` as an unpacked extension (chrome://extensions → Developer
mode → Load unpacked), open any form page, click the Form Killer action to
open the side panel, Scan, enter values, Fill — then notice what it refuses
to touch.

## License

AGPLv3 — see `LICENSE`. One freemium extension serves the free tier and the
hosted upgrade.
