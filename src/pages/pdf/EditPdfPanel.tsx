import { useCallback, useEffect, useRef, useState } from 'react'
import { WorkProgress, WorkingBadge } from '../../components/WorkProgress'
import { DropZone } from '../../components/DropZone'
import { Notice } from '../../components/Notice'
import { ToolActions } from '../../components/ToolActions'
import { useFileQueue } from '../../hooks/useFileQueue'
import { usePasteFiles } from '../../hooks/usePasteFiles'
import { usePanelQueueAdd } from '../../extension/usePanelTool'
import { PanelQueueDrop } from '../../components/PanelQueueDrop'
import { toBlob } from '../../lib/bytes'
import { errorMessage } from '../../lib/errors'
import { replaceExtension } from '../../lib/filenames'
import { formatBytes, LIMITS } from '../../lib/limits'
import { exportEditedPdf, getPdfPageCount, type PdfPageEdit } from '../../lib/pdf/documents'
import { renderPdfThumbnails } from '../../lib/pdf/renderPages'
import { saveOutputs } from '../../lib/saveOutputs'
import { sizeChangeText } from '../../lib/sizeChange'
import { rejectPdf } from './usePdfDetails'

interface PageCard extends PdfPageEdit {
  id: string
  previewUrl: string | null
}

const noFiles: File[] = []

