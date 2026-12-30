import { describe, expect, it } from 'vitest'
import { nextScale, parseTargetBytes, searchQuality } from './targetSize'

describe('target size search', () => {
  it('parses KB and MB targets', () => {
    expect(parseTargetBytes('200', 'KB')).toBe(200 * 1024)
    expect(parseTargetBytes('1.5', 'MB')).toBe(Math.round(1.5 * 1024 * 1024))
    expect(parseTargetBytes('', 'KB')).toBeNull()
    expect(parseTargetBytes('0', 'MB')).toBeNull()
  })

  it('picks the highest quality that stays under the target', async () => {
    const result = await searchQuality(1000, async (quality) => Math.round(quality * 2000))
    expect(result.reached).toBe(true)
    expect(result.bytes).toBeLessThanOrEqual(1000)
    expect(result.quality).toBeGreaterThan(0.4)
    expect(result.quality).toBeLessThan(0.6)
  })

  it('reports when even the lowest quality is still too large', async () => {
    const result = await searchQuality(100, async () => 400)
    expect(result).toEqual({ quality: 0.1, bytes: 400, reached: false })
    expect(nextScale(400, 100)).toBeLessThan(1)
  })
})
