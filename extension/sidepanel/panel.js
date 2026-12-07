// panel.js — Form Killer side panel: playbook runner with progress, ad-hoc
// fill, profile (incl. Chrome-autofill onboarding + capture-from-page), and
// plain-language planner settings. All fills go through the content script;
// submission controls are never touched (guardrails live page-side too).
'use strict';

var M = window.FormKillerMapper;
var PLAYBOOKS = window.FORMKILLER_PLAYBOOKS || [];
var state = {
  fields: [], playbook: null, profile: {}, settings: { mode: 'local' },
  stepDone: {}, capturedProfile: null,
};
var statusEl = document.getElementById('status');
var statusDetailEl = document.getElementById('status-detail');
function setStatus(t) {
  statusEl.textContent = t;
  if (statusDetailEl) statusDetailEl.hidden = true;
}
// After any extension update/reload, tabs that were already open hold an
// orphaned content script and every message to them fails with a raw Chrome
// connection error. The cure is always the same — refresh the page — so say
// that, in plain words, and keep the raw error in small print for support.
function isConnectionError(err) {
  var m = String((err && err.message) || err || '');
  return /receiving end|establish connection|message port closed|no tab with id|tab was closed/i.test(m);
}
function setErrorStatus(context, err) {
  statusEl.textContent = isConnectionError(err)
    ? 'Form Killer was just updated — refresh this page, then scan again.'
    : context + ': ' + ((err && err.message) || err);
  if (statusDetailEl) {
    statusDetailEl.textContent = 'Details: ' + ((err && err.message) || err);
    statusDetailEl.hidden = false;
  }
}

function activeTab() {
  return chrome.tabs.query({ active: true, currentWindow: true }).then(function (tabs) { return tabs[0]; });
}
function send(type, extra) {
  return activeTab().then(function (tab) {
    var msg = { type: type };
    if (extra) Object.keys(extra).forEach(function (k) { msg[k] = extra[k]; });
    return chrome.tabs.sendMessage(tab.id, msg);
  });
}
function storageGet(keys) { return new Promise(function (res) { chrome.storage.local.get(keys, res); }); }
function storageSet(obj) { return new Promise(function (res) { chrome.storage.local.set(obj, res); }); }

/* ---------- views (nav restructure, Terry Dec 6: minimize choices) ----------
   No tab bar. Home is the one list; the fill flow, your details and settings
   are views you step into and back out of. Taste calls, resolved under
   "fewest choices, least to learn": footer links are TEXT, not icons (words
   need no decoding), and the fill item gets NO special styling in the list —
   one list, one pattern, first position is emphasis enough. */
var VIEWS = ['home', 'settings'];
var taskChosen = false;
function showView(name) {
  // 'fill' is the home screen with the fill front door showing (round 8):
  // home IS "What do you want to do?" + the dropdown + the selected task
  // beneath it. The front door and the playbook workspace never show at
  // the same time.
  var frontdoor = document.getElementById('fill-frontdoor');
  var workspace = document.getElementById('pb-workspace');
  if (name === 'fill') {
    frontdoor.hidden = false;
    workspace.hidden = true;
    name = 'home';
  } else if (name === 'home') {
    frontdoor.hidden = !!state.playbook;
    workspace.hidden = !state.playbook;
  }
  VIEWS.forEach(function (v) {
    document.getElementById('view-' + v).hidden = v !== name;
  });
  if (name === 'home') refreshOwnPage();
  window.scrollTo(0, 0);
}
// Form Killer's own pages (the setup tab, the options page) are not forms
// to fill: the panel says so and never offers Scan there (Terry, round 3 —
// he was offered "Scan this page" against the setup page itself).
function refreshOwnPage() {
  activeTab().then(function (tab) {
    var own = !!(tab && tab.url && tab.url.indexOf('chrome-extension://') === 0);
    var note = document.getElementById('own-page-note');
    if (note) note.hidden = !own;
    var scan = document.getElementById('scan');
    if (scan) scan.disabled = own;
  });
}
document.querySelectorAll('[data-back]').forEach(function (btn) {
  btn.addEventListener('click', function () { showView('home'); });
});
var taskChosen = false;
document.getElementById('link-settings').addEventListener('click', function (ev) {
  ev.preventDefault();
  hydrateProfileFields();
  showView('settings');
});
// The setup page opens in a full tab (Chrome constraint); remember which tab
// the user was filling so the setup page can send them straight back to it.
function openSetupPage() {
  activeTab().then(function (tab) {
    if (tab) storageSet({ fk_return_tab: tab.id });
    var url = chrome.runtime.getURL('onboarding/setup.html');
    // Quick setup opens in a popup window (Terry, round 8): popup windows
    // have no side panel BY CONSTRUCTION. The per-tab disable of rounds
    // 6-7 fired its calls and his live browser still showed the panel
    // beside setup twice — so the surface changed instead of the call
    // being repeated. (The background still disables the panel for any
    // ordinary tab that lands on the setup URL another way.)
    if (chrome.windows && chrome.windows.create) {
      return chrome.windows.create({ url: url, type: 'popup', width: 720, height: 920 });
    }
    return chrome.tabs.create({ url: url });
  }).then(function (winOrTab) {
    var t = winOrTab && winOrTab.tabs && winOrTab.tabs[0] ? winOrTab.tabs[0]
      : (winOrTab && winOrTab.url ? winOrTab : null);
    if (t && t.id && chrome.sidePanel && chrome.sidePanel.setOptions) {
      chrome.sidePanel.setOptions({ tabId: t.id, enabled: false });
    }
  });
}