export function EditPdfPanel({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  const queue = useFileQueue('pdf')
  const loaded = useRef(false)
  const [pages, setPages] = useState<PageCard[]>([])
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ value: number; max: number; label: string } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [result, setResult] = useState<string | null>(null)
  const source = queue.items[0]

  useEffect(() => {
    if (loaded.current || initialFiles.length === 0) return
    loaded.current = true
    queue.addFiles(initialFiles.slice(0, 1), rejectPdf)
  }, [initialFiles, queue])

  const addFiles = useCallback(
    (files: File[] | FileList) => {
      queue.clear()
      queue.addFiles([...files].slice(0, 1), rejectPdf)
    },
    [queue],
  )
  const panelAdd = usePanelQueueAdd(addFiles, 'pdf', 'edit', compact)
  usePasteFiles(addFiles, !panelAdd)

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []
    async function load() {
      if (!source) {
        setPages([])
        return
      }
      setBusy(true)
      setProgress(null)
      setMessage(null)
      try {
        const bytes = new Uint8Array(await source.file.arrayBuffer())
        const count = await getPdfPageCount(bytes)
        if (count > LIMITS.maxPdfPages) {
          throw new Error(`${source.name} has ${count} pages. Edit up to ${LIMITS.maxPdfPages} pages at a time.`)
        }
        const thumbs = await renderPdfThumbnails(bytes, count, (done, total) => {
          if (!cancelled) setProgress({ value: done, max: total, label: `Page ${done} of ${total}` })
        })
        if (cancelled) return
        setPages(
          thumbs.map((thumb) => {
            const previewUrl = URL.createObjectURL(thumb.blob)
            urls.push(previewUrl)
            return { id: `${source.id}-${thumb.pageNumber}`, pageNumber: thumb.pageNumber, rotation: 0, previewUrl }
          }),
        )
      } catch (error) {
        if (!cancelled) setMessage(errorMessage(error, 'This PDF could not be opened for editing.'))
      } finally {
        if (!cancelled) {
          setBusy(false)
          setProgress(null)
        }
      }
    }
    void load()
    return () => {
      cancelled = true
      for (const url of urls) URL.revokeObjectURL(url)
    }
  }, [source])

  function movePage(id: string, direction: -1 | 1) {
    setPages((current) => {
      const index = current.findIndex((page) => page.id === id)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current
      const next = [...current]
      const [page] = next.splice(index, 1)
      if (!page) return current
      next.splice(nextIndex, 0, page)
      return next
    })
  }

  async function exportPages() {
    if (!source || pages.length === 0) return
    setBusy(true)
    setProgress(null)
    setMessage(null)
    setResult(null)
    try {
      const bytes = new Uint8Array(await source.file.arrayBuffer())
      const output = await exportEditedPdf(
        bytes,
        pages.map((page) => ({ pageNumber: page.pageNumber, rotation: page.rotation })),
        (done, total) => setProgress({ value: done, max: total, label: `Page ${done} of ${total}` }),
      )
      const filename = replaceExtension(source.name, 'pdf').replace(/\.pdf$/i, '-edited.pdf')
      await saveOutputs([{ filename, blob: toBlob(output, 'application/pdf') }], filename)
      setResult(`Saved ${filename} with ${pages.length} ${pages.length === 1 ? 'page' : 'pages'} · ${sizeChangeText(source.size, output.length)}`)
    } catch (error) {
      setMessage(errorMessage(error, 'This PDF could not be exported.'))
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-4'}`}>
      <p className="text-sm leading-6 text-base-content/75">
        Reorder pages, rotate them in 90-degree steps, or delete a page. Export copies the kept pages into a new PDF.
      </p>
      {compact ? null : (
        <DropZone
          compact={compact}
          accept=".pdf,application/pdf"
          title="Drop one PDF to edit pages"
          hint={`One file, up to ${formatBytes(LIMITS.pdf.maxFileBytes)}.`}
          onFiles={addFiles}
        />
      )}
      <Notice message={message ?? queue.notice} />
      {result ? (
        <p className="text-sm text-base-content/80" aria-live="polite">
          {result}
        </p>
      ) : null}
      {panelAdd ? (
        <PanelQueueDrop accept={panelAdd.accept} multiple={panelAdd.multiple} hint={panelAdd.hint} onFiles={panelAdd.onFiles}>
          <p className="text-sm text-base-content/70">{source ? source.name : 'No PDF yet.'}</p>
        </PanelQueueDrop>
      ) : null}
      {busy ? (
        <div className="flex flex-col gap-2" aria-live="polite">
          <WorkingBadge />
          <WorkProgress label={progress?.label ?? 'Working'} value={progress?.value} max={progress?.max} />
        </div>
      ) : null}
      {pages.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="PDF pages">
          {pages.map((page, index) => (
            <li
              key={page.id}
              draggable
              onDragStart={(event) => event.dataTransfer.setData('text/plain', page.id)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault()
                const fromId = event.dataTransfer.getData('text/plain')
                setPages((current) => {
                  const from = current.findIndex((item) => item.id === fromId)
                  const to = current.findIndex((item) => item.id === page.id)
                  if (from < 0 || to < 0 || from === to) return current
                  const next = [...current]
                  const [moved] = next.splice(from, 1)
                  if (!moved) return current
                  next.splice(to, 0, moved)
                  return next
                })
              }}
              className="rounded-box border border-base-300 bg-base-100 p-3"
            >
              {page.previewUrl ? (
                <img
                  src={page.previewUrl}
                  alt={`Page ${page.pageNumber}`}
                  className="mx-auto max-h-40 w-auto rounded-box border border-base-300"
                  style={{ transform: `rotate(${page.rotation}deg)` }}
                />
              ) : null}
              <p className="mt-2 text-sm font-medium">
                Page {page.pageNumber}
                {page.rotation ? ` · ${page.rotation}°` : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => movePage(page.id, -1)} disabled={index === 0}>
                  Move left
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => movePage(page.id, 1)}
                  disabled={index === pages.length - 1}
                >
                  Move right
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    setPages((current) =>
                      current.map((item) =>
                        item.id === page.id
                          ? { ...item, rotation: ((item.rotation + 90) % 360) as PageCard['rotation'] }
                          : item,
                      ),
                    )
                  }
                >
                  Rotate
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm text-error"
                  onClick={() => setPages((current) => current.filter((item) => item.id !== page.id))}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <ToolActions
        compact={compact}
        canDownload={pages.length > 0 && !busy}
        finishedCount={pages.length > 0 ? 1 : 0}
        canClear={queue.items.length > 0 && !busy}
        onDownload={() => void exportPages()}
        onClear={() => {
          queue.clear()
          setPages([])
          setResult(null)
        }}
      />
    </div>
  )
}
