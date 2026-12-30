const exifHeader = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
}

function readUint16(bytes: Uint8Array, offset: number, little: boolean): number {
  const a = bytes[offset] ?? 0
  const b = bytes[offset + 1] ?? 0
  return little ? a | (b << 8) : (a << 8) | b
}

function writeUint16(bytes: Uint8Array, offset: number, value: number, little: boolean): void {
  if (little) {
    bytes[offset] = value & 0xff
    bytes[offset + 1] = (value >> 8) & 0xff
    return
  }
  bytes[offset] = (value >> 8) & 0xff
  bytes[offset + 1] = value & 0xff
}

function readUint32(bytes: Uint8Array, offset: number, little: boolean): number {
  const a = bytes[offset] ?? 0
  const b = bytes[offset + 1] ?? 0
  const c = bytes[offset + 2] ?? 0
  const d = bytes[offset + 3] ?? 0
  return little ? a | (b << 8) | (c << 16) | (d << 24) : (a << 24) | (b << 16) | (c << 8) | d
}

interface ExifSegment {
  start: number
  end: number
  payload: Uint8Array
}

function findExifSegment(bytes: Uint8Array): ExifSegment | null {
  if (!isJpeg(bytes)) return null
  let offset = 2
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null
    const marker = bytes[offset + 1] ?? 0
    if (marker === 0xda || marker === 0xd9) return null
    const length = readUint16(bytes, offset + 2, false)
    if (length < 2 || offset + 2 + length > bytes.length) return null
    if (marker === 0xe1) {
      const payload = bytes.subarray(offset + 4, offset + 2 + length)
      if (exifHeader.every((value, index) => payload[index] === value)) {
        return { start: offset, end: offset + 2 + length, payload }
      }
    }
    offset += 2 + length
  }
  return null
}

export function jpegHasExif(bytes: Uint8Array): boolean {
  return findExifSegment(bytes) !== null
}

export function jpegHasGps(bytes: Uint8Array): boolean {
  const segment = findExifSegment(bytes)
  if (!segment) return false
  const tiff = segment.payload.subarray(6)
  if (tiff.length < 8) return false
  const little = tiff[0] === 0x49 && tiff[1] === 0x49
  const big = tiff[0] === 0x4d && tiff[1] === 0x4d
  if (!little && !big) return false
  const ifd = readUint32(tiff, 4, little)
  if (ifd + 2 > tiff.length) return false
  const count = readUint16(tiff, ifd, little)
  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * 12
    if (entry + 12 > tiff.length) return false
    if (readUint16(tiff, entry, little) === 0x8825) return true
  }
  return false
}

function withOrientation(payload: Uint8Array, orientation: number): Uint8Array {
  const copy = new Uint8Array(payload)
  const tiff = copy.subarray(6)
  if (tiff.length < 8) return copy
  const little = tiff[0] === 0x49 && tiff[1] === 0x49
  const big = tiff[0] === 0x4d && tiff[1] === 0x4d
  if (!little && !big) return copy
  const ifd = readUint32(tiff, 4, little)
  if (ifd + 2 > tiff.length) return copy
  const count = readUint16(tiff, ifd, little)
  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * 12
    if (entry + 12 > tiff.length) break
    if (readUint16(tiff, entry, little) === 0x0112) {
      writeUint16(tiff, entry + 8, orientation, little)
      break
    }
  }
  return copy
}

export function stripJpegExif(bytes: Uint8Array): Uint8Array {
  const segment = findExifSegment(bytes)
  if (!segment) return bytes
  const next = new Uint8Array(bytes.length - (segment.end - segment.start))
  next.set(bytes.subarray(0, segment.start), 0)
  next.set(bytes.subarray(segment.end), segment.start)
  return next
}

export function copyJpegExif(source: Uint8Array, output: Uint8Array): Uint8Array {
  const segment = findExifSegment(source)
  if (!segment || !isJpeg(output)) return output
  const cleaned = stripJpegExif(output)
  // Pixels are already oriented while decoding, so the copied tag must say "normal".
  const payload = withOrientation(segment.payload, 1)
  const app1Length = payload.length + 2
  const next = new Uint8Array(cleaned.length + 4 + payload.length)
  next[0] = 0xff
  next[1] = 0xd8
  next[2] = 0xff
  next[3] = 0xe1
  next[4] = (app1Length >> 8) & 0xff
  next[5] = app1Length & 0xff
  next.set(payload, 6)
  next.set(cleaned.subarray(2), 6 + payload.length)
  return next
}

export function exifHint(removeExif: boolean, inputIsJpeg: boolean, outputIsJpeg: boolean): string {
  if (removeExif) return 'Location and camera info will be removed from the saved file.'
  if (inputIsJpeg && outputIsJpeg) {
    return 'JPEG to JPEG keeps location and camera info. The photo is saved upright, so the orientation tag is set to normal.'
  }
  return 'This conversion saves the picture without location and camera info. Choose JPEG output from a JPEG photo to keep that info.'
}
