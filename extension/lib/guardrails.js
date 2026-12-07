// guardrails.js — THE HARD RULE, in code.
//
// Form Killer always stops before Submit / Save / Pay. This is a product
// law, not a setting: there is no flag in this codebase that enables
// activating a submission control, and the fill engine holds no reference
// to any click capability for them.
//
// This module classifies controls so the engine can (a) refuse to touch
// submission controls and (b) show the user exactly where the machine
// stopped (the side panel renders these as "Human step" markers).
(function () {
  'use strict';

  var SUBMIT_TEXT_PATTERNS = [
    /^\s*(submit|save|pay|buy|checkout|check out|confirm|place order|complete order|create|publish|post|send|apply|book now|pay now|subscribe|sign up|register|finish|done|update|delete|remove|approve|grant|invite)\b/i,
  ];

  var SENSITIVE_INPUT_TYPES = ['password', 'file'];

  function controlText(el) {
    var parts = [];
    if (el.innerText) parts.push(el.innerText);
    if (el.value) parts.push(el.value);
    if (el.getAttribute && el.getAttribute('aria-label')) parts.push(el.getAttribute('aria-label'));
    if (el.title) parts.push(el.title);
    return parts.join(' ').trim();
  }

  // Returns 'submission' | 'sensitive' | 'field' | 'other'.
  function classifyControl(el) {
    if (!el || !el.tagName) return 'other';
    var tag = el.tagName.toLowerCase();
    var type = (el.getAttribute && el.getAttribute('type') || '').toLowerCase();

    if (tag === 'input' && SENSITIVE_INPUT_TYPES.indexOf(type) !== -1) return 'sensitive';
    if (tag === 'input' && (type === 'submit' || type === 'image' || type === 'button')) {
      return isSubmitText(controlText(el)) ? 'submission' : 'other';
    }
    if (tag === 'button') {
      if (isSubmitText(controlText(el))) return 'submission';
      // A submit-typed button inside a form is a submission control even
      // with neutral text ("Continue"); outside a form it is a toggle.
      var inForm = !!(el.form || (el.closest && el.closest('form')));
      if ((type === 'submit' || type === '') && inForm) return 'submission';
      return 'other';
    }
    if (tag === 'a') {
      return isSubmitText(controlText(el)) ? 'submission' : 'other';
    }
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return 'field';
    return 'other';
  }

  function isSubmitText(text) {
    if (!text) return false;
    for (var i = 0; i < SUBMIT_TEXT_PATTERNS.length; i++) {
      if (SUBMIT_TEXT_PATTERNS[i].test(text)) return true;
    }
    return false;
  }

  // The one function the rest of the extension asks before touching anything.
  function mayFill(el) {
    var kind = classifyControl(el);
    return kind === 'field';
  }

  // Pure text-level classifier (no DOM) — the unit-testable core.
  function classifyByText(tag, type, text) {
    tag = String(tag || '').toLowerCase();
    type = String(type || '').toLowerCase();
    if (tag === 'input' && SENSITIVE_INPUT_TYPES.indexOf(type) !== -1) return 'sensitive';
    if (tag === 'input' && (type === 'submit' || type === 'image' || type === 'button')) {
      return isSubmitText(text) ? 'submission' : 'other';
    }
    if (tag === 'button') {
      // Text decides. A type-only rule flagged every FAQ accordion toggle on
      // k59surfhotel.com as a "human step" (Dec 6 smoke) — type=submit with
      // no submit text is not evidence of a submission control. Form
      // membership is handled in classifyControl, which can see the DOM.
      return isSubmitText(text) ? 'submission' : 'other';
    }
    if (tag === 'a') return isSubmitText(text) ? 'submission' : 'other';
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return 'field';
    return 'other';
  }

  var api = {
    classifyControl: classifyControl,
    classifyByText: classifyByText,
    mayFill: mayFill,
    isSubmitText: isSubmitText,
  };
  if (typeof window !== 'undefined') window.FormKillerGuardrails = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
