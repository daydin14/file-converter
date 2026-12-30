const panelBehavior = { openPanelOnActionClick: true }
const toolbarIconKey = 'toolbarIcon'
const iconSizes = [16, 32, 48, 128]

function iconPath(choice, size) {
  if (choice === 'light' || choice === 'dark') return `icons/icon-${choice}-${size}.png`
  return `icons/icon-${size}.png`
}

function iconPaths(choice) {
  const path = {}
  for (const size of iconSizes) path[size] = iconPath(choice, size)
  return path
}

async function applyToolbarIcon() {
  try {
    const stored = await chrome.storage.local.get(toolbarIconKey)
    const choice = stored[toolbarIconKey] === 'light' || stored[toolbarIconKey] === 'dark' ? stored[toolbarIconKey] : 'default'
    await chrome.action.setIcon({ path: iconPaths(choice) })
  } catch {
    // Keep the manifest icon if storage or the action API is unavailable.
  }
}

function startExtension() {
  void chrome.sidePanel.setPanelBehavior(panelBehavior)
  void applyToolbarIcon()
}

chrome.runtime.onInstalled.addListener(startExtension)
chrome.runtime.onStartup.addListener(startExtension)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[toolbarIconKey]) void applyToolbarIcon()
})
startExtension()
