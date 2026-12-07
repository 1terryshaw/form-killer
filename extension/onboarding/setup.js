// setup.js — first-run profile setup on a full tab. Chrome does not offer
// its autofill on chrome-extension:// pages (a Chrome platform rule), so
// this page is type-it-once; the capture-from-page flow in the panel covers
// the no-typing path. Saves into the same browser-local profile the side
// panel reads, then offers an explicit exit back to the form tab.
'use strict';

var statusEl = document.getElementById('status');

// The side panel does not exist on this tab (Terry, round 7): ask the
// background to disable it for this tab on every load — creation path,
// restored tab, reused tab, any path. On this tab the user sees only the
// form, the saved state, and Back to your form.
try {
  chrome.runtime.sendMessage({ type: 'fk:disable-panel' });
} catch (e) { /* the creation-time call is the backstop */ }

// Prefill from an existing profile if there is one.
chrome.storage.local.get(['fk_profile'], function (data) {
  var profile = (data && data.fk_profile) || {};
  document.querySelectorAll('#setup-form input').forEach(function (el) {
    if (profile[el.dataset.key]) el.value = profile[el.dataset.key];
  });
});

document.getElementById('save').addEventListener('click', function () {
  var profile = {};
  document.querySelectorAll('#setup-form input').forEach(function (el) {
    if (el.value) profile[el.dataset.key] = el.value;
  });
  if (!Object.keys(profile).length) {
    statusEl.textContent = 'Nothing to save yet — fill in at least one field.';
    return;
  }
  chrome.storage.local.get(['fk_profile'], function (data) {
    var merged = Object.assign({}, (data && data.fk_profile) || {}, profile);
    chrome.storage.local.set({ fk_profile: merged }, function () {
      // Loud, explicit end state (feedback rule): the save shows exactly
      // what happened and the one way out — back to the form.
      statusEl.textContent = 'Saved — ' + Object.keys(profile).length + ' detail(s) are now in your Form Killer profile.';
      document.getElementById('saved').hidden = false;
      document.getElementById('save').hidden = true;
      // The return is the dominant action when a form tab was recorded;
      // without one, the saved state says the next step in plain words
      // instead of offering a button that goes nowhere (Terry, round 3).
      chrome.storage.local.get(['fk_return_tab'], function (d2) {
        var hasTab = !!(d2 && d2.fk_return_tab);
        document.getElementById('back-to-form').hidden = !hasTab;
        document.getElementById('saved-next').hidden = hasTab;
      });
    });
  });
});

// Exit: return to the tab the user was filling (the panel recorded it when
// it opened this page) and close this tab. Without a recorded tab, closing
// alone hands focus back to the previous tab.
document.getElementById('back-to-form').addEventListener('click', function () {
  chrome.storage.local.get(['fk_return_tab'], function (data) {
    var target = data && data.fk_return_tab;
    // Setup lives in a popup window (round 8): closing the WINDOW is the
    // exit there; in a plain tab (fallback), closing the tab is.
    var closeMe = function () {
      if (chrome.windows && chrome.windows.getCurrent && chrome.windows.remove) {
        chrome.windows.getCurrent(function (win) {
          if (win && win.id != null && win.type === 'popup') { chrome.windows.remove(win.id); return; }
          chrome.tabs.getCurrent(function (me) { if (me) chrome.tabs.remove(me.id); });
        });
      } else {
        chrome.tabs.getCurrent(function (me) { if (me) chrome.tabs.remove(me.id); });
      }
    };
    if (!target) { closeMe(); return; }
    chrome.tabs.get(target, function (tab) {
      if (chrome.runtime.lastError || !tab) { closeMe(); return; }
      if (chrome.windows && chrome.windows.update && tab.windowId != null) {
        chrome.windows.update(tab.windowId, { focused: true });
      }
      chrome.tabs.update(target, { active: true }, function () { closeMe(); });
    });
  });
});
