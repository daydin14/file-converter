const panelBehavior = { openPanelOnActionClick: true }

function enablePanelOnActionClick() {
  void chrome.sidePanel.setPanelBehavior(panelBehavior)
}

chrome.runtime.onInstalled.addListener(enablePanelOnActionClick)
chrome.runtime.onStartup.addListener(enablePanelOnActionClick)
enablePanelOnActionClick()
