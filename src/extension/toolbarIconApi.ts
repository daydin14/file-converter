import {
  parseToolbarIcon,
  toolbarIconPaths,
  toolbarIconStorageKey,
  type ToolbarIconChoice,
} from '../lib/toolbarIcon'

export async function readToolbarIcon(): Promise<ToolbarIconChoice> {
  const stored = await chrome.storage.local.get(toolbarIconStorageKey)
  return parseToolbarIcon(stored[toolbarIconStorageKey])
}

export async function saveToolbarIcon(choice: ToolbarIconChoice): Promise<void> {
  await chrome.storage.local.set({ [toolbarIconStorageKey]: choice })
  await chrome.action.setIcon({ path: toolbarIconPaths(choice) })
}
