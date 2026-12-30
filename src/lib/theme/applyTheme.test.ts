import { describe, expect, it } from 'vitest'
import { resolveTheme } from './applyTheme'
import { defaultAppearance } from './themeStore'
import { presetById } from './presets'

describe('resolveTheme', () => {
  it('uses the chosen pair when the theme follows the system', () => {
    const settings = {
      ...defaultAppearance,
      themeId: 'system',
      lightThemeId: 'sepia',
      darkThemeId: 'midnight',
    }
    expect(resolveTheme(settings, false).id).toBe('sepia')
    expect(resolveTheme(settings, true).id).toBe('midnight')
    expect(resolveTheme(settings, true).colors.base100).toBe(presetById('midnight')?.colors.base100)
  })
})