/* ---------- human steps ---------- */
var scanHumanSteps = [];
var extraHumanSteps = [];
function renderHumanSteps(steps) {
  scanHumanSteps = steps || [];
  renderAllHumanSteps();
}
function renderAllHumanSteps() {
  var all = scanHumanSteps.concat(extraHumanSteps);
  var wrap = document.getElementById('human-wrap');
  var ul = document.getElementById('human-steps');
  ul.innerHTML = '';
  var counts = {};
  all.forEach(function (s) { var t = s.text || ''; counts[t] = (counts[t] || 0) + 1; });
  var seen = {};
  all.forEach(function (s) {
    var li = document.createElement('li');
    var text = s.text || '(unlabelled submission control)';
    if (counts[s.text || ''] > 1) {
      // Identical buttons ("Book Now" twice) get a location hint so they
      // are distinguishable: the section they sit in, else their order.
      seen[s.text || ''] = (seen[s.text || ''] || 0) + 1;
      text += s.context ? ' — near “' + s.context + '”' : ' — #' + seen[s.text || ''] + ' on the page';
    }
    li.textContent = text;
    ul.appendChild(li);
  });
  wrap.hidden = all.length === 0;
}

/* ---------- playbook runner ---------- */
var pbSelect = document.getElementById('pb-select');
PLAYBOOKS.forEach(function (pb, i) {
  var opt = document.createElement('option');
  opt.value = i;
  opt.textContent = pb.title || pb.name;
  pbSelect.appendChild(opt);
});
// First item in the list is the job most people actually came for: the form
// on the page they're standing on (Terry's live-test catch, Dec 6 2026).
var thisPageOpt = document.createElement('option');
thisPageOpt.value = '__this_page__';
thisPageOpt.textContent = 'Fill out this stupid form';
pbSelect.insertBefore(thisPageOpt, pbSelect.firstChild);
// Default state (Terry, round 7): the dropdown comes up with "Fill out this
// stupid form" already selected and its front-door view showing — the fill
// flow is the product's main event, and nobody should have to choose the
// same task twice. Other tasks' workspaces stay hidden until deliberately
// chosen (round 4 ruling stands for them).
pbSelect.value = '__this_page__';

function substitute(template, inputs) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, function (_, key) { return inputs[key] || ''; });
}
function currentInputs() {
  var inputs = {};
  document.querySelectorAll('#pb-inputs input').forEach(function (el) { inputs[el.dataset.key] = el.value; });
  return inputs;
}

function updateProgress() {
  var pb = state.playbook;
  if (!pb) return;
  var total = (pb.steps || []).length;
  var done = Object.keys(state.stepDone).filter(function (k) { return state.stepDone[k]; }).length;
  var wrap = document.getElementById('pb-progress');
  wrap.hidden = total === 0;
  document.getElementById('pb-progress-text').textContent =
    done === total && total > 0
      ? 'All ' + total + ' steps done — the final click on the site is yours.'
      : 'Progress: ' + done + ' of ' + total + ' steps done';
  document.getElementById('pb-progress-bar').style.width = total ? Math.round((done / total) * 100) + '%' : '0';
}

function markStepDone(idx, div) {
  state.stepDone[idx] = true;
  if (div) {
    div.classList.add('done');
    var h = div.querySelector('h3');
    if (h && !div.querySelector('.tick')) {
      var tick = document.createElement('span');
      tick.className = 'tick';
      tick.textContent = ' ✓';
      h.appendChild(tick);
    }
  }
  updateProgress();
}

