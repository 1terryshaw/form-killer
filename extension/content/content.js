// content.js — the page-side broker. Answers the side panel's requests
// using the fill engine; performs no network calls and no autonomous work.
(function () {
  'use strict';

  var E = window.FormKillerFillEngine;

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return;
    if (msg.type === 'fk:capture') {
    // Read the values currently in the page's fillable fields (e.g. after the
    // user let Chrome autofill a form) so the panel can offer them as a
    // profile. Sensitive fields are excluded by discovery, as always.
    sendResponse({ fields: engine.readValues() });
    return true;
  }
  if (msg.type === 'fk:scan') {
      sendResponse({ fields: E.discoverFields(), humanSteps: E.discoverHumanSteps() });
      return true;
    }
    if (msg.type === 'fk:fill') {
      var results = [];
      (msg.plan || []).forEach(function (step) {
        results.push({ index: step.index, result: E.fillField(step.index, step.value) });
      });
      sendResponse({ results: results });
      return true;
    }
  });
})();
