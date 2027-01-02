import type { ImageConvertOptions, OutputImageFormat } from './image/convert'

export const quickActions = ['png', 'jpg', 'webp', 'compress'] as const
export type QuickAction = (typeof quickActions)[number]

export const compressMaxEdge = 2560

export function isQuickAction(value: unknown): value is QuickAction {
  return typeof value === 'string' && (quickActions as readonly string[]).includes(value)
}

// Compress keeps JPEGs as JPEG. Everything else becomes WebP, which keeps transparency.
export function quickConvertOptions(action: QuickAction, sourceType: string): ImageConvertOptions {
  const base = { maxWidth: null, maxHeight: null, allowUpscale: false, removeExif: false }
  if (action === 'png') return { ...base, format: 'png', quality: 1 }
  if (action === 'jpg') return { ...base, format: 'jpeg', quality: 0.9 }
  if (action === 'webp') return { ...base, format: 'webp', quality: 0.85 }
  const format: OutputImageFormat = /jpe?g/i.test(sourceType) ? 'jpeg' : 'webp'
  return { ...base, format, quality: 0.7, maxWidth: compressMaxEdge, maxHeight: compressMaxEdge, removeExif: true }
}

export function isPdfUrl(url: string | undefined): boolean {
  if (!url) return false
  try {
    const parsed = new URL(url)
    if (!/^(https?|file):$/.test(parsed.protocol)) return false
    return /\.pdf$/i.test(parsed.pathname)
  } catch {
    return false
  }
}
