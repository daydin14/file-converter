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

interface ChromeMessageSender {
  id?: string
  url?: string
}

interface ChromeRuntime {
  getURL(path: string): string
  onInstalled: { addListener(callback: () => void): void }
  onStartup: { addListener(callback: () => void): void }
  sendMessage<T = unknown>(message: unknown): Promise<T>
  onMessage: {
    addListener(
      callback: (message: unknown, sender: ChromeMessageSender, sendResponse: (response: unknown) => void) => boolean | void,
    ): void
  }
}

interface ChromeStorageArea {
  get(keys: string | string[]): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
  remove(keys: string | string[]): Promise<void>
}

interface ChromeAction {
  setIcon(details: { path: Record<number, string> } | { imageData: Record<number, ImageData> }): Promise<void>
  setBadgeText(details: { text: string; tabId?: number }): Promise<void>
  setBadgeBackgroundColor(details: { color: string }): Promise<void>
}

interface ChromeContextMenuClick {
  menuItemId: string | number
  srcUrl?: string
  linkUrl?: string
  pageUrl?: string
  frameUrl?: string
  frameId?: number
  mediaType?: string
  checked?: boolean
}

interface ChromeContextMenuProperties {
  id: string
  title: string
  contexts: string[]
  parentId?: string
  type?: 'normal' | 'radio' | 'checkbox' | 'separator'
  checked?: boolean
  targetUrlPatterns?: string[]
  documentUrlPatterns?: string[]
}

interface ChromeContextMenus {
  create(properties: ChromeContextMenuProperties, callback?: () => void): void
  update(id: string, properties: Partial<Omit<ChromeContextMenuProperties, 'id'>>, callback?: () => void): void
  removeAll(callback?: () => void): void
  onClicked: { addListener(callback: (info: ChromeContextMenuClick, tab?: ChromeTab) => void): void }
}

interface ChromeScriptingResult<T> {
  frameId: number
  result?: T
}

interface ChromeScripting {
  executeScript<Args extends unknown[], T>(injection: {
    target: { tabId: number; frameIds?: number[] }
    func: (...args: Args) => T
    args?: Args
  }): Promise<ChromeScriptingResult<Awaited<T>>[]>
}

interface ChromeOffscreen {
  createDocument(parameters: { url: string; reasons: string[]; justification: string }): Promise<void>
  hasDocument?(): Promise<boolean>
}

type ChromeStorageChangeListener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void

interface ChromeApi {
  runtime: ChromeRuntime & { lastError?: { message?: string } }
  sidePanel: ChromeSidePanel
  tabs: ChromeTabs
  contextMenus: ChromeContextMenus
  scripting: ChromeScripting
  offscreen: ChromeOffscreen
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
