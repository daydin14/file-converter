interface ChromeSidePanel {
  setPanelBehavior(options: { openPanelOnActionClick: boolean }): Promise<void>
}

interface ChromeTabs {
  create(createProperties: { url: string }): Promise<unknown>
}

interface ChromeRuntime {
  getURL(path: string): string
}

interface ChromeApi {
  runtime: ChromeRuntime
  sidePanel: ChromeSidePanel
  tabs: ChromeTabs
}

declare const chrome: ChromeApi
