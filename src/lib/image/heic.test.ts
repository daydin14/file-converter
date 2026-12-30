import { describe, expect, it } from 'vitest'
import { routeDroppedFiles } from '../routeFiles'
import { decodeHeic, isHeicHeader, isHeicName, setHeifDecoderFactory } from './heic'
import { isAcceptedImageName } from './convert'

function heicHeader(brand: string): Uint8Array {
  const bytes = new Uint8Array(16)
  bytes.set([0x66, 0x74, 0x79, 0x70], 4)
  for (let index = 0; index < 4; index += 1) bytes[8 + index] = brand.charCodeAt(index)
  return bytes
}

describe('HEIC routing', () => {
  it('accepts HEIC names and routes them to the image tool', () => {
    expect(isHeicName('photo.HEIC')).toBe(true)
    expect(isHeicName('photo.heif', 'image/heif')).toBe(true)
    expect(isAcceptedImageName('photo.heic')).toBe(true)
    expect(isHeicHeader(heicHeader('heic'))).toBe(true)
    expect(isHeicHeader(heicHeader('avif'))).toBe(false)
    expect(routeDroppedFiles([{ name: 'photo.heic', type: 'image/heic' }])).toEqual({ ok: true, tool: 'images' })
    expect(routeDroppedFiles([{ name: 'scan.heif' }])).toEqual({ ok: true, tool: 'images' })
  })

  it('decodes through the injected decoder and reports a friendly failure', async () => {
    setHeifDecoderFactory(async () => ({
      decode: () => [
        {
          get_width: () => 2,
          get_height: () => 1,
          display: (target, callback) => {
            target.data.set([255, 0, 0, 255, 0, 255, 0, 255])
            callback(target)
          },
        },
      ],
    }))
    const decoded = await decodeHeic(heicHeader('heic'))
    expect(decoded.width).toBe(2)
    expect(decoded.height).toBe(1)
    expect([...decoded.rgba.slice(0, 4)]).toEqual([255, 0, 0, 255])

    setHeifDecoderFactory(async () => ({
      decode: () => [],
    }))
    await expect(decodeHeic(heicHeader('heic'))).rejects.toThrow(/could not be decoded/)
    setHeifDecoderFactory(null)
  })
})
