import { useCallback, useEffect, useRef, useState } from 'react'
import { DropZone } from '../../components/DropZone'
import { FileQueue } from '../../components/FileQueue'
import { Notice } from '../../components/Notice'
import { ToolActions } from '../../components/ToolActions'
import { useAutoConvert } from '../../hooks/useAutoConvert'
import { useFileQueue } from '../../hooks/useFileQueue'
import { usePasteFiles } from '../../hooks/usePasteFiles'
import { usePanelQueueAdd } from '../../extension/usePanelTool'
import { toBlob } from '../../lib/bytes'
import { shouldAutoDownload } from '../../lib/autoDownload'
import { downloadBlob } from '../../lib/download'
import { errorMessage } from '../../lib/errors'
import { formatBytes, LIMITS } from '../../lib/limits'
import { mergePdfs } from '../../lib/pdf/documents'
import { rejectPdf, usePdfDetails } from './usePdfDetails'

const noFiles: File[] = []

export function MergePdfPanel({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  const queue = useFileQueue('pdf')
  const runId = useRef(0)
  const loaded = useRef(false)
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null)
  const busy = queue.items.some((item) => item.status === 'working')
  usePdfDetails(queue.items, queue.update)

  useEffect(() => {
    if (loaded.current || initialFiles.length === 0) return
    loaded.current = true
    queue.addFiles(initialFiles, rejectPdf)
  }, [initialFiles, queue])

  const addFiles = useCallback((files: File[] | FileList) => queue.addFiles(files, rejectPdf), [queue])
  const panelAdd = usePanelQueueAdd(addFiles, 'pdf', 'merge', compact)
  usePasteFiles(addFiles, !panelAdd)

  const convert = useCallback(async () => {
    if (queue.items.length < 2) {
      setResult(null)
      return
    }
    const currentRun = ++runId.current
    setResult(null)
    const snapshot = queue.items.filter((item) => item.status !== 'error')
    try {
      for (const item of snapshot) queue.update(item.id, { status: 'working', message: null, progress: null })
      const buffers = await Promise.all(snapshot.map(async (item) => new Uint8Array(await item.file.arrayBuffer())))
      const bytes = await mergePdfs(buffers, (done, total) => {
        const label = `Page ${done} of ${total}`
        for (const item of snapshot) queue.update(item.id, { progress: { value: done, max: total, label } })
      })
      if (runId.current !== currentRun) return
      for (const item of snapshot) queue.update(item.id, { status: 'done', progress: null, message: 'Included in the merged PDF.' })
      const blob = toBlob(bytes, 'application/pdf')
      setResult({ blob, filename: 'merged.pdf' })
      if (shouldAutoDownload()) downloadBlob(blob, 'merged.pdf')
      queue.setNotice(null)
    } catch (error) {
      if (runId.current !== currentRun) return
      for (const item of snapshot) queue.update(item.id, { status: 'ready', progress: null, message: null })
      queue.setNotice(errorMessage(error, 'These PDFs could not be merged.'))
    }
  }, [queue])

  useAutoConvert(queue.items.map((item) => item.id).join(','), queue.items.length >= 2, convert)

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      {compact ? null : (
        <DropZone
          compact={compact}
          accept=".pdf,application/pdf"
          title="Drop PDFs to merge"
          hint={`Add at least two. Up to ${LIMITS.pdf.maxFiles} files, ${formatBytes(LIMITS.pdf.maxFileBytes)} each. Order is top to bottom.`}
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
        onClear={queue.clear}
      />
      {result ? <p className="text-sm text-success">Ready: {result.filename}</p> : null}
      <FileQueue compact={compact} panelAdd={panelAdd} items={queue.items} onRemove={queue.remove} onMove={queue.move} />
    </div>
  )
}
