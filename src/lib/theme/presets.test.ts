import { describe, expect, it } from 'vitest'
import { meetsWcagAa } from './contrast'
import { deriveThemeColors } from './derive'
import { presetById, presetsFor, themePresets } from './presets'

describe('theme presets', () => {
  it('keeps light and dark groups and the existing forest id', () => {
    expect(presetsFor('light').map((preset) => preset.id)).toEqual(['light', 'sepia', 'pastel', 'gray', 'purple', 'forest', 'contrast'])
    expect(presetsFor('dark').map((preset) => preset.id)).toEqual(['dark', 'midnight', 'pine', 'dracula', 'dim'])
    expect(presetById('forest')?.name).toBe('Mint')
    expect(presetById('pine')?.name).toBe('Forest')
  })

  it('keeps text contrast at 4.5:1 or higher', () => {
    for (const preset of themePresets) {
      expect(meetsWcagAa(preset.colors.baseContent, preset.colors.base100), preset.id).toBe(true)
      expect(meetsWcagAa(preset.colors.primaryContent, preset.colors.primary), preset.id).toBe(true)
    }
  })

  it('derives the remaining colors from the four key colors', () => {
    const colors = deriveThemeColors('light', {
      base100: '#fbf8f2',
      baseContent: '#2c3544',
      primary: '#2f5f86',
      accent: '#2f6f64',
    })
    expect(colors.base200).toMatch(/^#[0-9a-f]{6}$/)
    expect(colors.primaryContent).toMatch(/^#[0-9a-f]{6}$/)
    expect(meetsWcagAa(colors.primaryContent, colors.primary)).toBe(true)
    expect(colors.success).toBe(presetById('light')?.colors.success)
  })
})
