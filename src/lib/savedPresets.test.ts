import { describe, expect, it } from 'vitest'
import {
  maxSavedPresets,
  normalizePresetName,
  parseSavedPresets,
  pickPresetSettings,
  removePreset,
  savedPresetsKey,
  upsertPreset,
  type SavedPreset,
} from './savedPresets'

const defaults = { format: 'jpeg', quality: 0.85, maxWidth: '', columns: [] as string[] }
const fields = ['format', 'quality', 'maxWidth'] as const

describe('saved presets', () => {
  it('uses one storage key per tool', () => {
    expect(savedPresetsKey('images')).toBe('file-converter-presets:images')
  })

  it('normalizes names', () => {
    expect(normalizePresetName('  Job   portal  ')).toBe('Job portal')
    expect(normalizePresetName('x'.repeat(60))).toHaveLength(40)
  })

  it('only keeps the chosen fields', () => {
    expect(pickPresetSettings(defaults, fields)).toEqual({ format: 'jpeg', quality: 0.85, maxWidth: '' })
  })

  it('adds, replaces by name, and removes presets', () => {
    const first = upsertPreset<typeof defaults>([], 'Web', { format: 'webp', quality: 0.8 }, 1)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = upsertPreset(first.presets, ' web ', { format: 'png' }, 2)
    expect(second.ok && second.replaced).toBe(true)
    if (!second.ok) return
    expect(second.presets).toHaveLength(1)
    expect(second.presets[0]?.settings).toEqual({ format: 'png' })
    expect(removePreset(second.presets, 'WEB')).toEqual([])
  })

  it('refuses empty names and too many presets', () => {
    expect(upsertPreset([], '   ', {})).toEqual({ ok: false, message: 'Give the preset a name first.' })
    const full: SavedPreset<typeof defaults>[] = Array.from({ length: maxSavedPresets }, (_, index) => ({
      name: `P${index}`,
      settings: { quality: 0.5 },
      savedAt: index,
    }))
    const result = upsertPreset(full, 'One more', { quality: 0.4 })
    expect(result.ok).toBe(false)
    expect(upsertPreset(full, 'p3', { quality: 0.4 }).ok).toBe(true)
  })

  it('parses stored JSON and drops bad entries, unknown fields, and wrong types', () => {
    const stored = JSON.stringify([
      { name: 'Good', settings: { format: 'webp', quality: 0.7, extra: 1 }, savedAt: 5 },
      { name: 'Wrong type', settings: { quality: 'high' } },
      { name: 'good', settings: { format: 'png' } },
      { settings: { format: 'png' } },
      'junk',
    ])
    expect(parseSavedPresets(stored, defaults, fields)).toEqual([
      { name: 'Good', settings: { format: 'webp', quality: 0.7 }, savedAt: 5 },
    ])
    expect(parseSavedPresets('{not json', defaults, fields)).toEqual([])
    expect(parseSavedPresets(undefined, defaults, fields)).toEqual([])
  })

  it('accepts arrays straight from chrome.storage', () => {
    const value = [{ name: 'Small', settings: { maxWidth: '800' }, savedAt: 1 }]
    expect(parseSavedPresets(value, defaults, fields)).toEqual(value)
  })
})
