import { describe, expect, it } from 'vitest'
import { resolveTheme } from './applyTheme'
import { defaultAppearance } from './themeStore'
import { presetById } from './presets'

describe('resolveTheme', () => {
  it('uses the chosen pair when the theme follows the system', () => {
    const settings = {
      ...defaultAppearance,
      themeId: 'system' as const,
      lightThemeId: 'sepia',
      darkThemeId: 'midnight',
    }
    expect(resolveTheme(settings, false).id).toBe('sepia')
    expect(resolveTheme(settings, true).id).toBe('midnight')
    expect(resolveTheme(settings, true).colors.base100).toBe(presetById('midnight')?.colors.base100)
  })

  it('uses the chosen side theme when the mode is light or dark', () => {
    const settings = {
      ...defaultAppearance,
      themeId: 'dark' as const,
      lightThemeId: 'sepia',
      darkThemeId: 'midnight',
    }
    expect(resolveTheme(settings, false).id).toBe('midnight')
    expect(resolveTheme({ ...settings, themeId: 'light' }, true).id).toBe('sepia')
  })
})
