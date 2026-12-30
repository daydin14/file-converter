import { describe, expect, it } from 'vitest'
import { contrastRatio, meetsWcagAa, normalizeHex } from './contrast'

describe('contrast', () => {
  it('normalizes short and long hex colors', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc')
    expect(normalizeHex('#2F5F86')).toBe('#2f5f86')
    expect(normalizeHex('blue')).toBeNull()
  })

  it('measures WCAG contrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(meetsWcagAa('#2c3544', '#fbf8f2')).toBe(true)
    expect(meetsWcagAa('#bbbbbb', '#ffffff')).toBe(false)
  })
})
