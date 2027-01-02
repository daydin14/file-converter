import { useCallback, useEffect, useRef } from 'react'
import { DropZone } from '../../components/DropZone'
import { Field } from '../../components/Field'
import { FileQueue } from '../../components/FileQueue'
import { Notice } from '../../components/Notice'
import { ResetDefaults, ToolActions } from '../../components/ToolActions'
import { useAutoConvert } from '../../hooks/useAutoConvert'
import { useFileQueue } from '../../hooks/useFileQueue'
import { usePasteFiles } from '../../hooks/usePasteFiles'
import { usePanelQueueAdd } from '../../extension/usePanelTool'
import { usePersistedSettings } from '../../hooks/usePersistedSettings'
import { toBlob } from '../../lib/bytes'
import { ConversionError, errorMessage } from '../../lib/errors'
import { replaceExtension } from '../../lib/filenames'
import { clampQuality } from '../../lib/image/geometry'
import { formatBytes, LIMITS } from '../../lib/limits'
import { getPdfPageCount } from '../../lib/pdf/documents'
import { parsePageSelection } from '../../lib/pdf/ranges'
import { renderPdfPages } from '../../lib/pdf/renderPages'
import { shouldAutoDownload } from '../../lib/autoDownload'
import { saveOutputs } from '../../lib/saveOutputs'
import { zipNamedFiles } from '../../lib/zip'
import { rejectPdf, usePdfDetails } from './usePdfDetails'
import { sizeChangeText } from '../../lib/sizeChange'

const defaults = { format: 'png' as 'png' | 'jpeg', scale: 1.5, quality: 0.85, range: '' }

const noFiles: File[] = []

