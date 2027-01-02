import { toBlob } from '../bytes'
import { ConversionError } from '../errors'
import { LIMITS, formatBytes } from '../limits'
import { decodeBmp, encodeBmp } from './bmp'
import { copyJpegExif, isJpeg, jpegHasExif, stripJpegExif } from './exif'
import { clampQuality, fitDimensions } from './geometry'
import { decodeHeic, isHeicHeader } from './heic'
import { decodeIco, encodeIco } from './ico'
import { centerCropRect } from './presets'
import { nextScale, searchQuality } from './targetSize'

export type OutputImageFormat = 'png' | 'jpeg' | 'webp' | 'avif' | 'bmp' | 'ico'

export interface ImageConvertOptions {
  format: OutputImageFormat
  quality: number
  maxWidth: number | null
  maxHeight: number | null
  allowUpscale: boolean
  cropSquare?: boolean
  removeExif?: boolean
  targetBytes?: number | null
}

export interface ImageConvertResult {
  blob: Blob
  note: string | null
}

const mimeByFormat: Record<OutputImageFormat, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
}

const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'ico', 'avif', 'heic', 'heif'])
const lossyFormats = new Set<OutputImageFormat>(['jpeg', 'webp', 'avif'])

export function extensionForImage(format: OutputImageFormat): string {
  return format === 'jpeg' ? 'jpg' : format
}

export function imageMime(format: OutputImageFormat): string {
  return mimeByFormat[format]
}

export function isLossyImageFormat(format: OutputImageFormat): boolean {
  return lossyFormats.has(format)
}

export const imageAccept =
  '.png,.jpg,.jpeg,.webp,.gif,.bmp,.ico,.avif,.heic,.heif,image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,image/heic,image/heif,image/x-icon,image/vnd.microsoft.icon'

export function isAcceptedImageName(name: string, type = ''): boolean {
  const extension = name.toLowerCase().split('.').pop() ?? ''
  if (imageExtensions.has(extension)) return true
  return type.startsWith('image/') && type !== 'image/svg+xml'
}

interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  cleanup: () => void
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new ConversionError('This browser could not encode that image. Try PNG or JPG.'))
          return
        }
        resolve(blob)
      },
      type,
      quality,
    )
  })
}

function bitmapFromPixels(bitmap: { width: number; height: number; rgba: Uint8ClampedArray }): DecodedImage {
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const context = canvas.getContext('2d')
  if (!context) throw new ConversionError('This browser could not draw the image.')
  const pixels = new Uint8ClampedArray(bitmap.rgba)
  context.putImageData(new ImageData(pixels, bitmap.width, bitmap.height), 0, 0)
  return { source: canvas, width: bitmap.width, height: bitmap.height, cleanup: () => undefined }
}

async function decodeBitmap(file: Blob): Promise<DecodedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  if (bitmap.width < 1 || bitmap.height < 1) {
    bitmap.close()
    throw new ConversionError('This image has no visible pixels.')
  }
  return {
    source: bitmap,
    width: bitmap.width,
    height: bitmap.height,
    cleanup: () => bitmap.close(),
  }
}

function isIco(header: Uint8Array): boolean {
  return header.length >= 4 && header[0] === 0 && header[1] === 0 && header[2] === 1 && header[3] === 0
}

function isBmp(header: Uint8Array): boolean {
  return header.length >= 2 && header[0] === 0x42 && header[1] === 0x4d
}

async function decodeImage(file: Blob): Promise<DecodedImage> {
  const header = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  if (isHeicHeader(header) && !isIco(header) && !isBmp(header)) {
    try {
      return bitmapFromPixels(await decodeHeic(new Uint8Array(await file.arrayBuffer())))
    } catch (error) {
      if (error instanceof ConversionError) throw error
      throw new ConversionError('This HEIC photo could not be decoded. Export a JPG or PNG and try again.')
    }
  }
  if (isIco(header)) {
    const decoded = decodeIco(new Uint8Array(await file.arrayBuffer()))
    if (decoded.kind === 'png') return decodeBitmap(toBlob(decoded.bytes, 'image/png'))
    return bitmapFromPixels(decoded.bitmap)
  }
  if (isBmp(header)) return bitmapFromPixels(decodeBmp(new Uint8Array(await file.arrayBuffer())))
  try {
    return await decodeBitmap(file)
  } catch (error) {
    if (error instanceof ConversionError) throw error
    throw new ConversionError('This image could not be read. Use PNG, JPG, WebP, GIF, AVIF, HEIC, BMP, or ICO.')
  }
}

export async function browserSupportsAvifEncode(): Promise<boolean> {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  try {
    const blob = await canvasToBlob(canvas, 'image/avif', 0.8)
    return blob.type === 'image/avif'
  } catch {
    return false
  }
}

function drawToCanvas(
  decoded: DecodedImage,
  width: number,
  height: number,
  format: OutputImageFormat,
  cropSquare: boolean,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { alpha: true })
  if (!context) throw new ConversionError('This browser could not create a canvas for the image.')
  const flatten = format === 'jpeg' || format === 'bmp'
  if (flatten) {
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
  }
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  if (cropSquare) {
    const crop = centerCropRect(decoded.width, decoded.height)
    context.drawImage(decoded.source, crop.x, crop.y, crop.size, crop.size, 0, 0, width, height)
  } else {
    context.drawImage(decoded.source, 0, 0, width, height)
  }
  return canvas
}

