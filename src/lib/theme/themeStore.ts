import { normalizeHex, relativeLuminance } from './contrast'
import { presetById, systemThemeId, themeColorKeys, type ThemeColors } from './presets'

export interface CustomTheme {
  id: string
  name: string
  colors: ThemeColors
}

export type ThemeMode = 'system' | 'light' | 'dark'

export interface AppearanceSettings {
  themeId: ThemeMode
  lightThemeId: string
  darkThemeId: string
  autoDownload: boolean
  customThemes: CustomTheme[]
}

export const appearanceKey = 'file-converter-appearance'
export const legacyThemeKey = 'file-converter-theme'

export const defaultAppearance: AppearanceSettings = {
  themeId: 'light',
  lightThemeId: 'light',
  darkThemeId: 'dark',
  autoDownload: false,
  customThemes: [],
}

export function themeSchemeOf(id: string, customThemes: CustomTheme[]): 'light' | 'dark' | null {
  const preset = presetById(id)
  if (preset) return preset.colorScheme
  const custom = customThemes.find((theme) => theme.id === id)
  if (!custom) return null
  return relativeLuminance(custom.colors.base100) < 0.4 ? 'dark' : 'light'
}

export function preferredThemeId(
  id: unknown,
  scheme: 'light' | 'dark',
  customThemes: CustomTheme[],
): string {
  const fallback = scheme === 'dark' ? 'dark' : 'light'
  return typeof id === 'string' && themeSchemeOf(id, customThemes) === scheme ? id : fallback
}

export function showingScheme(settings: AppearanceSettings, prefersDark: boolean): 'light' | 'dark' {
  if (settings.themeId === 'system') return prefersDark ? 'dark' : 'light'
  return settings.themeId === 'dark' ? 'dark' : 'light'
}

export function activeThemeId(settings: AppearanceSettings, prefersDark: boolean): string {
  return showingScheme(settings, prefersDark) === 'dark' ? settings.darkThemeId : settings.lightThemeId
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function readAppearance(store: Pick<Storage, 'getItem'> | null = browserStore()): AppearanceSettings {
  if (!store) return { ...defaultAppearance, customThemes: [] }
  try {
    const raw = store.getItem(appearanceKey)
    if (raw) return parseAppearance(JSON.parse(raw))
    const legacy = store.getItem(legacyThemeKey)
    if (legacy === 'ink') return { ...defaultAppearance, themeId: 'dark', darkThemeId: 'dark', customThemes: [] }
    if (legacy === 'paper') return { ...defaultAppearance, customThemes: [] }
  } catch {
    /* use defaults */
  }
  return { ...defaultAppearance, customThemes: [] }
}

export function writeAppearance(settings: AppearanceSettings, store: Pick<Storage, 'setItem'> | null = browserStore()): void {
  store?.setItem(appearanceKey, JSON.stringify(settings))
}

export function parseAppearance(value: unknown): AppearanceSettings {
  if (!value || typeof value !== 'object') return { ...defaultAppearance, customThemes: [] }
  const record = value as Partial<AppearanceSettings>
  const customThemes = Array.isArray(record.customThemes)
    ? record.customThemes.flatMap((theme) => {
        const parsed = parseCustomTheme(theme)
        return parsed ? [parsed] : []
      })
    : []
  const rawThemeId = typeof record.themeId === 'string' ? record.themeId : 'light'
  const pairPresent = typeof record.lightThemeId === 'string' && typeof record.darkThemeId === 'string'
  const storedAsMode = rawThemeId === systemThemeId || ((rawThemeId === 'light' || rawThemeId === 'dark') && pairPresent)
  const knownTheme = Boolean(presetById(rawThemeId)) || customThemes.some((theme) => theme.id === rawThemeId)
  const legacyId = knownTheme ? rawThemeId : 'light'
  const legacyScheme = themeSchemeOf(legacyId, customThemes) ?? 'light'
  const mode: ThemeMode = storedAsMode && isThemeMode(rawThemeId) ? rawThemeId : legacyScheme
  const storedLight =
    typeof record.lightThemeId === 'string'
      ? record.lightThemeId
      : legacyScheme === 'light'
        ? legacyId
        : 'light'
  const storedDark =
    typeof record.darkThemeId === 'string' ? record.darkThemeId : legacyScheme === 'dark' ? legacyId : 'dark'
  const lightThemeId =
    !storedAsMode && legacyScheme === 'light' ? preferredThemeId(legacyId, 'light', customThemes) : preferredThemeId(storedLight, 'light', customThemes)
  const darkThemeId =
    !storedAsMode && legacyScheme === 'dark' ? preferredThemeId(legacyId, 'dark', customThemes) : preferredThemeId(storedDark, 'dark', customThemes)
  return {
    themeId: mode,
    lightThemeId,
    darkThemeId,
    autoDownload: record.autoDownload === true,
    customThemes,
  }
}

export function parseCustomTheme(value: unknown): CustomTheme | null {
  if (!value || typeof value !== 'object') return null
  const record = value as { id?: unknown; name?: unknown; colors?: unknown }
  if (typeof record.name !== 'string' || !record.name.trim()) return null
  const colors = parseThemeColors(record.colors)
  if (!colors) return null
  const id = typeof record.id === 'string' && record.id.trim() ? record.id : `custom-${Date.now()}`
  return { id, name: record.name.trim().slice(0, 40), colors }
}

export function parseThemeColors(value: unknown): ThemeColors | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const keys = Object.keys(record)
  if (keys.length !== themeColorKeys.length || keys.some((key) => !themeColorKeys.includes(key as (typeof themeColorKeys)[number]))) {
    return null
  }
  const colors = {} as ThemeColors
  for (const key of themeColorKeys) {
    const hex = typeof record[key] === 'string' ? normalizeHex(record[key]) : null
    if (!hex) return null
    colors[key] = hex
  }
  return colors
}

export function parseImportedTheme(text: string): CustomTheme {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('That file is not valid JSON.')
  }
  const theme = parseCustomTheme(parsed)
  if (!theme) throw new Error('Import only accepts a theme name and the known color keys with hex values.')
  return { ...theme, id: `custom-${crypto.randomUUID()}` }
}

export function exportTheme(theme: CustomTheme): string {
  return `${JSON.stringify({ name: theme.name, colors: theme.colors }, null, 2)}\n`
}

function browserStore(): Storage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}