function renderPlaybook() {
  if (!state.playbook) return;
  var pb = state.playbook;
  if (!pb) return;
  state.stepDone = {};
  document.getElementById('pb-hosts').textContent =
    'Works on: ' + (pb.hosts || []).join(', ') + ' — ' + (pb.purpose || '');
  var box = document.getElementById('pb-inputs');
  box.innerHTML = '';
  (pb.inputs || []).forEach(function (input) {
    var label = document.createElement('label');
    label.className = 'lbl';
    label.textContent = input.label;
    var el = document.createElement('input');
    el.type = 'text';
    el.dataset.key = input.key;
    el.value = state.profile[input.key] || '';
    box.appendChild(label);
    box.appendChild(el);
  });
  var stepsBox = document.getElementById('pb-steps');
  stepsBox.innerHTML = '';
  (pb.steps || []).forEach(function (step, idx) {
    var div = document.createElement('div');
    div.className = 'step';
    var h = document.createElement('h3');
    h.textContent = 'Step ' + (idx + 1) + ' of ' + pb.steps.length + ': ' + step.id.replace(/-/g, ' ');
    div.appendChild(h);
    if (step.note) {
      var note = document.createElement('p');
      note.className = 'hint';
      note.textContent = step.note;
      div.appendChild(note);
    }
    if (step.action === 'fill') {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Scan & fill this step';
      btn.addEventListener('click', function () { runFillStep(step, idx, div); });
      div.appendChild(btn);
      var out = document.createElement('p');
      out.className = 'unmatched';
      div.appendChild(out);
    } else {
      var doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'mark-done';
      doneBtn.textContent = 'Mark done';
      doneBtn.addEventListener('click', function () { markStepDone(idx, div); });
      div.appendChild(doneBtn);
    }
    if (step.human_step) {
      var human = document.createElement('p');
      human.className = 'human';
      human.textContent = 'Human step: ' + step.human_step;
      div.appendChild(human);
    }
    stepsBox.appendChild(div);
  });
  updateProgress();
}

function runFillStep(step, idx, div) {
  var inputs = currentInputs();
  var out = div.querySelector('.unmatched');
  setStatus('Scanning page…');
  send('fk:scan').then(function (res) {
    var fields = (res && res.fields) || [];
    renderHumanSteps((res && res.humanSteps) || []);
    var intents = (step.fields || []).map(function (f) {
      return { key: f.intent, patterns: f.label_patterns || [f.intent], value: substitute(f.value, inputs) };
    }).filter(function (i) { return i.value; });
    var mapped = M.buildPlan(fields, intents);
    if (!mapped.plan.length) {
      out.textContent = 'No fields matched on this page — fill this step manually, then mark it done.';
      setStatus('No matches for this step.');
      return;
    }
    return send('fk:fill', { plan: mapped.plan }).then(function (fillRes) {
      var failed = (fillRes.results || []).filter(function (r) { return !r.result.ok; });
      var notes = [];
      if (mapped.unmatched.length) notes.push('Not matched (manual): ' + mapped.unmatched.map(function (u) { return u.intent; }).join(', '));
      if (failed.length) notes.push(failed.length + ' field(s) rejected the fill — marked manual.');
      out.textContent = notes.join(' ');
      if (!failed.length) markStepDone(idx, div);
      var okCount = (fillRes.results || []).filter(function (r) { return r.result.ok; }).length;
      setStatus('Filled ' + okCount + ' field(s) on this page for this step — the final click is yours.');
    });
  }).catch(function (err) { setErrorStatus('Failed', err); });
}

var gateTaskName = 'Fill out this stupid form';
pbSelect.addEventListener('change', function () {
  taskChosen = true;
  if (pbSelect.value === '__this_page__') {
    gateTaskName = 'Fill out this stupid form';
    // The dropdown lives on this same screen (round 8): picking the fill
    // item shows its front door beneath the dropdown — the selection
    // stays exactly what he picked.
    state.playbook = null;
    showView('fill');
    document.getElementById('scan').click();
    return;
  }
  state.playbook = PLAYBOOKS[Number(pbSelect.value)];
  gateTaskName = state.playbook.title || state.playbook.name || gateTaskName;
  document.getElementById('fill-frontdoor').hidden = true;
  document.getElementById('pb-workspace').hidden = false;
  renderPlaybook();
});

