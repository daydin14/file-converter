import { useCallback, useEffect, useRef, useState } from 'react'
import { DropZone } from '../../components/DropZone'
import { Field } from '../../components/Field'
import { Notice } from '../../components/Notice'
import { ResetDefaults, ToolActions } from '../../components/ToolActions'
import { WorkProgress, WorkingBadge } from '../../components/WorkProgress'
import { useFileQueue, type QueueItem } from '../../hooks/useFileQueue'
import { usePasteFiles } from '../../hooks/usePasteFiles'
import { usePanelQueueAdd } from '../../extension/usePanelTool'
import { PanelQueueDrop } from '../../components/PanelQueueDrop'
import { usePersistedSettings } from '../../hooks/usePersistedSettings'
import { errorMessage } from '../../lib/errors'
import { replaceExtension } from '../../lib/filenames'
import { clampQuality } from '../../lib/image/geometry'
import { formatBytes, LIMITS } from '../../lib/limits'
import { compressPdf, compressedPdfBlob } from '../../lib/pdf/compress'
import { saveOutputs } from '../../lib/saveOutputs'
import { sizeChangeText } from '../../lib/sizeChange'
import { rejectPdf } from './usePdfDetails'

const defaults = { quality: 0.7, dpi: 120 }
const noFiles: File[] = []

export function CompressPdfPanel({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  const queue = useFileQueue('pdf')
  const loaded = useRef(false)
  const { settings, update, reset } = usePersistedSettings('pdf-compress', defaults)
  const [busy, setBusy] = useState(false)
  const finished = queue.items.filter((item) => item.output)

  useEffect(() => {
    if (loaded.current || initialFiles.length === 0) return
    loaded.current = true
    queue.addFiles(initialFiles, rejectPdf)
  }, [initialFiles, queue])

  const addFiles = useCallback((files: File[] | FileList) => queue.addFiles(files, rejectPdf), [queue])
  const panelAdd = usePanelQueueAdd(addFiles, 'pdf', 'compress', compact)
  usePasteFiles(addFiles, !panelAdd)

  async function compressAll() {
    if (queue.items.length === 0) return
    setBusy(true)
    for (const item of queue.items) {
      queue.update(item.id, { status: 'working', message: null, output: null, progress: null })
      try {
        const bytes = new Uint8Array(await item.file.arrayBuffer())
        const output = await compressPdf(bytes, { quality: clampQuality(settings.quality), dpi: settings.dpi }, (done, total) => {
          queue.update(item.id, { progress: { value: done, max: total, label: `Page ${done} of ${total}` } })
        })
        const blob = compressedPdfBlob(output)
        queue.update(item.id, {
          status: 'done',
          progress: null,
          message: null,
          detail: `${formatBytes(item.size)} → ${formatBytes(blob.size)}. ${sizeChangeText(item.size, blob.size)}`,
          output: {
            blob,
            filename: replaceExtension(item.name, 'pdf').replace(/\.pdf$/i, '-compressed.pdf'),
            previewUrl: null,
          },
        })
      } catch (error) {
        queue.update(item.id, { status: 'error', progress: null, message: errorMessage(error, 'This PDF could not be compressed.') })
      }
    }
    setBusy(false)
  }

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      <p className="text-sm leading-6 text-base-content/75">
        Compress turns each page into a JPEG image and builds a new PDF. Text will not be selectable, and links or form fields are not kept.
      </p>
      <div className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-2'}`}>
        <Field id="compress-quality" label={`JPEG quality, ${Math.round(settings.quality * 100)}%`}>
          <input
            id="compress-quality"
            className="range range-primary"
            type="range"
            min={0.3}
            max={0.95}
            step={0.05}
            value={settings.quality}
            onChange={(event) => update({ quality: Number(event.target.value) })}
          />
        </Field>
        <Field id="compress-dpi" label="DPI" hint="Higher DPI keeps more detail and usually makes a larger file. 72 DPI is screen size.">
          <select
            id="compress-dpi"
            className={compact ? 'select select-sm w-full' : 'select w-full'}
            value={settings.dpi}
            onChange={(event) => update({ dpi: Number(event.target.value) })}
          >
            <option value={72}>72 DPI</option>
            <option value={120}>120 DPI</option>
            <option value={150}>150 DPI</option>
          </select>
        </Field>
      </div>
      <ResetDefaults onReset={reset} />
      {compact ? null : (
        <DropZone
          compact={compact}
          accept=".pdf,application/pdf"
          title="Drop PDFs to compress"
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
            'compressed-pdfs.zip',
          )
        }
        onClear={queue.clear}
      />
      <button type="button" className="btn btn-primary self-start" disabled={queue.items.length === 0 || busy} onClick={() => void compressAll()}>
        Compress PDF
      </button>
      {busy ? <CompressProgress items={queue.items} /> : null}
      {panelAdd ? (
        <PanelQueueDrop accept={panelAdd.accept} multiple={panelAdd.multiple} hint={panelAdd.hint} onFiles={panelAdd.onFiles}>
          <CompressFileList items={queue.items} />
        </PanelQueueDrop>
      ) : (
        <CompressFileList items={queue.items} emptyLabel={false} />
      )}
    </div>
  )
}

function CompressFileList({ items, emptyLabel = true }: { items: QueueItem[]; emptyLabel?: boolean }) {
  if (items.length === 0 && emptyLabel) {
    return (
      <p aria-live="polite" className="text-sm text-base-content/70">
        No files yet.
      </p>
    )
  }
  return (
      <ul className="flex flex-col gap-2" aria-label="Compressed files">
        {items.map((item) => (
          <li key={item.id} className="rounded-box border border-base-300 bg-base-100 p-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{item.name}</p>
              {item.status === 'working' ? <WorkingBadge /> : null}
            </div>
            <p className="text-base-content/70">{item.progress?.label ?? item.detail ?? formatBytes(item.size)}</p>
            {item.message ? <p>{item.message}</p> : null}
          </li>
        ))}
      </ul>
  )
}

function CompressProgress({ items }: { items: QueueItem[] }) {
  const active = items.find((item) => item.progress)
  if (active?.progress) {
    return <WorkProgress label={active.progress.label} value={active.progress.value} max={active.progress.max} />
  }
  if (items.length > 1) {
    const finished = items.filter((item) => item.status === 'done' || item.status === 'error').length
    return <WorkProgress label={`${finished} of ${items.length} files`} value={finished} max={items.length} />
  }
  return <WorkProgress label="Compressing" />
}