export function PdfToImagesPanel({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  const queue = useFileQueue('pdf')
  const runId = useRef(0)
  const loaded = useRef(false)
  const { settings, update, reset } = usePersistedSettings('pdf-render', defaults)
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)
  usePdfDetails(queue.items, queue.update)

  useEffect(() => {
    if (loaded.current || initialFiles.length === 0) return
    loaded.current = true
    queue.addFiles(initialFiles, rejectPdf)
  }, [initialFiles, queue])

  const addFiles = useCallback((files: File[] | FileList) => queue.addFiles(files, rejectPdf), [queue])
  const panelAdd = usePanelQueueAdd(addFiles, 'pdf', 'render', compact)
  usePasteFiles(addFiles, !panelAdd)

  const convert = useCallback(async () => {
    if (queue.items.length === 0) return
    const currentRun = ++runId.current
    const outputs: { filename: string; blob: Blob }[] = []
    for (const item of queue.items) {
      if (runId.current !== currentRun) return
      queue.update(item.id, { status: 'working', message: null, output: null, progress: null })
      try {
        const bytes = new Uint8Array(await item.file.arrayBuffer())
        const count = await getPdfPageCount(bytes)
        const pages = settings.range.trim()
          ? parsePageSelection(settings.range, count)
          : count > LIMITS.maxPdfPages
            ? (() => {
                throw new ConversionError(`${item.name} has ${count} pages. Enter a range such as 1-${LIMITS.maxPdfPages}.`)
              })()
            : Array.from({ length: count }, (_, index) => index + 1)
        const rendered = await renderPdfPages(
          bytes,
          pages,
          {
            format: settings.format,
            scale: settings.scale,
            quality: clampQuality(settings.quality),
          },
          (done, total) => {
            queue.update(item.id, {
              progress: { value: done, max: total, label: `Page ${done} of ${total}` },
            })
          },
        )
        if (runId.current !== currentRun) return
        const extension = settings.format === 'jpeg' ? 'jpg' : 'png'
        const stem = replaceExtension(item.name, extension).replace(new RegExp(`\\.${extension}$`, 'i'), '')
        if (rendered.length === 1 && rendered[0]) {
          queue.update(item.id, {
            status: 'done',
            progress: null,
            detail: `Page ${rendered[0].pageNumber} · ${sizeChangeText(item.size, rendered[0].blob.size)}`,
            output: {
              blob: rendered[0].blob,
              filename: `${stem}-page-${rendered[0].pageNumber}.${extension}`,
              previewUrl: URL.createObjectURL(rendered[0].blob),
            },
          })
          outputs.push({ filename: `${stem}-page-${rendered[0].pageNumber}.${extension}`, blob: rendered[0].blob })
          continue
        }
        const zipped = await zipNamedFiles(
          await Promise.all(
            rendered.map(async (page) => ({
              name: `${stem}-page-${page.pageNumber}.${extension}`,
              data: new Uint8Array(await page.blob.arrayBuffer()),
            })),
          ),
        )
        queue.update(item.id, {
          status: 'done',
          progress: null,
          detail: `${rendered.length} images in a ZIP · ${sizeChangeText(item.size, zipped.length)}`,
          output: { blob: toBlob(zipped, 'application/zip'), filename: `${stem}-pages.zip`, previewUrl: null },
        })
        outputs.push({ filename: `${stem}-pages.zip`, blob: toBlob(zipped, 'application/zip') })
      } catch (error) {
        if (runId.current !== currentRun) return
        queue.update(item.id, { status: 'error', progress: null, message: errorMessage(error, 'These pages could not be saved as images.') })
      }
    }
    if (runId.current === currentRun && shouldAutoDownload() && outputs.length > 0) {
      await saveOutputs(outputs, 'pdf-pages.zip')
    }
  }, [queue, settings])

  useAutoConvert(JSON.stringify({ ids: queue.items.map((item) => item.id), settings }), queue.items.length > 0, convert)

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-4'}`}>
        <Field id="page-image-format" label="Image format">
          <select
            id="page-image-format"
            className={compact ? 'select select-sm w-full' : 'select w-full'}
            value={settings.format}
            onChange={(event) => update({ format: event.target.value as 'png' | 'jpeg' })}
          >
            <option value="png">PNG</option>
            <option value="jpeg">JPG</option>
          </select>
        </Field>
        <Field id="page-scale" label="Size" hint="2× is sharper and a larger file.">
          <select
            id="page-scale"
            className={compact ? 'select select-sm w-full' : 'select w-full'}
            value={String(settings.scale)}
            onChange={(event) => update({ scale: Number(event.target.value) })}
          >
            <option value="1">1×</option>
            <option value="1.5">1.5×</option>
            <option value="2">2×</option>
          </select>
        </Field>
        <Field id="page-quality" label={`JPG quality, ${Math.round(settings.quality * 100)}%`} hint="PNG ignores this.">
          <input
            id="page-quality"
            className="range range-primary"
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.quality}
            disabled={settings.format === 'png'}
            onChange={(event) => update({ quality: Number(event.target.value) })}
          />
        </Field>
        <Field id="render-range" label="Pages" hint="Leave blank for every page.">
          <input
            id="render-range"
            className={compact ? 'input input-sm w-full' : 'input w-full'}
            value={settings.range}
            placeholder="1-3, 5"
            onChange={(event) => update({ range: event.target.value })}
          />
        </Field>
        <ResetDefaults onReset={reset} />
      </div>
      {compact ? null : (
        <DropZone
          compact={compact}
          accept=".pdf,application/pdf"
          title="Drop PDFs to turn into images"
          hint={`Up to ${LIMITS.pdf.maxFiles} files, ${formatBytes(LIMITS.pdf.maxFileBytes)} each, and ${LIMITS.maxPdfPages} pages at a time.`}
          onFiles={addFiles}
        />
      )}
      <Notice message={queue.notice} />
      <ToolActions
        compact={compact}
        canDownload={finished.length > 0}
        finishedCount={finished.length}
        canClear={queue.items.length > 0 && !busy}
        onDownload={() =>
          void saveOutputs(
            finished.flatMap((item) => (item.output ? [{ filename: item.output.filename, blob: item.output.blob }] : [])),
            'pdf-pages.zip',
          )
        }
        onClear={queue.clear}
      />
      <FileQueue compact={compact} panelAdd={panelAdd} items={queue.items} onRemove={queue.remove} />
    </div>
  )
}
