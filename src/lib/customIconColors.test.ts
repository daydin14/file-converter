import { describe, expect, it } from 'vitest'
import {
  customIconPresets,
  customIconRegionColors,
  defaultCustomIconColors,
  deriveAccentColor,
  matchingPresetId,
  normalizeHexColor,
  parseCustomIconColors,
  sameCustomIconColors,
} from './customIconColors'
import { parseToolbarIcon, toolbarIconChoices } from './toolbarIcon'

describe('custom toolbar icon colors', () => {
  it('offers custom as a fourth choice and keeps unknown values on default', () => {
    expect(toolbarIconChoices).toEqual(['default', 'light', 'dark', 'custom'])
    expect(parseToolbarIcon('custom')).toBe('custom')
    expect(parseToolbarIcon('neon')).toBe('default')
  })

  it('normalizes hex colors and rejects anything else', () => {
    expect(normalizeHexColor('#AABBCC')).toBe('#aabbcc')
    expect(normalizeHexColor(' 123abc ')).toBe('#123abc')
    expect(normalizeHexColor('#abc')).toBeNull()
    expect(normalizeHexColor('red')).toBeNull()
    expect(normalizeHexColor(42)).toBeNull()
  })

  it('fills missing or invalid stored colors with the artwork defaults', () => {
    expect(parseCustomIconColors(undefined)).toEqual(defaultCustomIconColors)
    expect(parseCustomIconColors({ left: '#000000', right: 'nope', arrow: 7 })).toEqual({
      ...defaultCustomIconColors,
      left: '#000000',
    })
  })

  it('has six presets, starting with the artwork colors', () => {
    expect(customIconPresets.map((preset) => preset.name)).toEqual([
      'Default',
      'Ocean',
      'Forest',
      'Sunset',
      'Mono',
      'Neon',
    ])
    expect(customIconPresets[0].colors).toEqual(defaultCustomIconColors)
    for (const preset of customIconPresets) {
      for (const color of Object.values(preset.colors)) expect(normalizeHexColor(color)).toBe(color)
    }
  })

  it('matches a preset only when every color is the same', () => {
    const ocean = customIconPresets[1].colors
    expect(matchingPresetId({ ...ocean })).toBe('ocean')
    expect(matchingPresetId({ ...ocean, arrow: '#000000' })).toBeNull()
    expect(sameCustomIconColors(ocean, ocean)).toBe(true)
  })

  it('derives darker accents from light pages and visible accents from dark pages', () => {
    expect(deriveAccentColor('#ffffff', '#000000')).toBe('#cccccc')
    const darkAccent = deriveAccentColor('#1b1035', '#ff3cf0')
    expect(darkAccent).not.toBe('#1b1035')
    const regions = customIconRegionColors(defaultCustomIconColors)
    expect(regions.left).toEqual([220, 241, 255])
    expect(regions.highlight).toEqual([255, 255, 255])
  })
})
