import { ConversionError } from '../errors'
import { LIMITS } from '../limits'

async function pdfLib() {
  return import('pdf-lib')
}

export async function loadPdf(bytes: Uint8Array) {
  const { PDFDocument } = await pdfLib()
  try {
    return await PDFDocument.load(bytes)
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (/encrypt|password/i.test(message)) {
      throw new ConversionError('This PDF is password-protected. Remove the password and try again.')
    }
    throw new ConversionError('This PDF could not be opened. It may be damaged.')
  }
}

export async function getPdfPageCount(bytes: Uint8Array): Promise<number> {
  const document = await loadPdf(bytes)
  const count = document.getPageCount()
  if (count < 1) throw new ConversionError('This PDF has no pages.')
  return count
}

export type PdfPageSize = 'a4' | 'letter' | 'fit'
export type PdfImageKind = 'png' | 'jpg'

const paper = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
} as const

export async function imagesToPdf(
  images: { bytes: Uint8Array; kind: PdfImageKind }[],
  pageSize: PdfPageSize,
): Promise<Uint8Array> {
  if (images.length === 0) throw new ConversionError('Add at least one image.')
  const { PDFDocument } = await pdfLib()
  const document = await PDFDocument.create()

  for (const image of images) {
    let embedded
    try {
      embedded = image.kind === 'png' ? await document.embedPng(image.bytes) : await document.embedJpg(image.bytes)
    } catch {
      throw new ConversionError('One image could not be placed on a PDF page. Try a different file.')
    }

    if (pageSize === 'fit') {
      const scale = Math.min(842 / embedded.width, 842 / embedded.height, 1)
      const width = Math.max(1, embedded.width * scale)
      const height = Math.max(1, embedded.height * scale)
      const page = document.addPage([width, height])
      page.drawImage(embedded, { x: 0, y: 0, width, height })
      continue
    }

    const size = paper[pageSize]
    const margin = 36
    const scale = Math.min((size.width - margin * 2) / embedded.width, (size.height - margin * 2) / embedded.height)
    const width = embedded.width * scale
    const height = embedded.height * scale
    const page = document.addPage([size.width, size.height])
    page.drawImage(embedded, {
      x: (size.width - width) / 2,
      y: (size.height - height) / 2,
      width,
      height,
    })
  }

  return document.save()
}

export async function mergePdfs(
  buffers: Uint8Array[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  if (buffers.length < 2) throw new ConversionError('Add at least two PDFs to merge.')
  const { PDFDocument } = await pdfLib()
  const output = await PDFDocument.create()
  const sources = []
  let total = 0
  for (const buffer of buffers) {
    const source = await loadPdf(buffer)
    const indices = source.getPageIndices()
    total += indices.length
    if (total > LIMITS.maxPdfPages) {
      throw new ConversionError(
        `Those PDFs have more than ${LIMITS.maxPdfPages} pages combined. Merge a smaller batch.`,
      )
    }
    sources.push({ source, indices })
  }

  for (const { source, indices } of sources) {
    const copied = await output.copyPages(source, indices)
    for (const page of copied) {
      output.addPage(page)
      onProgress?.(output.getPageCount(), total)
    }
  }

  return output.save()
}

export async function extractPdfPages(
  buffer: Uint8Array,
  pages: number[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  const { PDFDocument } = await pdfLib()
  const source = await loadPdf(buffer)
  const output = await PDFDocument.create()
  const copied = await output.copyPages(
    source,
    pages.map((page) => page - 1),
  )
  for (const [index, page] of copied.entries()) {
    output.addPage(page)
    onProgress?.(index + 1, pages.length)
  }
  return output.save()
}

export interface PdfPageEdit {
  pageNumber: number
  rotation: 0 | 90 | 180 | 270
}

export function normalizeRotation(value: number): 0 | 90 | 180 | 270 {
  const stepped = ((Math.round(value / 90) * 90) % 360 + 360) % 360
  if (stepped === 90 || stepped === 180 || stepped === 270) return stepped
  return 0
}

export async function exportEditedPdf(
  buffer: Uint8Array,
  pages: PdfPageEdit[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array> {
  if (pages.length === 0) throw new ConversionError('Keep at least one page.')
  const { PDFDocument, degrees } = await pdfLib()
  const source = await loadPdf(buffer)
  const count = source.getPageCount()
  const output = await PDFDocument.create()

  for (const edit of pages) {
    if (edit.pageNumber < 1 || edit.pageNumber > count) {
      throw new ConversionError(`Page ${edit.pageNumber} is not in this PDF.`)
    }
    const [copied] = await output.copyPages(source, [edit.pageNumber - 1])
    if (!copied) throw new ConversionError(`Page ${edit.pageNumber} could not be copied.`)
    const current = copied.getRotation().angle
    copied.setRotation(degrees(normalizeRotation(current + edit.rotation)))
    output.addPage(copied)
    onProgress?.(output.getPageCount(), pages.length)
  }

  return output.save()
}

export async function splitPdfGroups(
  buffer: Uint8Array,
  groups: number[][],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array[]> {
  const { PDFDocument } = await pdfLib()
  const source = await loadPdf(buffer)
  const count = source.getPageCount()
  const outputs: Uint8Array[] = []
  for (const group of groups) {
    if (group.length === 0) throw new ConversionError('Each file needs at least one page.')
    for (const pageNumber of group) {
      if (pageNumber < 1 || pageNumber > count) throw new ConversionError(`Page ${pageNumber} is not in this PDF.`)
    }
    const output = await PDFDocument.create()
    const copied = await output.copyPages(
      source,
      group.map((page) => page - 1),
    )
    for (const page of copied) output.addPage(page)
    outputs.push(await output.save())
    onProgress?.(outputs.length, groups.length)
  }
  return outputs
}

export async function splitPdfPages(
  buffer: Uint8Array,
  pages: number[],
  onProgress?: (done: number, total: number) => void,
): Promise<Uint8Array[]> {
  const { PDFDocument } = await pdfLib()
  const source = await loadPdf(buffer)
  const outputs: Uint8Array[] = []
  for (const pageNumber of pages) {
    const output = await PDFDocument.create()
    const [page] = await output.copyPages(source, [pageNumber - 1])
    if (!page) throw new ConversionError(`Page ${pageNumber} could not be copied.`)
    output.addPage(page)
    outputs.push(await output.save())
    onProgress?.(outputs.length, pages.length)
  }
  return outputs
}
