import { ConversionError } from '../errors'
import { LIMITS } from '../limits'

export interface RenderedPage {
  pageNumber: number
  blob: Blob
}

function extensionPdfjsAssets() {
  if (import.meta.env.VITE_EXTENSION !== 'true') return {}
  const base = new URL('./pdfjs/', window.location.href)
  return {
    cMapUrl: new URL('cmaps/', base).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('standard_fonts/', base).href,
    wasmUrl: new URL('wasm/', base).href,
  }
}

async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new ConversionError('This browser could not save a page image. Try PNG.'))
          return
        }
        resolve(blob)
      },
      type,
      quality,
    )
  })
}

export async function renderPdfThumbnails(
  bytes: Uint8Array,
  pageCount: number,
  onProgress?: (done: number, total: number) => void,
): Promise<RenderedPage[]> {
  const count = Math.min(pageCount, LIMITS.maxPdfPages)
  const pages = Array.from({ length: count }, (_, index) => index + 1)
  return renderPdfPages(bytes, pages, { format: 'jpeg', scale: 0.25, quality: 0.7 }, onProgress)
}

export async function renderPdfPages(
  bytes: Uint8Array,
  pages: number[],
  options: { format: 'png' | 'jpeg'; scale: number; quality: number },
  onProgress?: (done: number, total: number) => void,
): Promise<RenderedPage[]> {
  const pdfjs = await loadPdfjs()
  const data = new Uint8Array(bytes.byteLength)
  data.set(bytes)
  const loadingTask = pdfjs.getDocument({ data, enableXfa: false, ...extensionPdfjsAssets() })
  const document = await loadingTask.promise
  const rendered: RenderedPage[] = []

  try {
    for (const pageNumber of pages) {
      const page = await document.getPage(pageNumber)
      const base = page.getViewport({ scale: 1 })
      const limit = Math.min(
        options.scale,
        LIMITS.maxCanvasEdge / base.width,
        LIMITS.maxCanvasEdge / base.height,
      )
      const viewport = page.getViewport({ scale: Math.max(0.2, limit) })
      const canvas = documentCreateCanvas(viewport.width, viewport.height)
      const context = canvas.getContext('2d')
      if (!context) throw new ConversionError('This browser could not draw the PDF page.')
      if (options.format === 'jpeg') {
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
      }
      await page.render({ canvas, viewport }).promise
      const blob = await canvasToBlob(
        canvas,
        options.format === 'jpeg' ? 'image/jpeg' : 'image/png',
        options.quality,
      )
      rendered.push({ pageNumber, blob })
      onProgress?.(rendered.length, pages.length)
      page.cleanup()
    }
  } finally {
    await loadingTask.destroy()
  }

  return rendered
}

function documentCreateCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(width))
  canvas.height = Math.max(1, Math.ceil(height))
  return canvas
}
