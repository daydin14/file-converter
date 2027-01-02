import {
  customIconColorsStorageKey,
  parseCustomIconColors,
} from '../lib/customIconColors'
import { renderCustomIcon } from '../lib/customIconRender'
import { createContextMenu, handleContextMenuClick, syncIconMenu } from './contextMenu'
import { parseToolbarIcon, toolbarIconStorageKey } from '../lib/toolbarIcon'

const panelBehavior = { openPanelOnActionClick: true }

function iconPath(choice: string, size: number): string {
  if (choice === 'light' || choice === 'dark') return `icons/icon-${choice}-${size}.png`
  return `icons/icon-${size}.png`
}

function iconPaths(choice: string): Record<number, string> {
  const path: Record<number, string> = {}
  for (const size of [16, 32, 48, 128]) path[size] = iconPath(choice, size)
  return path
}

async function applyToolbarIcon(): Promise<void> {
  try {
    const stored = await chrome.storage.local.get([toolbarIconStorageKey, customIconColorsStorageKey])
    const choice = parseToolbarIcon(stored[toolbarIconStorageKey])
    if (choice === 'custom') {
      const imageData = await renderCustomIcon(parseCustomIconColors(stored[customIconColorsStorageKey]))
      await chrome.action.setIcon({ imageData })
      return
    }
    await chrome.action.setIcon({ path: iconPaths(choice) })
  } catch {
    // Keep the manifest icon if storage or the action API is unavailable.
  }
}

function startExtension(): void {
  void chrome.sidePanel.setPanelBehavior(panelBehavior)
  void applyToolbarIcon()
}

chrome.runtime.onInstalled.addListener(() => {
  startExtension()
  void createContextMenu()
})
chrome.contextMenus.onClicked.addListener(handleContextMenuClick)
chrome.runtime.onStartup.addListener(startExtension)
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes[toolbarIconStorageKey] || changes[customIconColorsStorageKey])) {
    void applyToolbarIcon()
  }
  if (area === 'local' && changes[toolbarIconStorageKey]) syncIconMenu(changes[toolbarIconStorageKey].newValue)
})
startExtension()