/* ---------- ad-hoc ---------- */
// PROFILE-FIRST GATE: with no saved profile, scanning dead-ends into a list
// of empty boxes. Stop, say so in plain words, and route the user to setup;
// when a profile appears (setup page saves to the same storage), the scan
// runs itself. Typing values by hand stays available as a secondary path.
var gateBypass = false;
function hasProfile() {
  return PROFILE_KEYS.some(function ([key]) { return String(state.profile[key] || '').trim() !== ''; });
}
function showGate() {
  // The gate names the task in progress (Terry, round 7) — a detour screen
  // that doesn't say what you're in the middle of is a dead end.
  document.getElementById('gate-title').textContent = gateTaskName + ' — first, your details.';
  document.getElementById('profile-gate').hidden = false;
  document.getElementById('fields-wrap').hidden = true;
  // Remember the detour: when the details land — even if this panel was
  // closed and reopened meanwhile — the flow resumes into the fill front
  // door on its own. "Picks up right where you left off," literally.
  storageSet({ fk_gate_pending: 'fill' });
  setStatus('Before the first fill: add your details.');
}
function hideGate() { document.getElementById('profile-gate').hidden = true; }
function profileGateBlocks() {
  if (hasProfile() || gateBypass) return false;
  showGate();
  return true;
}
document.getElementById('gate-setup').addEventListener('click', function () {
  openSetupPage();
  setStatus('Setup page opened — save your details there and this panel picks up right where you left off.');
});
document.getElementById('gate-manual').addEventListener('click', function (ev) {
  ev.preventDefault();
  gateBypass = true;
  hideGate();
  document.getElementById('scan').click();
});
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== 'local' || !changes.fk_profile) return;
    state.profile = changes.fk_profile.newValue || {};
    hydrateProfileFields();
    if (hasProfile() && !document.getElementById('profile-gate').hidden) {
      storageSet({ fk_gate_pending: null });
      hideGate();
      document.getElementById('scan').click();
    }
  });
}

var scanBtn = document.getElementById('scan');
scanBtn.addEventListener('click', function () {
  if (profileGateBlocks()) return;
  hideGate();
  // FEEDBACK RULE (Terry, Dec 6): nothing may seem to do nothing. The click
  // itself changes the button and the status line before any async work.
  document.getElementById('fill-done').hidden = true;
  extraHumanSteps = [];
  scanBtn.disabled = true;
  scanBtn.classList.add('busy');
  scanBtn.textContent = 'Scanning…';
  setStatus('Scanning this page…');
  send('fk:scan').then(function (res) {
    state.fields = (res && res.fields) || [];
    renderFields(state.fields);
    renderHumanSteps((res && res.humanSteps) || []);
    if (!state.fields.length) {
      setStatus('No fillable form fields on this page.');
    } else {
      var ready = collectPlan().length;
      setStatus(ready
        ? 'Found ' + state.fields.length + ' field(s); ' + ready + ' already hold your saved details — check them, then press "Fill these fields". The final click on the page is always yours.'
        : 'Found ' + state.fields.length + ' field(s). Type the values you want into the boxes below, then press "Fill these fields".');
    }
  }).catch(function (err) { setErrorStatus('Scan failed', err); })
    .then(function () {
      scanBtn.disabled = false;
      scanBtn.classList.remove('busy');
      scanBtn.textContent = 'Scan this page';
    });
});

// Pre-fill the This-page value boxes from the saved profile: score every
// (profile slot, field) pair with the mapper, claim greedily so one slot
// lands in at most one field and one field takes at most one slot. The one
// split: a saved full name feeds First Name / Last Name fields by token.
function prefillValues(fields) {
  var pairs = [];
  PROFILE_KEYS.forEach(function ([key, , patterns]) {
    var value = state.profile[key];
    if (!value) return;
    fields.forEach(function (f) {
      var sc = M.scoreField(f, patterns);
      if (sc < 60) return;
      var claimKey = key;
      var v = value;
      if (key === 'owner_name') {
        var hay = ((f.label || '') + ' ' + (f.name || '')).toLowerCase();
        var tokens = String(value).trim().split(/\s+/);
        if (/\bfirst\b|given/.test(hay) && tokens.length > 1) { claimKey = key + ':first'; v = tokens[0]; }
        else if (/\blast\b|family|surname/.test(hay) && tokens.length > 1) { claimKey = key + ':last'; v = tokens[tokens.length - 1]; }
      }
      pairs.push({ key: claimKey, index: f.index, score: sc, value: v });
    });
  });
  pairs.sort(function (a, b) { return b.score - a.score; });
  var usedFields = {};
  var usedKeys = {};
  var out = {};
  pairs.forEach(function (pair) {
    if (usedFields[pair.index] || usedKeys[pair.key]) return;
    usedFields[pair.index] = true;
    usedKeys[pair.key] = true;
    out[pair.index] = pair.value;
  });
  return out;
}

