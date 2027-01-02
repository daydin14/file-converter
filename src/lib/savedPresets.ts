export interface SavedPreset<T extends object> {
  name: string
  settings: Partial<T>
  savedAt: number
}

export const maxSavedPresets = 20
export const maxPresetNameLength = 40

export function savedPresetsKey(tool: string): string {
  return `file-converter-presets:${tool}`
}

export function normalizePresetName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, maxPresetNameLength)
}

export function pickPresetSettings<T extends object>(settings: T, fields: readonly (keyof T)[]): Partial<T> {
  const picked: Partial<T> = {}
  for (const field of fields) picked[field] = settings[field]
  return picked
}

function sameKind(value: unknown, reference: unknown): boolean {
  if (Array.isArray(reference)) return Array.isArray(value)
  return typeof value === typeof reference
}

export function parseSavedPresets<T extends object>(
  value: unknown,
  defaults: T,
  fields: readonly (keyof T)[],
): SavedPreset<T>[] {
  let raw = value
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(raw)) return []
  const presets: SavedPreset<T>[] = []
  const seen = new Set<string>()
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as Record<string, unknown>
    if (typeof record.name !== 'string' || !record.settings || typeof record.settings !== 'object') continue
    const name = normalizePresetName(record.name)
    if (!name || seen.has(name.toLowerCase())) continue
    const stored = record.settings as Record<string, unknown>
    const settings: Partial<T> = {}
    for (const field of fields) {
      const candidate = stored[field as string]
      if (candidate !== undefined && sameKind(candidate, defaults[field])) settings[field] = candidate as T[keyof T]
    }
    if (Object.keys(settings).length === 0) continue
    seen.add(name.toLowerCase())
    presets.push({ name, settings, savedAt: typeof record.savedAt === 'number' ? record.savedAt : 0 })
    if (presets.length >= maxSavedPresets) break
  }
  return presets
}

export type UpsertResult<T extends object> =
  | { ok: true; presets: SavedPreset<T>[]; replaced: boolean; name: string }
  | { ok: false; message: string }

export function upsertPreset<T extends object>(
  presets: SavedPreset<T>[],
  name: string,
  settings: Partial<T>,
  now = Date.now(),
): UpsertResult<T> {
  const clean = normalizePresetName(name)
  if (!clean) return { ok: false, message: 'Give the preset a name first.' }
  const index = presets.findIndex((preset) => preset.name.toLowerCase() === clean.toLowerCase())
  if (index < 0 && presets.length >= maxSavedPresets) {
    return { ok: false, message: `You can keep up to ${maxSavedPresets} presets. Delete one first.` }
  }
  const entry: SavedPreset<T> = { name: clean, settings: { ...settings }, savedAt: now }
  if (index >= 0) {
    const next = [...presets]
    next[index] = entry
    return { ok: true, presets: next, replaced: true, name: clean }
  }
  return { ok: true, presets: [...presets, entry], replaced: false, name: clean }
}

export function removePreset<T extends object>(presets: SavedPreset<T>[], name: string): SavedPreset<T>[] {
  return presets.filter((preset) => preset.name.toLowerCase() !== name.toLowerCase())
}

export interface PresetBackend {
  read(key: string): Promise<unknown>
  write(key: string, value: unknown): Promise<void>
  subscribe?(key: string, onChange: (value: unknown) => void): () => void
}

function extensionStorage(): PresetBackend | null {
  if (import.meta.env.VITE_EXTENSION !== 'true') return null
  const api = (globalThis as { chrome?: typeof chrome }).chrome
  if (!api?.storage?.local) return null
  return {
    async read(key) {
      return (await api.storage.local.get(key))[key]
    },
    async write(key, value) {
      await api.storage.local.set({ [key]: value })
    },
    subscribe(key, onChange) {
      const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
        if (area === 'local' && changes[key]) onChange(changes[key].newValue)
      }
      api.storage.onChanged.addListener(listener)
      return () => api.storage.onChanged.removeListener(listener)
    },
  }
}

function localStorageBackend(): PresetBackend | null {
  let store: Storage | null = null
  try {
    store = globalThis.localStorage ?? null
  } catch {
    store = null
  }
  if (!store) return null
  const local = store
  return {
    async read(key) {
      return local.getItem(key)
    },
    async write(key, value) {
      local.setItem(key, JSON.stringify(value))
    },
  }
}

export function presetBackend(): PresetBackend | null {
  return extensionStorage() ?? localStorageBackend()
}
