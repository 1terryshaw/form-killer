# Navigation simplification — PROPOSAL, awaiting Terry's nod (Dec 6, 2026)

Status: **RULED IN by Terry (Dec 6, round 2) and BUILT.** Taste calls resolved under "fewest choices, least to learn": footer links are TEXT ("Your details · Settings"), and the fill item carries NO special styling — one list, one pattern, first position is emphasis enough.

## The problem (Terry's words, live test Dec 6)

Two ways into the same scanner — the "This page" tab AND the "Fill out this
stupid form" dropdown item — is "giving too many choices", and the tab bar
itself ("those buttons across the top") may not need to exist at all.

## The proposal

1. **The tab bar goes away as peer navigation.** No Tasks / This page /
   Profile / Settings tabs across the top.
2. **The home screen IS the "What do you want to do?" list.** One list:
   the tasks, with "Fill out this stupid form" first. Picking the fill item
   leads into the scan flow *in context* (same screen, the flow replaces the
   list, with a plain "← Back to the list" affordance).
3. **"This page" disappears as a tab.** It exists only as the flow behind
   the fill item.
4. **Profile and Settings demote to small utility links** — a quiet footer
   row ("Your details · Settings"), not peer destinations. They open as
   simple views with a back affordance, same as the fill flow.

## What does NOT change

- The profile-first gate and the post-scan next-step line (built Dec 6)
  work identically in the new shell — the gate appears in the fill flow
  before the scan, wherever the flow lives.
- Tasks, the step-progress UI, capture-from-page (moves under "Your
  details"), the setup page, and every engine/guardrail behaviour.
- Storage keys, playbooks, pricing, the never-submit rule.

## What the build touches

- `extension/sidepanel/panel.html`: tab bar + sections restructure into a
  home view + three flow views (fill, details, settings).
- `extension/sidepanel/panel.js`: tab-switching retires; a tiny showView()
  replaces it; the dropdown's `__this_page__` path becomes showView('fill')
  + scan (gate first, as now).
- `panel.css`: footer utility row; back affordance.

## Open questions for Terry

- Footer links or small icons for Your details / Settings?
- Should the task list show the fill item visually distinct (it is the
  "just do it for this page" action vs. the guided tasks)?