// Date fields get a real date picker with a sensible default — arrival
// today, departure today + 7 — instead of a blank box in front of a page
// calendar (Terry's directive, K59 round 2). Detection: a real date input,
// or a text box whose label/name says date/arrival/departure/check-in/out.
function fieldHay(f) { return ((f.label || '') + ' ' + (f.name || '') + ' ' + (f.id || '')).toLowerCase(); }
function isDateField(f) {
  if (f.type === 'date') return true;
  if (f.tag === 'select' || f.type === 'radio' || f.type === 'checkbox') return false;
  return /\bdate\b|arrival|departure|check[- ]?in|check[- ]?out/.test(fieldHay(f));
}
function isoDate(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function dateDefault(f) {
  var d = new Date();
  if (/departure|check[- ]?out|return/.test(fieldHay(f))) d.setDate(d.getDate() + 7);
  return isoDate(d);
}
function fieldByIndex(index) {
  return state.fields.find(function (f) { return f.index === index; });
}

var checkboxGroups = {};
function checkboxGroup(box, section) {
  var key = section || '__ungrouped';
  if (!checkboxGroups[key]) {
    var wrap = document.createElement('div');
    wrap.className = 'field cb-group';
    var gl = document.createElement('label');
    gl.textContent = section || 'Tick all that apply';
    wrap.appendChild(gl);
    box.appendChild(wrap);
    checkboxGroups[key] = wrap;
  }
  return checkboxGroups[key];
}
// A "No restrictions / None"-type option is logically exclusive: ticking it
// clears the group; ticking anything else clears it.
function isExclusiveOption(f) {
  var t = (f.label || f.value || '').trim().toLowerCase();
  return /^(no\b|none\b)/.test(t) || t.indexOf('no restrictions') !== -1 || t.indexOf('none of the above') !== -1 || t.indexOf('not applicable') !== -1;
}
function checkboxGroupChanged(group, changed) {
  var boxes = group.querySelectorAll('input[type="checkbox"]');
  if (!changed.checked) return;
  if (changed.dataset.exclusive) {
    boxes.forEach(function (b) { if (b !== changed) b.checked = false; });
  } else {
    boxes.forEach(function (b) { if (b.dataset.exclusive) b.checked = false; });
  }
}

function renderFields(fields) {
  checkboxGroups = {};
  var wrap = document.getElementById('fields-wrap');
  var box = document.getElementById('fields');
  box.innerHTML = '';
  var pre = prefillValues(fields);
  var radioGroups = {};
  fields.forEach(function (f) {
    if (f.type === 'radio') {
      var key = f.name || ('idx' + f.index);
      if (!radioGroups[key]) {
        radioGroups[key] = { name: key, options: [] };
        var gdiv = document.createElement('div');
        gdiv.className = 'field';
        var glabel = document.createElement('label');
        glabel.textContent = (f.name || 'Choose one').replace(/[-_]+/g, ' ');
        var opts = document.createElement('div');
        opts.className = 'radio-opts';
        opts.dataset.radioGroup = key;
        gdiv.appendChild(glabel);
        gdiv.appendChild(opts);
        box.appendChild(gdiv);
        radioGroups[key].el = opts;
      }
      var o = document.createElement('label');
      var r = document.createElement('input');
      r.type = 'radio';
      r.name = 'fk-radio-' + key;
      r.dataset.index = f.index;
      var span = document.createElement('span');
      span.textContent = f.label || f.value || 'Option';
      o.appendChild(r);
      o.appendChild(span);
      radioGroups[key].el.appendChild(o);
      return;
    }
    var div = document.createElement('div');
    div.className = 'field';
    var label = document.createElement('label');
    label.textContent = f.label || f.name || f.id || f.type || 'Field';
    div.appendChild(label);
    if (f.tag === 'select') {
      // Mirror the page's own options — never a blank box (Terry, round 2).
      var sel = document.createElement('select');
      sel.dataset.index = f.index;
      var blank = document.createElement('option');
      blank.value = '';
      blank.textContent = 'Choose…';
      sel.appendChild(blank);
      (f.options || []).forEach(function (op) {
        var o = document.createElement('option');
        o.value = op.value;
        o.textContent = op.text || op.value;
        sel.appendChild(o);
      });
      if (pre[f.index]) {
        var want = String(pre[f.index]).toLowerCase();
        for (var i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value.toLowerCase() === want || sel.options[i].text.toLowerCase() === want) {
            sel.selectedIndex = i;
            break;
          }
        }
      }
      div.appendChild(sel);
    } else if (isDateField(f)) {
      var date = document.createElement('input');
      date.type = 'date';
      date.dataset.index = f.index;
      date.value = /^\d{4}-\d{2}-\d{2}$/.test(pre[f.index] || '') ? pre[f.index] : dateDefault(f);
      div.appendChild(date);
    } else if (f.type === 'checkbox') {
      // Checkboxes render as a GROUP under their section label, not as
      // independent rows (Terry, round 3 — the dietary group).
      var group = checkboxGroup(box, f.section || '');
      var row = document.createElement('label');
      row.className = 'cb-row';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.dataset.index = f.index;
      if (isExclusiveOption(f)) cb.dataset.exclusive = '1';
      cb.addEventListener('change', function () { checkboxGroupChanged(group, cb); });
      var cspan = document.createElement('span');
      cspan.textContent = f.label || f.value || 'Option';
      row.appendChild(cb);
      row.appendChild(cspan);
      group.appendChild(row);
      return;
    } else {
      var input = document.createElement('input');
      input.type = 'text';
      input.dataset.index = f.index;
      input.placeholder = 'Value to fill';
      if (pre[f.index]) input.value = pre[f.index];
      div.appendChild(input);
    }
    box.appendChild(div);
  });
  wrap.hidden = fields.length === 0;
}

