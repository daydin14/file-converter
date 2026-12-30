import { useRef, useState } from 'react'
import { FiDownload } from 'react-icons/fi'
import { DropZone } from '../components/DropZone'
import { Field } from '../components/Field'
import { FileQueue } from '../components/FileQueue'
import { Notice } from '../components/Notice'
import { useFileQueue } from '../hooks/useFileQueue'
import { toBlob } from '../lib/bytes'
import { downloadBlob } from '../lib/download'
import { ConversionError, errorMessage } from '../lib/errors'
import { replaceExtension } from '../lib/filenames'
import { convertImageFile, imageAccept, isAcceptedImageName } from '../lib/image/convert'
import { extractPdfPages, getPdfPageCount, imagesToPdf, mergePdfs, type PdfPageSize } from '../lib/pdf/documents'
import { parsePageSelection } from '../lib/pdf/ranges'
import { renderPdfPages } from '../lib/pdf/renderPages'
import { saveOutputs } from '../lib/saveOutputs'
import { zipNamedFiles } from '../lib/zip'

const modes = [
  { id: 'images', label: 'Images to PDF' },
  { id: 'merge', label: 'Merge' },
  { id: 'split', label: 'Split' },
  { id: 'render', label: 'Pages to images' },
] as const

type PdfMode = (typeof modes)[number]['id']

function rejectPdf(file: File): string | null {
  const pdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  return pdf ? null : `${file.name || 'That file'} is not a PDF.`
}

export function PdfTool() {
  const [mode, setMode] = useState<PdfMode>('images')

  return (
    <div className="flex flex-col gap-3">
      <Field id="panel-pdf-mode" label="PDF tool">
        <select
          id="panel-pdf-mode"
          className="select select-sm w-full"
          value={mode}
          onChange={(event) => setMode(event.target.value as PdfMode)}
        >
          {modes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </Field>
      {mode === 'images' ? <ImagesToPdf /> : null}
      {mode === 'merge' ? <MergePdfs /> : null}
      {mode === 'split' ? <SplitPdf /> : null}
      {mode === 'render' ? <PagesToImages /> : null}
    </div>
  )
}

function ImagesToPdf() {
  const queue = useFileQueue('image')
  const lock = useRef(false)
  const [pageSize, setPageSize] = useState<PdfPageSize>('a4')
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)
  const busy = queue.items.some((item) => item.status === 'working')

  async function convert() {
    if (lock.current || queue.items.length === 0) return
    lock.current = true
    setResult(null)
    const prepared: { bytes: Uint8Array; kind: 'png' | 'jpg' }[] = []
    try {
      for (const item of queue.items) {
        queue.update(item.id, { status: 'working', message: null, output: null })
        try {
          const blob = await convertImageFile(item.file, {
            format: 'png',
            quality: 0.92,
            maxWidth: null,
            maxHeight: null,
            allowUpscale: false,
          })
          prepared.push({ bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'png' })
          queue.update(item.id, { status: 'done', message: 'Added to the PDF.' })
        } catch (error) {
          queue.update(item.id, { status: 'error', message: errorMessage(error, 'This image could not be added.') })
        }
      }
      if (prepared.length === 0) return
      const pdf = await imagesToPdf(prepared, pageSize)
      setResult({ blob: toBlob(pdf, 'application/pdf'), filename: 'images.pdf' })
    } catch (error) {
      queue.setNotice(errorMessage(error, 'The PDF could not be created.'))
    } finally {
      lock.current = false
    }
  }

  return (
    <>
      <Field id="panel-pdf-size" label="Page size">
        <select
          id="panel-pdf-size"
          className="select select-sm w-full"
          value={pageSize}
          onChange={(event) => setPageSize(event.target.value as PdfPageSize)}
        >
          <option value="a4">A4</option>
          <option value="letter">Letter</option>
          <option value="fit">Fit image</option>
        </select>
      </Field>
      <DropZone
        compact
        accept={imageAccept}
        title="Drop images, or browse"
        hint="Each image becomes a page"
        onFiles={(files) => queue.addFiles(files, (file) => (isAcceptedImageName(file.name, file.type) ? null : `${file.name} is not a supported image.`))}
      />
      <Notice message={queue.notice} />
      <FileQueue compact items={queue.items} onRemove={queue.remove} onMove={queue.move} />
      <Actions
        busy={busy}
        canConvert={queue.items.length > 0}
        canDownload={Boolean(result)}
        convertLabel="Make PDF"
        onConvert={() => void convert()}
        onDownload={() => result && downloadBlob(result.blob, result.filename)}
        onClear={() => {
          queue.clear()
          setResult(null)
        }}
      />
    </>
  )
}

