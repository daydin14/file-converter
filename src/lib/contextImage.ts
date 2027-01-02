import { ConversionError } from './errors'
import { formatBytes, LIMITS } from './limits'

export const contextMenuId = 'convert-image'
export const pendingImageKey = 'file-converter-pending-image'
export const pendingImageMaxAgeMs = 2 * 60 * 1000
export const pendingNoticeKey = 'file-converter-pending-notice'

export type PendingKind = 'image' | 'file'

export interface PendingImage {
  id: string
  srcUrl: string
  pageUrl?: string
  createdAt: number
  kind?: PendingKind
}

export interface PendingNotice {
  id: string
  message: string
  createdAt: number
}

export const extensionsByType: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/svg+xml': 'svg',
}

const typesByExtension: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  bmp: 'image/bmp',
  ico: 'image/x-icon',
  heic: 'image/heic',
  heif: 'image/heif',
  svg: 'image/svg+xml',
}

function pendingId(now: number): string {
  return `${now}-${Math.random().toString(36).slice(2, 8)}`
}

export function createPendingImage(
  srcUrl: string,
  pageUrl: string | undefined,
  now = Date.now(),
  kind: PendingKind = 'image',
): PendingImage {
  return { id: pendingId(now), srcUrl, pageUrl, createdAt: now, kind }
}

export function createPendingNotice(message: string, now = Date.now()): PendingNotice {
  return { id: pendingId(now), message, createdAt: now }
}

export function parsePendingNotice(value: unknown, now = Date.now()): PendingNotice | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (typeof record.id !== 'string' || typeof record.message !== 'string' || typeof record.createdAt !== 'number') return null
  const age = now - record.createdAt
  if (!record.message.trim() || age < -5000 || age > pendingImageMaxAgeMs) return null
  return { id: record.id, message: record.message, createdAt: record.createdAt }
}

export function parsePendingImage(value: unknown, now = Date.now()): PendingImage | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (typeof record.id !== 'string' || typeof record.srcUrl !== 'string' || typeof record.createdAt !== 'number') return null
  if (!record.srcUrl.trim()) return null
  const age = now - record.createdAt
  if (age < -5000 || age > pendingImageMaxAgeMs) return null
  return {
    id: record.id,
    srcUrl: record.srcUrl,
    pageUrl: typeof record.pageUrl === 'string' ? record.pageUrl : undefined,
    createdAt: record.createdAt,
    kind: record.kind === 'file' ? 'file' : 'image',
  }
}

export function baseType(type: string): string {
  return type.split(';')[0]?.trim().toLowerCase() ?? ''
}

export function imageTypeFromUrl(url: string): string {
  if (url.startsWith('data:')) return baseType(url.slice(5).split(',')[0]?.replace(/;base64$/i, '') ?? '')
  try {
    const name = new URL(url).pathname.split('/').pop() ?? ''
    const extension = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase()
    return extension ? (typesByExtension[extension] ?? '') : ''
  } catch {
    return ''
  }
}

export function imageNameFromUrl(url: string, type: string): string {
  const extension = extensionsByType[baseType(type)] ?? 'png'
  if (url.startsWith('data:') || url.startsWith('blob:')) return `image.${extension}`
  let last = ''
  try {
    last = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '')
  } catch {
    last = ''
  }
  const stem = last
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .split('')
    .filter((char) => char.charCodeAt(0) >= 32)
    .join('')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  return `${stem || 'image'}.${extension}`
}

export const blockedImageMessage =
  'This site does not let extensions read the image. Right-click the image, choose Save image as, then drop the file here.'

export async function fetchPendingImage(
  pending: PendingImage,
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): Promise<File> {
  const url = pending.srcUrl
  if (url.startsWith('blob:')) {
    throw new ConversionError(
      'This image only exists inside the page, so the extension cannot read it. Save the image, then drop the file here.',
    )
  }
  if (!/^(https?|data):/i.test(url)) {
    throw new ConversionError('This image address cannot be opened. Save the image, then drop the file here.')
  }
  let response: Response
  try {
    response = await fetchImpl(url)
  } catch {
    throw new ConversionError(blockedImageMessage)
  }
  if (!response.ok) {
    throw new ConversionError(`The site answered with an error (${response.status}). Save the image, then drop the file here.`)
  }
  const blob = await response.blob()
  const headerType = baseType(response.headers.get('content-type') ?? blob.type ?? '')
  const generic = !headerType || headerType === 'application/octet-stream' || headerType === 'binary/octet-stream'
  const type = headerType.startsWith('image/') ? headerType : generic ? imageTypeFromUrl(url) : headerType
  if (!type.startsWith('image/')) {
    throw new ConversionError('That address did not return an image. Save the image, then drop the file here.')
  }
  if (blob.size === 0) throw new ConversionError('The image came back empty. Save the image, then drop the file here.')
  if (blob.size > LIMITS.image.maxFileBytes) {
    throw new ConversionError(`This image is ${formatBytes(blob.size)}. The limit is ${formatBytes(LIMITS.image.maxFileBytes)}.`)
  }
  return new File([blob], imageNameFromUrl(url, type), { type })
}