function collectPlan() {
  var plan = [];
  document.querySelectorAll('#fields [data-index]').forEach(function (el) {
    if (el.type === 'radio') return; // handled by group below
    if (el.type === 'checkbox') {
      if (el.checked) plan.push({ index: Number(el.dataset.index), value: 'true' });
      return;
    }
    if (el.value) plan.push({ index: Number(el.dataset.index), value: el.value });
  });
  document.querySelectorAll('#fields [data-radio-group]').forEach(function (group) {
    var picked = group.querySelector('input[type="radio"]:checked');
    if (picked) plan.push({ index: Number(picked.dataset.index), value: 'true' });
  });
  return plan;
}

var fillBtn = document.getElementById('fill');
fillBtn.addEventListener('click', function () {
  var plan = collectPlan();
  if (!plan.length) { setStatus('Add at least one value in the boxes above, then press "Fill these fields".'); return; }
  fillBtn.disabled = true;
  fillBtn.classList.add('busy');
  fillBtn.textContent = 'Filling…';
  setStatus('Filling ' + plan.length + ' field(s) on the page…');
  send('fk:fill', { plan: plan }).then(function (res) {
    var results = (res && res.results) || [];
    var ok = results.filter(function (r) { return r.result.ok; });
    var failed = results.filter(function (r) { return !r.result.ok; });
    // A date whose typed value the page's calendar widget rejected becomes
    // a listed human step — the picker default stays visible in the panel.
    extraHumanSteps = failed.filter(function (r) {
      var f = fieldByIndex(r.index);
      return f && isDateField(f);
    }).map(function (r) {
      var f = fieldByIndex(r.index);
      return { text: 'Pick the date on the page for "' + (f.label || f.name || 'date') + '" — the calendar there would not take the typed date.' };
    });
    renderAllHumanSteps();
    var banner = document.getElementById('fill-done');
    // Directive post-fill state (Terry, round 5): name the page's OWN
    // submission control — "Request Availability" here, "Book Now" there —
    // taken from the human-steps list for this page.
    var submitName = scanHumanSteps.length ? scanHumanSteps[0].text : '';
    banner.textContent = '✓ Filled ' + ok.length + ' field' + (ok.length === 1 ? '' : 's')
      + ' — review the form, then press ' + (submitName ? '“' + submitName + '”' : "the page's submit button")
      + ' on the page. That last click is yours.'
      + (failed.length ? ' ' + failed.length + ' field(s) need you — see the notes.' : '');
    banner.className = 'done-banner' + (failed.length ? ' warn' : '');
    banner.hidden = false;
    setStatus(failed.length
      ? 'Filled ' + ok.length + '; ' + failed.length + ' need manual entry (dates the page calendar rejected are listed as human steps).'
      : 'Filled ' + ok.length + ' field(s) on this page — the final click is yours.');
  }).catch(function (err) { setErrorStatus('Fill failed', err); })
    .then(function () {
      fillBtn.disabled = false;
      fillBtn.classList.remove('busy');
      fillBtn.textContent = 'Fill these fields';
    });
});