function MergePdfs() {
  const queue = useFileQueue('pdf')
  const lock = useRef(false)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)
  const busy = queue.items.some((item) => item.status === 'working')

  async function convert() {
    if (lock.current || queue.items.length < 2) return
    lock.current = true
    setResult(null)
    try {
      const buffers = []
      for (const item of queue.items) {
        queue.update(item.id, { status: 'working', message: null })
        buffers.push(new Uint8Array(await item.file.arrayBuffer()))
      }
      const merged = await mergePdfs(buffers)
      for (const item of queue.items) queue.update(item.id, { status: 'done', message: null })
      setResult({ blob: toBlob(merged, 'application/pdf'), filename: 'merged.pdf' })
    } catch (error) {
      queue.setNotice(errorMessage(error, 'Those PDFs could not be merged.'))
      for (const item of queue.items) queue.update(item.id, { status: 'error', message: 'Not merged.' })
    } finally {
      lock.current = false
    }
  }

  return (
    <>
      <DropZone compact accept="application/pdf,.pdf" title="Drop PDFs, or browse" hint="Files are merged in list order" onFiles={(files) => queue.addFiles(files, rejectPdf)} />
      <Notice message={queue.notice} />
      <FileQueue compact items={queue.items} onRemove={queue.remove} onMove={queue.move} />
      <Actions
        busy={busy}
        canConvert={queue.items.length >= 2}
        canDownload={Boolean(result)}
        convertLabel="Merge"
        onConvert={() => void convert()}
        onDownload={() => result && downloadBlob(result.blob, result.filename)}
        onClear={() => {
          queue.clear()
          setResult(null)
        }}
      />
    </>
  )
}

function SplitPdf() {
  const queue = useFileQueue('pdf')
  const lock = useRef(false)
  const [range, setRange] = useState('')
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)

  async function convert() {
    if (lock.current || queue.items.length === 0) return
    lock.current = true
    try {
      for (const item of queue.items) {
        queue.update(item.id, { status: 'working', message: null, output: null })
        try {
          const bytes = new Uint8Array(await item.file.arrayBuffer())
          const count = await getPdfPageCount(bytes)
          const pages = range.trim() ? parsePageSelection(range, count) : Array.from({ length: count }, (_, index) => index + 1)
          const extracted = await extractPdfPages(bytes, pages)
          queue.update(item.id, {
            status: 'done',
            message: null,
            output: {
              blob: toBlob(extracted, 'application/pdf'),
              filename: replaceExtension(item.name, 'pdf').replace(/\.pdf$/i, '-pages.pdf'),
              previewUrl: null,
            },
          })
        } catch (error) {
          queue.update(item.id, { status: 'error', message: errorMessage(error, 'This PDF could not be split.') })
        }
      }
    } finally {
      lock.current = false
    }
  }

  return (
    <>
      <Field id="panel-pdf-range" label="Pages" hint="Leave blank to keep every page. Example: 1-3, 5.">
        <input id="panel-pdf-range" className="input input-sm w-full" value={range} onChange={(event) => setRange(event.target.value)} />
      </Field>
      <DropZone compact accept="application/pdf,.pdf" title="Drop PDFs, or browse" hint="Extract the pages you name" onFiles={(files) => queue.addFiles(files, rejectPdf)} />
      <Notice message={queue.notice} />
      <FileQueue compact items={queue.items} onRemove={queue.remove} />
      <Actions
        busy={busy}
        canConvert={queue.items.length > 0}
        canDownload={finished.length > 0}
        convertLabel="Extract"
        onConvert={() => void convert()}
        onDownload={() =>
          void saveOutputs(
            finished.flatMap((item) => (item.output ? [{ filename: item.output.filename, blob: item.output.blob }] : [])),
            'split-pdfs.zip',
          )
        }
        onClear={queue.clear}
      />
    </>
  )
}