async function encodeCanvas(canvas: HTMLCanvasElement, format: OutputImageFormat, quality: number): Promise<Blob> {
  if (format === 'bmp') {
    const context = canvas.getContext('2d')
    if (!context) throw new ConversionError('This browser could not read the image pixels.')
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    return toBlob(encodeBmp(pixels.data, canvas.width, canvas.height), mimeByFormat.bmp)
  }

  const encoded = await canvasToBlob(canvas, format === 'ico' ? 'image/png' : mimeByFormat[format], clampQuality(quality))
  if (format === 'avif' && encoded.type !== 'image/avif') {
    throw new ConversionError('This browser cannot encode AVIF. Choose PNG, JPG, or WebP instead.')
  }
  if (format === 'ico') {
    const pngBytes = new Uint8Array(await encoded.arrayBuffer())
    return toBlob(encodeIco(pngBytes, canvas.width, canvas.height), mimeByFormat.ico)
  }
  return encoded
}

async function applyExif(
  sourceBytes: Uint8Array,
  blob: Blob,
  format: OutputImageFormat,
  removeExif: boolean,
): Promise<Blob> {
  if (format !== 'jpeg') return blob
  const output = new Uint8Array(await blob.arrayBuffer())
  if (removeExif) {
    const stripped = stripJpegExif(output)
    return stripped === output ? blob : toBlob(stripped, mimeByFormat.jpeg)
  }
  if (!isJpeg(sourceBytes) || !jpegHasExif(sourceBytes)) return blob
  return toBlob(copyJpegExif(sourceBytes, output), mimeByFormat.jpeg)
}

export async function convertImageFile(file: Blob, options: ImageConvertOptions): Promise<ImageConvertResult> {
  const sourceBytes = new Uint8Array(await file.arrayBuffer())
  const decoded = await decodeImage(file)
  try {
    const sourceSize = options.cropSquare
      ? { width: Math.min(decoded.width, decoded.height), height: Math.min(decoded.width, decoded.height) }
      : decoded
    let size = fitDimensions(sourceSize, options.maxWidth, options.maxHeight, options.allowUpscale)
    if (options.format === 'ico') {
      const scale = Math.min(1, 256 / Math.max(size.width, size.height))
      size = {
        width: Math.max(1, Math.round(size.width * scale)),
        height: Math.max(1, Math.round(size.height * scale)),
      }
    }
    if (size.width > LIMITS.maxCanvasEdge || size.height > LIMITS.maxCanvasEdge) {
      throw new ConversionError(
        `This would be ${size.width}×${size.height}. Set a max width or height of ${LIMITS.maxCanvasEdge} pixels or less.`,
      )
    }

    const targetBytes = options.targetBytes && options.targetBytes > 0 ? options.targetBytes : null
    const useTarget = Boolean(targetBytes && isLossyImageFormat(options.format))
    let quality = clampQuality(options.quality)
    let canvas = drawToCanvas(decoded, size.width, size.height, options.format, Boolean(options.cropSquare))
    let blob = await encodeCanvas(canvas, options.format, quality)
    let note: string | null = null

    if (useTarget && targetBytes) {
      let reached = blob.size <= targetBytes
      // The quality slider is the ceiling: a file already under the target keeps the chosen quality
      // instead of being re-encoded at a higher quality that only makes it bigger.
      const ceiling = quality
      if (!reached) {
        const search = await searchQuality(
          targetBytes,
          async (nextQuality) => {
            const encoded = await encodeCanvas(canvas, options.format, nextQuality)
            return encoded.size
          },
          Math.min(0.1, ceiling),
          ceiling,
        )
        quality = search.quality
        blob = await encodeCanvas(canvas, options.format, quality)
        reached = blob.size <= targetBytes
      }

      let scalePasses = 0
      while (!reached && scalePasses < 6 && Math.max(size.width, size.height) > 32) {
        const scale = nextScale(blob.size, targetBytes)
        size = {
          width: Math.max(1, Math.round(size.width * scale)),
          height: Math.max(1, Math.round(size.height * scale)),
        }
        canvas = drawToCanvas(decoded, size.width, size.height, options.format, Boolean(options.cropSquare))
        const search = await searchQuality(
          targetBytes,
          async (nextQuality) => {
            const encoded = await encodeCanvas(canvas, options.format, nextQuality)
            return encoded.size
          },
          Math.min(0.1, ceiling),
          ceiling,
        )
        quality = search.quality
        blob = await encodeCanvas(canvas, options.format, quality)
        reached = blob.size <= targetBytes
        scalePasses += 1
      }

      note = reached
        ? `Saved at ${formatBytes(blob.size)}, under the ${formatBytes(targetBytes)} target.`
        : `Could not reach ${formatBytes(targetBytes)}. Saved at ${formatBytes(blob.size)}. Try a smaller size or a lower quality.`
    }

    blob = await applyExif(sourceBytes, blob, options.format, Boolean(options.removeExif))
    return { blob, note }
  } finally {
    decoded.cleanup()
  }
}