function plannerNote() {
  var note = document.getElementById('planner-mode-note');
  var mode = state.settings.mode;
  // Minimize choices (Terry, round 5): with the planner off, its input and
  // button do not render at all — one quiet line at most, below the human
  // steps. When on, the whole block shows in the same place.
  var off = mode === 'local';
  document.getElementById('planner-title').hidden = off;
  document.getElementById('goal').hidden = off;
  document.getElementById('ask-planner').hidden = off;
  note.textContent =
    off ? 'The AI planner is off — fields are matched on this computer. (Turn it on in Settings.)' :
    mode === 'hosted' ? 'Planner mode: Form Killer hosted ($19/mo).' :
    'Planner mode: your own AI key (advanced).';
}
document.getElementById('ask-planner').addEventListener('click', function () {
  if (profileGateBlocks()) return;
  var s = state.settings;
  if (s.mode === 'local') { setStatus('The planner is off in "On this computer" mode — see Settings.'); return; }
  if (s.mode === 'byok' && !s.byokKey) { setStatus('Add your API key in Settings first (Use my own AI key).'); return; }
  var goal = document.getElementById('goal').value;
  if (!goal) { setStatus('Describe the goal first.'); return; }
  var endpoint = s.mode === 'byok'
    ? (s.byokEndpoint || 'https://formkiller.app/api/fill-plan')
    : 'https://formkiller.app/api/fill-plan';
  setStatus('Asking planner…');
  send('fk:scan').then(function (res) {
    var fields = (res && res.fields) || [];
    var headers = { 'Content-Type': 'application/json' };
    if (s.mode === 'byok') headers['x-formkiller-byok'] = s.byokKey;
    return fetch(endpoint, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ goal: goal, fields: fields }),
    }).then(function (r) { return r.json(); }).then(function (data) {
      setStatus('Planner replied: ' + ((data.plan || []).length) + ' proposed fill(s). Review them in the field list before filling.');
    });
  }).catch(function (err) { setStatus('Planner failed: ' + err.message); });
});

/* ---------- profile + onboarding ---------- */
var PROFILE_KEYS = [
  ['owner_name', 'Your contact name', ['your name', 'full name', 'contact name', 'name']],
  ['owner_email', 'Your email', ['email']],
  ['business_phone', 'Your business phone', ['phone', 'telephone']],
  ['business_website', 'Your business website', ['website', 'web site', 'url']],
  ['google_business_url', 'Your Google Business Profile link', ['google business profile', 'google business', 'gbp', 'google listing']],
  ['business_name', 'Your business name', ['business name', 'company name', 'business']],
  ['business_address', 'Your business address', ['address', 'street']],
  ['person_email', 'Person email (invites)', ['person email', 'invite email']],
  ['support_email', 'Support email', ['support email']],
  ['project_name', 'Project name', ['project name', 'project']],
  ['app_name', 'App name', ['app name', 'application name']],
  ['authorized_domain', 'Authorized domain', ['authorized domain', 'domain']],
  ['redirect_uri', 'Redirect URI', ['redirect uri', 'redirect url']],
  ['property', 'Property (domain/URL)', ['property', 'site url']],
];
var profileBox = document.getElementById('profile-fields');
PROFILE_KEYS.forEach(function ([key, label]) {
  var lab = document.createElement('label');
  lab.className = 'lbl';
  lab.textContent = label;
  var el = document.createElement('input');
  el.type = 'text';
  el.dataset.key = key;
  profileBox.appendChild(lab);
  profileBox.appendChild(el);
  if (key === 'google_business_url') {
    var hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'For claiming your listing — it is the link you would send customers to review you.';
    profileBox.appendChild(hint);
  }
});
function hydrateProfileFields() {
  if (!profileBox) return;
  profileBox.querySelectorAll('input').forEach(function (el) {
    el.value = state.profile[el.dataset.key] || '';
  });
}
function loudSave(bannerId, text) {
  var banner = document.getElementById(bannerId);
  banner.textContent = text;
  banner.className = 'done-banner';
  banner.hidden = false;
}
document.getElementById('profile-save').addEventListener('click', function () {
  var profile = {};
  profileBox.querySelectorAll('input').forEach(function (el) {
    if (el.value) profile[el.dataset.key] = el.value;
  });
  state.profile = profile;
  storageSet({ fk_profile: profile }).then(function () {
    loudSave('details-done', '✓ Saved — your details are in Form Killer now (this browser only). Every form you scan will offer them.');
    setStatus('Profile saved.');
  });
});
document.getElementById('profile-clear').addEventListener('click', function () {
  state.profile = {};
  profileBox.querySelectorAll('input').forEach(function (el) { el.value = ''; });
  document.getElementById('details-done').hidden = true;
  storageSet({ fk_profile: {} }).then(function () { setStatus('Profile cleared.'); });
});

document.getElementById('open-setup').addEventListener('click', function () {
  openSetupPage();
  setStatus('Setup opened in its own window — type your details there, save, and use its "Back to your form" button to return.');
});