function PagesToImages() {
  const queue = useFileQueue('pdf')
  const lock = useRef(false)
  const [format, setFormat] = useState<'png' | 'jpeg'>('png')
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)

  async function convert() {
    if (lock.current || queue.items.length === 0) return
    lock.current = true
    try {
      for (const item of queue.items) {
        queue.update(item.id, { status: 'working', message: null, output: null })
        try {
          const bytes = new Uint8Array(await item.file.arrayBuffer())
          const count = await getPdfPageCount(bytes)
          const pages = Array.from({ length: count }, (_, index) => index + 1)
          const rendered = await renderPdfPages(bytes, pages, { format, scale: 1.5, quality: 0.85 })
          const extension = format === 'jpeg' ? 'jpg' : 'png'
          const stem = replaceExtension(item.name, 'pdf').replace(/\.pdf$/i, '')
          if (rendered.length === 1 && rendered[0]) {
            queue.update(item.id, {
              status: 'done',
              message: null,
              output: {
                blob: rendered[0].blob,
                filename: `${stem}-page-1.${extension}`,
                previewUrl: URL.createObjectURL(rendered[0].blob),
              },
            })
          } else {
            const zipped = await zipNamedFiles(await Promise.all(rendered.map(async (page) => ({
              name: `${stem}-page-${page.pageNumber}.${extension}`,
              data: new Uint8Array(await page.blob.arrayBuffer()),
            }))))
            queue.update(item.id, {
              status: 'done',
              message: `${rendered.length} pages`,
              output: { blob: toBlob(zipped, 'application/zip'), filename: `${stem}-pages.zip`, previewUrl: null },
            })
          }
        } catch (error) {
          const message = error instanceof ConversionError ? error.message : errorMessage(error, 'These pages could not be saved.')
          queue.update(item.id, { status: 'error', message })
        }
      }
    } finally {
      lock.current = false
    }
  }

  return (
    <>
      <Field id="panel-pdf-image-format" label="Image format">
        <select
          id="panel-pdf-image-format"
          className="select select-sm w-full"
          value={format}
          onChange={(event) => setFormat(event.target.value as 'png' | 'jpeg')}
        >
          <option value="png">PNG</option>
          <option value="jpeg">JPG</option>
        </select>
      </Field>
      <DropZone compact accept="application/pdf,.pdf" title="Drop PDFs, or browse" hint="Each page becomes an image" onFiles={(files) => queue.addFiles(files, rejectPdf)} />
      <Notice message={queue.notice} />
      <FileQueue compact items={queue.items} onRemove={queue.remove} />
      <Actions
        busy={busy}
        canConvert={queue.items.length > 0}
        canDownload={finished.length > 0}
        convertLabel="Save images"
        onConvert={() => void convert()}
        onDownload={() =>
          void saveOutputs(
            finished.flatMap((item) => (item.output ? [{ filename: item.output.filename, blob: item.output.blob }] : [])),
            'pdf-pages.zip',
          )
        }
        onClear={queue.clear}
      />
    </>
  )
}

function Actions({
  busy,
  canConvert,
  canDownload,
  convertLabel,
  onConvert,
  onDownload,
  onClear,
}: {
  busy: boolean
  canConvert: boolean
  canDownload: boolean
  convertLabel: string
  onConvert: () => void
  onDownload: () => void
  onClear: () => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn btn-primary btn-sm" disabled={busy || !canConvert} onClick={onConvert}>
        {busy ? 'Working…' : convertLabel}
      </button>
      <button type="button" className="btn btn-sm" disabled={!canDownload} onClick={onDownload}>
        <FiDownload aria-hidden="true" />
        Download
      </button>
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onClear}>
        Clear
      </button>
    </div>
  )
}
