import { describe, expect, it } from 'vitest'
import { copyJpegExif, exifHint, jpegHasExif, jpegHasGps, stripJpegExif } from './exif'

function jpegWithExif(options: { gps?: boolean; orientation?: number } = {}): Uint8Array {
  const tiff = new Uint8Array(options.gps ? 38 : 26)
  tiff.set([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00])
  const entries = options.gps ? 2 : 1
  tiff[8] = entries
  tiff[9] = 0
  // Orientation tag 0x0112, SHORT, count 1
  tiff.set([0x12, 0x01, 0x03, 0x00, 0x01, 0x00, 0x00, 0x00, options.orientation ?? 6, 0x00, 0x00, 0x00], 10)
  if (options.gps) {
    tiff.set([0x25, 0x88, 0x04, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00], 22)
  }
  const payload = new Uint8Array(6 + tiff.length)
  payload.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00])
  payload.set(tiff, 6)
  const length = payload.length + 2
  const jpeg = new Uint8Array(8 + payload.length)
  jpeg.set([0xff, 0xd8, 0xff, 0xe1, (length >> 8) & 0xff, length & 0xff])
  jpeg.set(payload, 6)
  jpeg.set([0xff, 0xd9], 6 + payload.length)
  return jpeg
}

function plainJpeg(): Uint8Array {
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])
}

describe('EXIF toggle behavior', () => {
  it('detects camera EXIF and a GPS pointer', () => {
    const photo = jpegWithExif({ gps: true, orientation: 6 })
    expect(jpegHasExif(photo)).toBe(true)
    expect(jpegHasGps(photo)).toBe(true)
    expect(jpegHasGps(jpegWithExif())).toBe(false)
  })

  it('copies EXIF onto a JPEG and resets orientation after the pixels are upright', () => {
    const source = jpegWithExif({ gps: true, orientation: 6 })
    const copied = copyJpegExif(source, plainJpeg())
    expect(jpegHasExif(copied)).toBe(true)
    expect(jpegHasGps(copied)).toBe(true)
    const orientationAt = copied.indexOf(0x12)
    expect(copied[orientationAt + 8]).toBe(1)
  })

  it('strips EXIF so location and camera info are gone', () => {
    const stripped = stripJpegExif(jpegWithExif({ gps: true }))
    expect(jpegHasExif(stripped)).toBe(false)
    expect(jpegHasGps(stripped)).toBe(false)
    expect([...stripped]).toEqual([0xff, 0xd8, 0xff, 0xd9])
  })

  it('explains when EXIF can be kept and when it cannot', () => {
    expect(exifHint(false, true, true)).toMatch(/keeps location/)
    expect(exifHint(false, true, false)).toMatch(/without location/)
    expect(exifHint(true, true, true)).toMatch(/will be removed/)
  })
})
