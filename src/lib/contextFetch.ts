import { ConversionError } from './errors'
import { formatBytes, LIMITS } from './limits'
import { fileKind } from './routeFiles'
import { baseType, blockedImageMessage, extensionsByType, fetchPendingImage, type PendingImage } from './contextImage'

const extensionsByFileType: Record<string, string> = {
  'application/pdf': 'pdf',
  'text/csv': 'csv',
  'application/csv': 'csv',
  'application/json': 'json',
  'text/json': 'json',
  'application/xml': 'xml',
  'text/xml': 'xml',
  'application/yaml': 'yaml',
  'application/x-yaml': 'yaml',
  'text/yaml': 'yaml',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-excel': 'xls',
}

const knownFileExtensions = new Set([
  'pdf', 'csv', 'json', 'xml', 'yaml', 'yml', 'xlsx', 'xls',
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp', 'ico', 'heic', 'heif',
])

// Names a linked file. The URL's own extension wins; otherwise the server's content type decides.
export function fileNameFromUrl(url: string, type: string): string {
  let last = ''
  try {
    last = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '')
  } catch {
    last = ''
  }
  const clean = last
    .split('')
    .filter((char) => char.charCodeAt(0) >= 32)
    .join('')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .trim()
  const extension = /\.([a-z0-9]+)$/i.exec(clean)?.[1]?.toLowerCase()
  if (extension && knownFileExtensions.has(extension)) return clean.slice(0, 120)
  const fromType = extensionsByFileType[baseType(type)] ?? extensionsByType[baseType(type)]
  const stem = clean.replace(/\.[a-z0-9]{1,5}$/i, '').slice(0, 80) || 'file'
  return fromType ? `${stem}.${fromType}` : clean || 'file'
}

function limitFor(kind: ReturnType<typeof fileKind>): number {
  if (kind === 'pdf') return LIMITS.pdf.maxFileBytes
  if (kind === 'data') return LIMITS.data.maxFileBytes
  return LIMITS.image.maxFileBytes
}

async function fetchOrExplain(url: string, fetchImpl: typeof fetch, what: string): Promise<Response> {
  if (url.startsWith('blob:')) {
    throw new ConversionError(
      `This ${what} only exists inside the page, so the extension cannot read it. Save it, then drop the file here.`,
    )
  }
  if (!/^(https?|data|file):/i.test(url)) {
    throw new ConversionError(`This ${what} address cannot be opened. Save it, then drop the file here.`)
  }
  let response: Response
  try {
    response = await fetchImpl(url)
  } catch {
    if (url.startsWith('file:')) {
      throw new ConversionError(
        'The extension cannot read files on this computer until you turn on "Allow access to file URLs" for it at chrome://extensions. You can also drop the file here.',
      )
    }
    throw new ConversionError(blockedImageMessage.replace('the image', `the ${what}`).replace('Right-click the image', 'Right-click it'))
  }
  if (!response.ok) {
    throw new ConversionError(`The site answered with an error (${response.status}). Save it, then drop the file here.`)
  }
  return response
}

// Fetches a linked file or an open PDF for the "Convert this file" and "PDF to images" menu items.
export async function fetchPendingFile(
  pending: PendingImage,
  fetchImpl: typeof fetch = (...args) => fetch(...args),
): Promise<File> {
  if (pending.kind !== 'file') return fetchPendingImage(pending, fetchImpl)
  const response = await fetchOrExplain(pending.srcUrl, fetchImpl, 'file')
  const blob = await response.blob()
  const type = baseType(response.headers.get('content-type') ?? blob.type ?? '')
  const name = fileNameFromUrl(pending.srcUrl, type)
  if (/\.xls$/i.test(name)) {
    throw new ConversionError('This is the older Excel format (.xls). Open it in Excel or Sheets, save it as .xlsx, then drop it here.')
  }
  if (type === 'text/html') {
    throw new ConversionError('That link opened a web page, not a file. Download the file, then drop it here.')
  }
  const kind = fileKind({ name, type })
  if (kind === 'unknown') throw new ConversionError(`${name} isn't a supported image, PDF, or data file.`)
  if (blob.size === 0) throw new ConversionError('The file came back empty. Download it, then drop it here.')
  const limit = limitFor(kind)
  if (blob.size > limit) throw new ConversionError(`This file is ${formatBytes(blob.size)}. The limit is ${formatBytes(limit)}.`)
  return new File([blob], name, { type: type && type !== 'application/octet-stream' ? type : '' })
}

