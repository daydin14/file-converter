interface ChromeSidePanel {
  setPanelBehavior(options: { openPanelOnActionClick: boolean }): Promise<void>
}

interface ChromeTabs {
  create(createProperties: { url: string }): Promise<unknown>
}

interface ChromeRuntime {
  getURL(path: string): string
}

interface ChromeStorageArea {
  get(keys: string): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
}

interface ChromeAction {
  setIcon(details: { path: Record<number, string> }): Promise<void>
}

interface ChromeApi {
  runtime: ChromeRuntime
  sidePanel: ChromeSidePanel
  tabs: ChromeTabs
  storage: { local: ChromeStorageArea }
  action: ChromeAction
}

declare const chrome: ChromeApi
