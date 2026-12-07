// fill-engine.js — React-safe field filling, and nothing else.
//
// The engine's whole vocabulary: discover fields, set a value the way a
// real keyboard would (native setter + input/change events, so React and
// friends register it), verify the value stuck, report back. It contains
// NO code path that activates a button — see guardrails.js for the law.
(function () {
  'use strict';

  var G = window.FormKillerGuardrails;

  // The section a control belongs to: a fieldset legend, else the nearest
  // heading above it. Used to group checkboxes ("Dietary requirements") and
  // to tell duplicate buttons apart ("Book Now" — near which heading?).
  function sectionLabel(el) {
    try {
      var fs = el.closest && el.closest('fieldset');
      if (fs) {
        var lg = fs.querySelector('legend');
        if (lg) return String(lg.innerText || '').trim().slice(0, 80);
      }
      var node = el;
      while (node && node !== document.body) {
        var prev = node.previousElementSibling;
        while (prev) {
          if (/^H[2-5]$/.test(prev.tagName)) return String(prev.innerText || '').trim().slice(0, 80);
          var h = prev.querySelector && prev.querySelector('h2, h3, h4, h5, legend');
          if (h) return String(h.innerText || '').trim().slice(0, 80);
          prev = prev.previousElementSibling;
        }
        // The cue may be the container's OWN heading — a section title
        // sitting above the control inside the same ancestor (the shape
        // the live K59 page uses; the sibling-only walk missed it and the
        // hints fell back to "#1 / #2"). Take the last heading inside this
        // ancestor that still precedes the control.
        if (node.querySelectorAll) {
          var hs = node.querySelectorAll('h1, h2, h3, h4, h5, legend');
          for (var i = hs.length - 1; i >= 0; i--) {
            var txt = String(hs[i].innerText || '').trim();
            if (txt && (el.compareDocumentPosition(hs[i]) & Node.DOCUMENT_POSITION_PRECEDING)) {
              return txt.slice(0, 80);
            }
          }
        }
        node = node.parentElement;
      }
      // Last cue: a labelled landmark around the control.
      var host = el.closest && el.closest('section[aria-label], article[aria-label], form[aria-label], form[name]');
      if (host) {
        var lab = host.getAttribute('aria-label') || host.getAttribute('name') || '';
        if (lab) return String(lab).trim().slice(0, 80);
      }
    } catch (e) { /* context is a nicety, never a blocker */ }
    return '';
  }

  function describeField(el) {
    var label = '';
    if (el.id) {
      var lab = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
      if (lab) label = lab.innerText || '';
    }
    // Radios and checkboxes are usually wrapped in their <label>; the
    // wrapping label's text is the option's name ("Yes, pick me up").
    if (!label && el.closest) {
      var wrap = el.closest('label');
      if (wrap) label = wrap.innerText || '';
    }
    if (!label && el.getAttribute) label = el.getAttribute('aria-label') || el.placeholder || '';
    var d = {
      tag: el.tagName.toLowerCase(),
      type: (el.getAttribute && el.getAttribute('type')) || '',
      name: el.getAttribute && el.getAttribute('name') || '',
      id: el.id || '',
      label: String(label).trim().slice(0, 120),
    };
    // A select's choices belong to the field description: the panel mirrors
    // the page's own options instead of offering a blank box (Terry's K59
    // live test — Room Type showed nothing to choose from).
    if (d.tag === 'select') {
      d.options = [];
      for (var i = 0; i < el.options.length && i < 60; i++) {
        d.options.push({ value: el.options[i].value, text: String(el.options[i].text || '').trim() });
      }
    }
    // A radio's own value identifies which option of its group it is; the
    // panel groups radios by name and fills the chosen one.
    if (d.type === 'radio' || d.type === 'checkbox') {
      d.value = el.getAttribute('value') || 'on';
      d.section = sectionLabel(el);
    }
    return d;
  }

  function discoverFields() {
    var els = document.querySelectorAll('input, select, textarea');
    var fields = [];
    els.forEach(function (el, idx) {
      if (!G.mayFill(el)) return;
      // Scope discovery to actual form controls: a control that belongs to
      // no form — the classic CSS nav-toggle checkbox, a stray header search
      // box — is not a field anyone is filling. Same form-membership
      // discipline as the human-step classifier (K59 live test, Dec 6: a
      // "nav-toggle" checkbox was offered as a fillable field).
      if (!(el.form || el.closest('form'))) return;
      var d = describeField(el);
      d.index = idx;
      fields.push(d);
    });
    return fields;
  }

  function discoverHumanSteps() {
    var els = document.querySelectorAll('button, input[type="submit"], input[type="image"], a');
    var steps = [];
    els.forEach(function (el) {
      if (G.classifyControl(el) === 'submission') {
        steps.push({
          text: (el.innerText || el.value || '').trim().slice(0, 80),
          context: sectionLabel(el),
        });
      }
    });
    return steps;
  }

  function setNativeValue(el, value) {
    var proto = el.constructor && el.constructor.prototype;
    var descriptor = proto && Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
  }

  // Fill one field by its discovery index. Returns a result object; never
  // throws for an unfillable field — it reports it as a manual step.
  function fillField(index, value) {
    var els = document.querySelectorAll('input, select, textarea');
    var el = els[index];
    if (!el) return { ok: false, reason: 'field_gone' };
    if (!G.mayFill(el)) return { ok: false, reason: 'guardrail_' + G.classifyControl(el) };

    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.focus();

    if (el.tagName.toLowerCase() === 'select') {
      var matched = false;
      for (var i = 0; i < el.options.length; i++) {
        if (el.options[i].value === value || el.options[i].text === value) {
          el.selectedIndex = i;
          matched = true;
          break;
        }
      }
      if (!matched) return { ok: false, reason: 'option_not_found' };
    } else if ((el.getAttribute('type') || '') === 'checkbox' || (el.getAttribute('type') || '') === 'radio') {
      var want = value === true || value === 'true' || value === 'on';
      if (el.checked !== want) el.click(); // toggling a checkbox is a field edit, not a submission
      return { ok: el.checked === want, reason: el.checked === want ? '' : 'toggle_failed' };
    } else {
      setNativeValue(el, value);
    }

    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));

    var stuck = el.tagName.toLowerCase() === 'select' ? true : el.value === value;
    return { ok: stuck, reason: stuck ? '' : 'value_did_not_stick' };
  }

  // Current values of the discovered fields (for the capture-to-profile
  // flow). Sensitive fields never appear here — discovery excludes them.
  function readValues() {
    return discoverFields().map(function (f) {
      var el = document.querySelectorAll('input, select, textarea')[f.index];
      return {
        index: f.index, tag: f.tag, type: f.type, name: f.name, id: f.id,
        label: f.label, value: el ? String(el.value || '') : '',
      };
    }).filter(function (f) { return f.value; });
  }

  window.FormKillerFillEngine = {
    discoverFields: discoverFields,
    discoverHumanSteps: discoverHumanSteps,
    fillField: fillField,
    readValues: readValues,
  };
})();
