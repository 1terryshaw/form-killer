// POST /api/fill-plan — the hosted planner (v1 stub).
//
// Contract (see SPEC.md §2): the extension sends FIELD METADATA (names,
// labels, types) plus the user's goal in plain words. It never sends field
// values the user hasn't approved for this request. The route returns a
// proposed fill plan (field index -> value intent) for the user to approve
// in the side panel. The route cannot fill anything itself and has no path
// to submission — the extension's guardrails are the only filler.
//
// BYOK: if the request carries `x-formkiller-byok` (the user's own model API
// key), it is used for this request only and never stored or logged.
// Otherwise the request must belong to a hosted subscriber (Supabase auth +
// Stripe-backed plan check) and is metered. Both checks are TODO stubs in
// this kickoff scaffold — no LIVE Stripe objects exist or may be created
// without Terry's separate GO.
//
// Billing prep (test mode; Terry, Dec 6 2026): hosted = $19/mo ($190/yr)
// with a 7-day free trial — trial_period_days=7 on the subscription, card
// upfront, auto-convert at day 7, one-click cancel. The trial clock starts
// on the user's FIRST hosted planner use, not at install: this route's
// first authenticated hosted call is the natural trigger point when the
// billing wiring lands.
import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface FieldMeta {
  index: number;
  tag: string;
  type?: string;
  name?: string;
  id?: string;
  label?: string;
}

export async function POST(req: NextRequest) {
  const byok = req.headers.get('x-formkiller-byok');
  const auth = req.headers.get('authorization');

  if (!byok && !auth) {
    return NextResponse.json(
      { error: 'unauthorized', detail: 'Bring your own key (BYOK) or sign in with a hosted plan.' },
      { status: 401 },
    );
  }

  let body: { goal?: string; fields?: FieldMeta[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }
  if (!body.goal || !Array.isArray(body.fields) || body.fields.length === 0) {
    return NextResponse.json({ error: 'goal and fields are required' }, { status: 422 });
  }

  // TODO (post-kickoff): call the model with (goal, field metadata) and map
  // its answer onto field indexes. Until then the stub echoes an empty plan
  // with the mode it WOULD have used, so the extension's contract is testable
  // end to end without any key or spend.
  return NextResponse.json({
    plan: [],
    mode: byok ? 'byok' : 'hosted',
    note: 'planner stub — no model call made',
  });
}
