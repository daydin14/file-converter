import { describe, expect, it } from 'vitest'
import { sizeChangeText } from './sizeChange'

describe('sizeChangeText', () => {
  it('shows a smaller result with a percentage', () => {
    expect(sizeChangeText(629 * 1024, 212 * 1024)).toBe('629 KB → 212 KB (66% smaller)')
  })

  it('says when the converted file grew', () => {
    expect(sizeChangeText(1000, 1500)).toBe('1000 B → 1.5 KB (50% larger)')
  })
})