document.getElementById('capture-page').addEventListener('click', function () {
  setStatus('Reading the values on this page…');
  send('fk:capture').then(function (res) {
    var captured = (res && res.fields) || [];
    if (!captured.length) {
      setStatus('Nothing to capture — the page has no filled fields. Tip: let Chrome autofill the form first.');
      return;
    }
    // Each captured field feeds at most ONE profile slot: score every
    // (slot, field) pair, then claim greedily by score so one email field
    // can't land in three slots.
    var pairs = [];
    PROFILE_KEYS.forEach(function ([key, , patterns]) {
      captured.forEach(function (f) {
        var sc = M.scoreField(f, patterns);
        if (sc >= 60) pairs.push({ key: key, field: f, score: sc });
      });
    });
    pairs.sort(function (a, b) { return b.score - a.score; });
    var profile = {};
    var usedFields = {};
    var usedKeys = {};
    pairs.forEach(function (pair) {
      if (usedFields[pair.field.index] || usedKeys[pair.key]) return;
      usedFields[pair.field.index] = true;
      usedKeys[pair.key] = true;
      profile[pair.key] = pair.field.value;
    });
    state.capturedProfile = profile;
    var wrap = document.getElementById('capture-wrap');
    var list = document.getElementById('capture-list');
    list.innerHTML = '';
    var keys = Object.keys(profile);
    if (!keys.length) {
      list.innerHTML = '';
      var p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'Found filled fields, but none matched your profile slots. You can still type them below.';
      list.appendChild(p);
      wrap.hidden = false;
      return;
    }
    keys.forEach(function (key) {
      var row = document.createElement('p');
      row.className = 'hint';
      var label = (PROFILE_KEYS.find(function (k) { return k[0] === key; }) || [])[1] || key;
      row.textContent = label + ': ' + profile[key];
      list.appendChild(row);
    });
    wrap.hidden = false;
    setStatus('Captured ' + keys.length + ' detail(s). Review them, then save.');
  }).catch(function (err) { setErrorStatus('Capture failed', err); });
});
document.getElementById('capture-save').addEventListener('click', function () {
  if (!state.capturedProfile) return;
  Object.keys(state.capturedProfile).forEach(function (key) { state.profile[key] = state.capturedProfile[key]; });
  profileBox.querySelectorAll('input').forEach(function (el) {
    if (state.capturedProfile[el.dataset.key]) el.value = state.capturedProfile[el.dataset.key];
  });
  storageSet({ fk_profile: state.profile }).then(function () {
    document.getElementById('capture-wrap').hidden = true;
    loudSave('details-done', '✓ Saved — the captured details are in your Form Killer profile now.');
    setStatus('Captured details saved to your profile.');
  });
});

/* ---------- settings ---------- */
var byokFields = document.getElementById('byok-fields');
var advancedBox = document.getElementById('advanced');
var advancedToggle = document.getElementById('advanced-toggle');
function setAdvanced(open) {
  advancedBox.hidden = !open;
  advancedToggle.textContent = open ? 'Advanced ▾' : 'Advanced ▸';
  advancedToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
}
advancedToggle.addEventListener('click', function () { setAdvanced(advancedBox.hidden); });
document.querySelectorAll('input[name="mode"]').forEach(function (radio) {
  radio.addEventListener('change', function () {
    byokFields.hidden = document.querySelector('input[name="mode"]:checked').value !== 'byok';
  });
});
document.getElementById('settings-save').addEventListener('click', function () {
  var settings = {
    mode: document.querySelector('input[name="mode"]:checked').value,
    byokKey: document.getElementById('byok-key').value,
    byokEndpoint: document.getElementById('byok-endpoint').value,
  };
  state.settings = settings;
  storageSet({ fk_settings: settings }).then(function () {
    plannerNote();
    loudSave('settings-done', '✓ Settings saved.');
    setStatus('Settings saved.');
  });
});

/* ---------- init ---------- */
storageGet(['fk_profile', 'fk_settings', 'fk_gate_pending']).then(function (data) {
  if (data.fk_profile) {
    state.profile = data.fk_profile;
    profileBox.querySelectorAll('input').forEach(function (el) {
      el.value = state.profile[el.dataset.key] || '';
    });
  }
  if (data.fk_settings) {
    state.settings = data.fk_settings;
    var radio = document.querySelector('input[name="mode"][value="' + state.settings.mode + '"]');
    if (radio) radio.checked = true;
    byokFields.hidden = state.settings.mode !== 'byok';
    if (state.settings.mode === 'byok') setAdvanced(true);
    document.getElementById('byok-key').value = state.settings.byokKey || '';
    document.getElementById('byok-endpoint').value = state.settings.byokEndpoint || '';
  }
  plannerNote();
  hydrateProfileFields();
  // Initial state (round 7): the fill item is the default selection and
  // its front-door view is showing; no playbook workspace is rendered.
  state.playbook = null;
  pbSelect.value = '__this_page__';
  document.getElementById('pb-workspace').hidden = true;
  taskChosen = true;
  showView('home');
  // A remembered gate detour + a saved profile = resume into the scan.
  if (data.fk_gate_pending && hasProfile()) {
    storageSet({ fk_gate_pending: null });
    hideGate();
    document.getElementById('scan').click();
  }
});
