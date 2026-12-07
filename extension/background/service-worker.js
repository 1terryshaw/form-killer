// service-worker.js — panel lifecycle only. No network, no data collection.
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(function (err) {
    console.error('[form-killer] sidePanel behavior failed', err);
  });

// The side panel does not exist on the setup tab, however the user got
// there (Terry, round 7): the setup page asks on load, and any tab that
// lands on the setup URL gets the same treatment. Per-tab only — every
// other tab keeps its panel.
function disablePanelForTab(tabId) {
  if (tabId == null) return;
  chrome.sidePanel.setOptions({ tabId: tabId, enabled: false }).catch(function () {});
}
chrome.runtime.onMessage.addListener(function (msg, sender) {
  if (msg && msg.type === 'fk:disable-panel' && sender.tab) {
    disablePanelForTab(sender.tab.id);
  }
});
chrome.tabs.onUpdated.addListener(function (tabId, _info, tab) {
  if (tab && tab.url && tab.url.indexOf('onboarding/setup.html') !== -1) {
    disablePanelForTab(tabId);
  }
});
