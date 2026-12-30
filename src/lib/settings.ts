export interface SettingsStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const prefix = 'file-converter-settings:'

export function settingsKey(tool: string): string {
  return `${prefix}${tool}`
}

export function readSettings<T extends object>(tool: string, defaults: T, store: SettingsStore | null = browserStore()): T {
  if (!store) return { ...defaults }
  try {
    const raw = store.getItem(settingsKey(tool))
    if (!raw) return { ...defaults }
    const parsed = JSON.parse(raw) as Partial<T>
    return { ...defaults, ...parsed }
  } catch {
    return { ...defaults }
  }
}

export function writeSettings<T extends object>(tool: string, value: T, store: SettingsStore | null = browserStore()): void {
  if (!store) return
  store.setItem(settingsKey(tool), JSON.stringify(value))
}

export function clearSettings(tool: string, store: SettingsStore | null = browserStore()): void {
  store?.removeItem(settingsKey(tool))
}

function browserStore(): SettingsStore | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}
