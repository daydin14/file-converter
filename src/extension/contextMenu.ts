import { contextMenuId, createPendingImage, pendingImageKey } from '../lib/contextImage'

export function createContextMenu(): void {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: contextMenuId, title: 'Convert this image', contexts: ['image'] }, () => {
      // Reading lastError keeps Chrome from logging a duplicate-id warning after an update.
      void chrome.runtime.lastError
    })
  })
}

function openFullApp(): Promise<void> {
  return chrome.tabs.create({ url: chrome.runtime.getURL('extension.html#/images') }).then(() => undefined)
}

// Opening the side panel only works while the click's user gesture is active, so call this before any await.
function openConverter(tab?: ChromeTab): Promise<void> {
  const open = chrome.sidePanel.open
  if (typeof open === 'function' && tab?.windowId !== undefined) {
    return open.call(chrome.sidePanel, { windowId: tab.windowId }).catch(() => openFullApp())
  }
  return openFullApp()
}

export function handleContextMenuClick(info: ChromeContextMenuClick, tab?: ChromeTab): void {
  if (info.menuItemId !== contextMenuId || !info.srcUrl) return
  const pending = createPendingImage(info.srcUrl, info.pageUrl)
  const stored = chrome.storage.session.set({ [pendingImageKey]: pending })
  const opened = openConverter(tab)
  void Promise.allSettled([stored, opened])
}
