import { toBlob } from '../bytes'
import { ConversionError } from '../errors'
import { LIMITS } from '../limits'
import { getPdfPageCount, imagesToPdf } from './documents'
import { renderPdfPages } from './renderPages'

export function dpiToScale(dpi: number): number {
  if (!Number.isFinite(dpi) || dpi <= 0) return 1
  return Math.min(3, Math.max(0.4, dpi / 72))
}

export async function compressPdf(
  bytes: Uint8Array,
  options: { quality: number; dpi: number },
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const count = await getPdfPageCount(bytes)
  if (count > LIMITS.maxPdfPages) {
    throw new ConversionError(`This PDF has ${count} pages. Compress up to ${LIMITS.maxPdfPages} pages at a time.`)
  }
  const pages = Array.from({ length: count }, (_, index) => index + 1)
  const rendered = await renderPdfPages(bytes, pages, {
    format: 'jpeg',
    scale: dpiToScale(options.dpi),
    quality: options.quality,
  }, onProgress)
  const images = []
  for (const page of rendered) {
    images.push({ bytes: new Uint8Array(await page.blob.arrayBuffer()), kind: 'jpg' as const })
  }
  if (images.length === 0) throw new ConversionError('This PDF has no pages to compress.')
  return imagesToPdf(images, 'fit')
}

export function compressedPdfBlob(bytes: Uint8Array): Blob {
  return toBlob(bytes, 'application/pdf')
}
