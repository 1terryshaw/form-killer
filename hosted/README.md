# Form Killer — hosted tier (scaffold)

One Next.js app, one API route: `app/api/fill-plan/route.ts`.

- **BYOK mode:** free/open-source users send their own model API key in the
  `x-formkiller-byok` header. Used per-request, never stored, never logged.
- **Hosted mode ($15–$19/mo):** Supabase Auth identifies the user; a Stripe
  subscription (test mode only in this kickoff — **no LIVE objects**) gates
  the plan; usage is metered in Supabase.
- The route only *proposes* fill plans from field metadata. It cannot fill,
  click, or submit anything — the extension's guardrails are the only filler,
  and they never activate submission controls.

Run locally: `npm install && npm run dev` (from this folder).
