// mapper.js — pure field-mapping logic (no DOM), shared by the side panel
// and the unit tests. Given the discovered field descriptors and a list of
// intents (from a playbook step, or the user's ad-hoc values), produce a
// fill plan: [{ index, value, intent, confidence }].
//
// Matching is deliberately conservative: an intent maps only when a field's
// label/name/id clearly carries one of its patterns. Unmatched intents are
// reported back so the panel can mark them as manual steps — a wrong
// auto-fill is worse than an honest gap.
(function () {
  'use strict';

  function normalize(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function fieldHaystack(field) {
    return normalize([field.label, field.name, field.id, field.type].join(' '));
  }

  // Score one field against one intent's patterns. 0 = no match.
  function scoreField(field, patterns) {
    var hay = fieldHaystack(field);
    if (!hay) return 0;
    var best = 0;
    (patterns || []).forEach(function (p) {
      var needle = normalize(p);
      if (!needle) return;
      if (hay === needle) best = Math.max(best, 100);
      else if (hay.indexOf(needle) !== -1) best = Math.max(best, 80);
      else {
        // token overlap fallback (e.g. pattern "email address" vs label "Email")
        var tokens = needle.split(' ');
        var hits = tokens.filter(function (t) { return hay.split(' ').indexOf(t) !== -1; }).length;
        if (tokens.length && hits === tokens.length) best = Math.max(best, 60);
        else if (hits > 0) best = Math.max(best, 20 * hits);
      }
    });
    // type affinity: an email intent on an email input is a strong tell
    if (field.type === 'email' && (patterns || []).some(function (p) { return normalize(p).indexOf('email') !== -1; })) {
      best = Math.max(best, 90);
    }
    if (field.type === 'tel' && (patterns || []).some(function (p) { return normalize(p).indexOf('phone') !== -1; })) {
      best = Math.max(best, 90);
    }
    return best;
  }

  // A field's input type is ground truth about what it holds. An email
  // input accepts only email-bearing intents; a tel input only
  // phone-bearing ones. (Live-claim defect, Dec 6 2026: the claim page's
  // "Business Email" input was claimed by the business-name intent —
  // pattern "business" — because it was scored before the email intent,
  // and the business name landed in the email box.)
  function typeGate(field, intent) {
    var pats = (intent.patterns || []).map(normalize).join(' ');
    if (field.type === 'email') return pats.indexOf('email') !== -1;
    if (field.type === 'tel') return pats.indexOf('phone') !== -1 || pats.indexOf('tel') !== -1;
    return true;
  }

  // Value intents never map to controls that don't hold a value: the
  // claim page's marketing checkbox ("Yes, email me…") took the email
  // intent on label text alone. Selects stay eligible — the engine sets
  // them by option value and fails honestly when no option matches.
  var NON_VALUE = { checkbox: 1, radio: 1, file: 1, password: 1, hidden: 1, submit: 1, button: 1 };
  function isTextual(field) {
    return !NON_VALUE[field.type || 'text'];
  }

  // intents: [{ key, patterns: [...], value }] -> { plan, unmatched }
  // Assignment is global, best pairs first — never first-come-first-served:
  // intent order in a playbook must not let a weaker match steal a field
  // from a stronger one.
  function buildPlan(fields, intents) {
    var pairs = [];
    (intents || []).forEach(function (intent, ii) {
      (fields || []).forEach(function (field) {
        if (!isTextual(field) || !typeGate(field, intent)) return;
        var s = scoreField(field, intent.patterns);
        if (s >= 60) pairs.push({ score: s, ii: ii, index: field.index, intent: intent });
      });
    });
    pairs.sort(function (a, b) { return b.score - a.score; });
    var usedFields = {};
    var usedIntents = {};
    var plan = [];
    pairs.forEach(function (p) {
      if (usedFields[p.index] || usedIntents[p.ii]) return;
      usedFields[p.index] = true;
      usedIntents[p.ii] = true;
      plan.push({ index: p.index, value: p.intent.value, intent: p.intent.key, confidence: p.score });
    });
    var unmatched = [];
    (intents || []).forEach(function (intent, ii) {
      if (!usedIntents[ii]) unmatched.push({ intent: intent.key, bestScore: 0 });
    });
    return { plan: plan, unmatched: unmatched };
  }

  var api = { normalize: normalize, scoreField: scoreField, buildPlan: buildPlan };
  if (typeof window !== 'undefined') window.FormKillerMapper = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
