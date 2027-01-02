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
import { extractPdfPages, getPdfPageCount, splitPdfGroups, splitPdfPages } from '../../lib/pdf/documents'
import { chunkPageGroups, groupFileName, parsePageGroups, parsePageSelection } from '../../lib/pdf/ranges'
import { sizeChangeText } from '../../lib/sizeChange'
import { shouldAutoDownload } from '../../lib/autoDownload'
import { saveOutputs } from '../../lib/saveOutputs'
import { rejectPdf, usePdfDetails } from './usePdfDetails'

type ExtractMode = 'pages' | 'range' | 'groups' | 'every'
const defaults = { mode: 'pages' as ExtractMode, range: '', groups: '', every: '2' }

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
        const stem = stemOf(item.name)
        const onProgress = (done: number, total: number) => {
          queue.update(item.id, { progress: { value: done, max: total, label: `File ${done} of ${total}` } })
        }
        if (settings.mode === 'groups' || settings.mode === 'every') {
          const groups =
            settings.mode === 'groups' ? parsePageGroups(settings.groups, count) : chunkPageGroups(count, Number(settings.every))
          const parts = await splitPdfGroups(bytes, groups, onProgress)
          const files = parts.map((part, index) => ({ name: groupFileName(stem, groups[index] ?? []), data: part }))
          const blob =
            files.length === 1 && files[0]
              ? toBlob(files[0].data, 'application/pdf')
              : toBlob(await (await import('../../lib/zip')).zipNamedFiles(files), 'application/zip')
          const filename = files.length === 1 && files[0] ? files[0].name : `${stem}-split.zip`
          queue.update(item.id, {
            status: 'done',
            progress: null,
            detail: `${files.length === 1 ? '1 PDF' : `${files.length} PDFs in a ZIP`} · ${sizeChangeText(item.size, blob.size)}`,
            output: { blob, filename, previewUrl: null },
          })
          outputs.push({ filename, blob })
          continue
        }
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
        if (pages.length === 1) {
          const output = await extractPdfPages(bytes, pages, (done, total) => {
            queue.update(item.id, { progress: { value: done, max: total, label: `Page ${done} of ${total}` } })
          })
          queue.update(item.id, {
            status: 'done',
            progress: null,
            detail: `Page ${pages[0]} · ${sizeChangeText(item.size, output.length)}`,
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
            detail: `${pages.length} pages extracted · ${sizeChangeText(item.size, output.length)}`,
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
          detail: `${parts.length} PDFs in a ZIP · ${sizeChangeText(item.size, zipped.length)}`,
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
        <label className="flex items-center gap-3 text-sm">
          <input className="radio radio-primary" type="radio" name="extract-mode" checked={settings.mode === 'groups'} onChange={() => update({ mode: 'groups' })} />
          Split into files by ranges
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input className="radio radio-primary" type="radio" name="extract-mode" checked={settings.mode === 'every'} onChange={() => update({ mode: 'every' })} />
          Split every few pages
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
      ) : settings.mode === 'groups' ? (
        <Field id="page-groups" label="Ranges, one file each" hint="Example: 1-3, 4-6, 7- makes three PDFs. 7- runs to the last page.">
          <input
            id="page-groups"
            className={compact ? 'input input-sm w-full' : 'input w-full max-w-md'}
            value={settings.groups}
            onChange={(event) => update({ groups: event.target.value })}
            placeholder="1-3, 4-6, 7-"
          />
        </Field>
      ) : settings.mode === 'every' ? (
        <Field id="page-every" label="Pages in each file" hint="Example: 2 turns a 10-page PDF into five 2-page PDFs.">
          <input
            id="page-every"
            className={compact ? 'input input-sm w-full' : 'input w-full max-w-40'}
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={settings.every}
            onChange={(event) => update({ every: event.target.value })}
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
          title="Drop PDFs to split or extract pages"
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
