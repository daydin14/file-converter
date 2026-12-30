import { useCallback, useEffect, useRef, useState } from 'react'
import { DropZone } from '../../components/DropZone'
import { Field } from '../../components/Field'
import { Notice } from '../../components/Notice'
import { ResetDefaults, ToolActions } from '../../components/ToolActions'
import { useFileQueue } from '../../hooks/useFileQueue'
import { usePasteFiles } from '../../hooks/usePasteFiles'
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
  usePasteFiles(addFiles)

  async function compressAll() {
    if (queue.items.length === 0) return
    setBusy(true)
    for (const item of queue.items) {
      queue.update(item.id, { status: 'working', message: null, output: null })
      try {
        const bytes = new Uint8Array(await item.file.arrayBuffer())
        const output = await compressPdf(bytes, { quality: clampQuality(settings.quality), dpi: settings.dpi })
        const blob = compressedPdfBlob(output)
        queue.update(item.id, {
          status: 'done',
          message: null,
          detail: `${formatBytes(item.size)} → ${formatBytes(blob.size)}. ${sizeChangeText(item.size, blob.size)}`,
          output: {
            blob,
            filename: replaceExtension(item.name, 'pdf').replace(/\.pdf$/i, '-compressed.pdf'),
            previewUrl: null,
          },
        })
      } catch (error) {
        queue.update(item.id, { status: 'error', message: errorMessage(error, 'This PDF could not be compressed.') })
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
      <DropZone
        compact={compact}
        accept=".pdf,application/pdf"
        title="Drop PDFs to compress"
        hint={`Up to ${LIMITS.pdf.maxFiles} files, ${formatBytes(LIMITS.pdf.maxFileBytes)} each.`}
        onFiles={addFiles}
      />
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
      <ul className="flex flex-col gap-2" aria-label="Compressed files">
        {queue.items.map((item) => (
          <li key={item.id} className="rounded-box border border-base-300 bg-base-100 p-3 text-sm">
            <p className="font-medium">{item.name}</p>
            <p className="text-base-content/70">{item.detail ?? formatBytes(item.size)}</p>
            {item.message ? <p>{item.message}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
