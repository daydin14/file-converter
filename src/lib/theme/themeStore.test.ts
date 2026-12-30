import { describe, expect, it } from 'vitest'
import { exportTheme, parseImportedTheme, parseThemeColors, readAppearance, writeAppearance } from './themeStore'
import { themePresets } from './presets'

function memoryStore() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value)
    },
  }
}

describe('theme import and persistence', () => {
  it('accepts a theme with only known hex colors', () => {
    const light = themePresets[0]
    if (!light) throw new Error('missing preset')
    const imported = parseImportedTheme(exportTheme({ id: 'x', name: 'Mine', colors: light.colors }))
    expect(imported.name).toBe('Mine')
    expect(imported.colors.primary).toBe(light.colors.primary)
  })

  it('rejects unknown keys and invalid colors', () => {
    expect(parseThemeColors({ base100: '#ffffff' })).toBeNull()
    expect(() => parseImportedTheme('{"name":"Bad","colors":{"base100":"red"}}')).toThrow(/known color keys/)
  })

  it('keeps a previously saved custom theme and the selected theme id', () => {
    const store = memoryStore()
    const light = themePresets[0]
    if (!light) throw new Error('missing preset')
    store.setItem(
      'file-converter-appearance',
      JSON.stringify({
        themeId: 'custom-old',
        autoDownload: false,
        customThemes: [{ id: 'custom-old', name: 'Saved', colors: light.colors }],
      }),
    )
    const restored = readAppearance(store)
    expect(restored.themeId).toBe('custom-old')
    expect(restored.lightThemeId).toBe('custom-old')
    expect(restored.customThemes[0]?.name).toBe('Saved')
    expect(restored.customThemes[0]?.colors.primary).toBe(light.colors.primary)
  })

  it('persists the selected theme and custom themes', () => {
    const store = memoryStore()
    const light = themePresets[0]
    if (!light) throw new Error('missing preset')
    writeAppearance(
      {
        themeId: 'custom-1',
        lightThemeId: 'custom-1',
        darkThemeId: 'dark',
        autoDownload: true,
        customThemes: [{ id: 'custom-1', name: 'Mine', colors: light.colors }],
      },
      store,
    )
    const restored = readAppearance(store)
    expect(restored.themeId).toBe('custom-1')
    expect(restored.lightThemeId).toBe('custom-1')
    expect(restored.autoDownload).toBe(true)
    expect(restored.customThemes).toHaveLength(1)
  })

  it('migrates an older saved theme into the matching side of the pair', () => {
    const store = memoryStore()
    store.setItem('file-converter-appearance', JSON.stringify({ themeId: 'sepia', autoDownload: false, customThemes: [] }))
    const restored = readAppearance(store)
    expect(restored.themeId).toBe('sepia')
    expect(restored.lightThemeId).toBe('sepia')
    expect(restored.darkThemeId).toBe('dark')
  })

  it('falls back when a saved pair theme is missing or on the wrong side', () => {
    const store = memoryStore()
    store.setItem(
      'file-converter-appearance',
      JSON.stringify({
        themeId: 'system',
        lightThemeId: 'midnight',
        darkThemeId: 'custom-gone',
        autoDownload: false,
        customThemes: [],
      }),
    )
    const restored = readAppearance(store)
    expect(restored.lightThemeId).toBe('light')
    expect(restored.darkThemeId).toBe('dark')
  })
})
