import { useCallback, useRef, useState } from 'react'
import { WorkProgress } from '../../components/WorkProgress'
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
import { shouldAutoDownload } from '../../lib/autoDownload'
import { downloadBlob } from '../../lib/download'
import { errorMessage } from '../../lib/errors'
import { convertImageFile, imageAccept, isAcceptedImageName } from '../../lib/image/convert'
import { formatBytes, LIMITS } from '../../lib/limits'
import { imagesToPdf, type PdfPageSize } from '../../lib/pdf/documents'
import { imagesToPdfDefaults } from '../../lib/toolDefaults'

function rejectImage(file: File): string | null {
  return isAcceptedImageName(file.name, file.type) ? null : `${file.name || 'That file'} is not a supported image.`
}

export function ImagesToPdfPanel({ compact = false }: { compact?: boolean }) {
  const queue = useFileQueue('image')
  const runId = useRef(0)
  const { settings, update, reset } = usePersistedSettings('pdf-images', imagesToPdfDefaults)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)
  const [assembling, setAssembling] = useState(false)
  const busy = assembling || queue.items.some((item) => item.status === 'working')

  const addFiles = useCallback((files: File[] | FileList) => queue.addFiles(files, rejectImage), [queue])
  const panelAdd = usePanelQueueAdd(addFiles, 'pdf', 'images', compact)
  usePasteFiles(addFiles, !panelAdd)

  const convert = useCallback(async () => {
    if (queue.items.length === 0) return
    const currentRun = ++runId.current
    setResult(null)
    const prepared: { bytes: Uint8Array; kind: 'png' | 'jpg' }[] = []
    const total = queue.items.length
    for (const [index, item] of queue.items.entries()) {
      if (runId.current !== currentRun) return
      queue.update(item.id, {
        status: 'working',
        message: null,
        output: null,
        progress: total === 1 ? null : { value: index, max: total, label: `Image ${index + 1} of ${total}` },
      })
      try {
        const { blob } = await convertImageFile(item.file, {
          format: settings.encoding === 'jpg' ? 'jpeg' : 'png',
          quality: 0.85,
          maxWidth: null,
          maxHeight: null,
          allowUpscale: false,
        })
        prepared.push({ bytes: new Uint8Array(await blob.arrayBuffer()), kind: settings.encoding })
        queue.update(item.id, {
          status: 'done',
          progress: null,
          message: 'Added to the PDF.',
        })
      } catch (error) {
        queue.update(item.id, { status: 'error', progress: null, message: errorMessage(error, 'This image could not be added.') })
      }
    }
    if (runId.current !== currentRun) return
    if (prepared.length === 0) {
      queue.setNotice('None of the images could be added to a PDF.')
      return
    }
    setAssembling(true)
    try {
      const bytes = await imagesToPdf(prepared, settings.pageSize)
      if (runId.current !== currentRun) return
      const blob = toBlob(bytes, 'application/pdf')
      setResult({ blob, filename: 'images.pdf' })
      if (shouldAutoDownload()) downloadBlob(blob, 'images.pdf')
      queue.setNotice(prepared.length < queue.items.length ? 'Some images were skipped. The PDF contains the ones that could be read.' : null)
    } catch (error) {
      queue.setNotice(errorMessage(error, 'The PDF could not be created.'))
    } finally {
      if (runId.current === currentRun) setAssembling(false)
    }
  }, [queue, settings])

  useAutoConvert(
    JSON.stringify({ ids: queue.items.map((item) => item.id), settings }),
    queue.items.length > 0,
    convert,
  )

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="pdf-page-size" label="Page size">
          <select
            id="pdf-page-size"
            className={compact ? 'select select-sm w-full' : 'select w-full'}
            value={settings.pageSize}
            onChange={(event) => update({ pageSize: event.target.value as PdfPageSize })}
          >
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
            <option value="fit">Fit the image</option>
          </select>
        </Field>
        <Field id="pdf-encoding" label="Picture encoding" hint="JPG is smaller. PNG keeps sharp graphics and transparency.">
          <select
            id="pdf-encoding"
            className={compact ? 'select select-sm w-full' : 'select w-full'}
            value={settings.encoding}
            onChange={(event) => update({ encoding: event.target.value as 'png' | 'jpg' })}
          >
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
          </select>
        </Field>
        <ResetDefaults onReset={reset} />
      </div>
      {compact ? null : (
        <DropZone
          compact={compact}
          accept={imageAccept}
          title="Drop images to place on pages"
          hint={`Up to ${LIMITS.image.maxFiles} images, ${formatBytes(LIMITS.image.maxFileBytes)} each. Use the arrows to set page order.`}
          onFiles={addFiles}
        />
      )}
      <Notice message={queue.notice} />
      <ToolActions
        compact={compact}
        canDownload={Boolean(result)}
        finishedCount={result ? 1 : 0}
        canClear={queue.items.length > 0 && !busy}
        onDownload={() => result && downloadBlob(result.blob, result.filename)}
        onClear={() => {
          queue.clear()
          setResult(null)
        }}
      />
      {assembling ? <WorkProgress label="Building the PDF" /> : null}
      {result ? <p className="text-sm text-success">Ready: {result.filename}</p> : null}
      <FileQueue compact={compact} panelAdd={panelAdd} items={queue.items} onRemove={queue.remove} onMove={queue.move} />
    </div>
  )
}
