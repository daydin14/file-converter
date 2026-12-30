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
import { formatBytes, LIMITS } from '../../lib/limits'
import { extractPdfPages, getPdfPageCount, splitPdfPages } from '../../lib/pdf/documents'
import { parsePageSelection } from '../../lib/pdf/ranges'
import { shouldAutoDownload } from '../../lib/autoDownload'
import { saveOutputs } from '../../lib/saveOutputs'
import { rejectPdf, usePdfDetails } from './usePdfDetails'

const defaults = { mode: 'pages' as 'pages' | 'range', range: '' }

function stemOf(name: string): string {
  return replaceExtension(name, 'pdf').replace(/\.pdf$/i, '')
}

const noFiles: File[] = []

export function SplitPdfPanel({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  const queue = useFileQueue('pdf')
  const runId = useRef(0)
  const loaded = useRef(false)
  const { settings, update, reset } = usePersistedSettings('pdf-extract', defaults)
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)
  usePdfDetails(queue.items, queue.update)

  useEffect(() => {
    if (loaded.current || initialFiles.length === 0) return
    loaded.current = true
    queue.addFiles(initialFiles, rejectPdf)
  }, [initialFiles, queue])

  const addFiles = useCallback((files: File[] | FileList) => queue.addFiles(files, rejectPdf), [queue])
  const panelAdd = usePanelQueueAdd(addFiles, 'pdf', 'split', compact)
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
        const pages =
          settings.mode === 'range'
            ? parsePageSelection(settings.range, count)
            : count > LIMITS.maxPdfPages
              ? (() => {
                  throw new ConversionError(
                    `${item.name} has ${count} pages. Enter a range of up to ${LIMITS.maxPdfPages}, such as 1-${LIMITS.maxPdfPages}.`,
                  )
                })()
              : Array.from({ length: count }, (_, index) => index + 1)
        const stem = stemOf(item.name)
        if (pages.length === 1) {
          const output = await extractPdfPages(bytes, pages, (done, total) => {
            queue.update(item.id, { progress: { value: done, max: total, label: `Page ${done} of ${total}` } })
          })
          queue.update(item.id, {
            status: 'done',
            progress: null,
            detail: `${count} ${count === 1 ? 'page' : 'pages'}`,
            output: { blob: toBlob(output, 'application/pdf'), filename: `${stem}-page-${pages[0]}.pdf`, previewUrl: null },
          })
          outputs.push({ filename: `${stem}-page-${pages[0]}.pdf`, blob: toBlob(output, 'application/pdf') })
          continue
        }
        if (settings.mode === 'range') {
          const output = await extractPdfPages(bytes, pages, (done, total) => {
            queue.update(item.id, { progress: { value: done, max: total, label: `Page ${done} of ${total}` } })
          })
          queue.update(item.id, {
            status: 'done',
            progress: null,
            detail: `${pages.length} pages extracted`,
              output: { blob: toBlob(output, 'application/pdf'), filename: `${stem}-pages.pdf`, previewUrl: null },
            })
            outputs.push({ filename: `${stem}-pages.pdf`, blob: toBlob(output, 'application/pdf') })
            continue
          }
        const parts = await splitPdfPages(bytes, pages, (done, total) => {
          queue.update(item.id, { progress: { value: done, max: total, label: `Page ${done} of ${total}` } })
        })
        const zipped = await (
          await import('../../lib/zip')
        ).zipNamedFiles(parts.map((part, index) => ({ name: `${stem}-page-${pages[index]}.pdf`, data: part })))
        queue.update(item.id, {
          status: 'done',
          progress: null,
          detail: `${parts.length} PDFs in a ZIP`,
          output: { blob: toBlob(zipped, 'application/zip'), filename: `${stem}-pages.zip`, previewUrl: null },
        })
        outputs.push({ filename: `${stem}-pages.zip`, blob: toBlob(zipped, 'application/zip') })
      } catch (error) {
        if (runId.current !== currentRun) return
        queue.update(item.id, { status: 'error', progress: null, message: errorMessage(error, 'This PDF could not be split.') })
      }
    }
    if (runId.current === currentRun && shouldAutoDownload() && outputs.length > 0) {
      await saveOutputs(outputs, 'extracted-pages.zip')
    }
  }, [queue, settings])

  useAutoConvert(JSON.stringify({ ids: queue.items.map((item) => item.id), settings }), queue.items.length > 0, convert)

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold">What to download</legend>
        <label className="flex items-center gap-3 text-sm">
          <input className="radio radio-primary" type="radio" name="extract-mode" checked={settings.mode === 'pages'} onChange={() => update({ mode: 'pages' })} />
          One PDF per page
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input className="radio radio-primary" type="radio" name="extract-mode" checked={settings.mode === 'range'} onChange={() => update({ mode: 'range' })} />
          Chosen pages in one PDF
        </label>
      </fieldset>
      {settings.mode === 'range' ? (
        <Field id="page-range" label="Pages" hint="Example: 1-3, 5, 8-">
          <input
            id="page-range"
            className={compact ? 'input input-sm w-full' : 'input w-full max-w-md'}
            value={settings.range}
            onChange={(event) => update({ range: event.target.value })}
            placeholder="1-3, 5"
          />
        </Field>
      ) : (
        <p className="text-sm text-base-content/70">
          PDFs with more than {LIMITS.maxPdfPages} pages need a range, so the browser does not try to build hundreds of files.
        </p>
      )}
      <ResetDefaults onReset={reset} />
      {compact ? null : (
        <DropZone
          compact={compact}
          accept=".pdf,application/pdf"
          title="Drop PDFs to extract pages"
          hint={`Up to ${LIMITS.pdf.maxFiles} files, ${formatBytes(LIMITS.pdf.maxFileBytes)} each.`}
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
            'extracted-pages.zip',
          )
        }
        onClear={queue.clear}
      />
      <FileQueue compact={compact} panelAdd={panelAdd} items={queue.items} onRemove={queue.remove} />
    </div>
  )
}
