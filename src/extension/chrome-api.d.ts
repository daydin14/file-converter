interface ChromeSidePanel {
  setPanelBehavior(options: { openPanelOnActionClick: boolean }): Promise<void>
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
}

interface ChromeAction {
  setIcon(details: { path: Record<number, string> } | { imageData: Record<number, ImageData> }): Promise<void>
}

interface ChromeApi {
  runtime: ChromeRuntime
  sidePanel: ChromeSidePanel
  tabs: ChromeTabs
  storage: {
    local: ChromeStorageArea
    onChanged: {
      addListener(
        callback: (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void,
      ): void
    }
  }
  action: ChromeAction
}

declare const chrome: ChromeApi
