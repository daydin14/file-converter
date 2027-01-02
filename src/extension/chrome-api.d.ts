interface ChromeTab {
  id?: number
  windowId?: number
  url?: string
}

interface ChromeSidePanel {
  setPanelBehavior(options: { openPanelOnActionClick: boolean }): Promise<void>
  // Chrome 116 and newer. Must be called while the user gesture is still active.
  open?(options: { windowId?: number; tabId?: number }): Promise<void>
}

interface ChromeTabs {
  create(createProperties: { url: string }): Promise<unknown>
}

interface ChromeRuntime {
  getURL(path: string): string
  onInstalled: { addListener(callback: () => void): void }
  onStartup: { addListener(callback: () => void): void }
}

interface ChromeStorageArea {
  get(keys: string | string[]): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
  remove(keys: string | string[]): Promise<void>
}

interface ChromeAction {
  setIcon(details: { path: Record<number, string> } | { imageData: Record<number, ImageData> }): Promise<void>
}

interface ChromeContextMenuClick {
  menuItemId: string | number
  srcUrl?: string
  pageUrl?: string
  mediaType?: string
}

interface ChromeContextMenus {
  create(properties: { id: string; title: string; contexts: string[] }, callback?: () => void): void
  removeAll(callback?: () => void): void
  onClicked: { addListener(callback: (info: ChromeContextMenuClick, tab?: ChromeTab) => void): void }
}

type ChromeStorageChangeListener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void

interface ChromeApi {
  runtime: ChromeRuntime & { lastError?: { message?: string } }
  sidePanel: ChromeSidePanel
  tabs: ChromeTabs
  contextMenus: ChromeContextMenus
  storage: {
    local: ChromeStorageArea
    session: ChromeStorageArea
    onChanged: {
      addListener(callback: ChromeStorageChangeListener): void
      removeListener(callback: ChromeStorageChangeListener): void
    }
  }
  action: ChromeAction
}

declare const chrome: ChromeApi
