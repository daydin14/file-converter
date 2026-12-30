import { FiArrowDown, FiArrowUp, FiTrash2 } from 'react-icons/fi'
import { PanelQueueDrop } from './PanelQueueDrop'
import { formatBytes } from '../lib/limits'
import { queueStatusText } from '../lib/statusText'
import type { QueueItem } from '../hooks/useFileQueue'
import { WorkProgress, WorkingBadge } from './WorkProgress'

const statusLabel = {
  ready: 'Ready',
  working: 'Working',
  done: 'Done',
  error: 'Needs a look',
} as const

const statusClass = {
  ready: 'badge-ghost',
  working: 'badge-info',
  done: 'badge-success',
  error: 'badge-warning',
} as const

function Preview({ item }: { item: QueueItem }) {
  const url = item.output?.previewUrl ?? item.sourceUrl
  if (!url) return null
  return <img src={url} alt="" className="size-14 rounded-box border border-base-300 object-cover" />
}

export function FileQueue({
  items,
  onRemove,
  onMove,
  onSelect,
  onCompare,
  selectedId,
  compact = false,
  panelAdd,
}: {
  items: QueueItem[]
  onRemove: (id: string) => void
  onMove?: (id: string, direction: -1 | 1) => void
  onSelect?: (id: string) => void
  onCompare?: (id: string) => void
  selectedId?: string | null
  compact?: boolean
  panelAdd?: {
    accept: string
    multiple: boolean
    hint: string
    onFiles: (files: File[]) => void
  }
}) {
  if (items.length === 0) {
    const empty = (
      <p aria-live="polite" className="text-sm text-base-content/70">
        No files yet.
      </p>
    )
    if (!panelAdd) return empty
    return (
      <PanelQueueDrop accept={panelAdd.accept} multiple={panelAdd.multiple} hint={panelAdd.hint} onFiles={panelAdd.onFiles}>
        {empty}
      </PanelQueueDrop>
    )
  }

  const list = (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <p aria-live="polite" className="text-sm text-base-content/70">
          {queueStatusText(items)}
        </p>
        <QueueProgress items={items} />
      </div>
      <ul className="flex flex-col gap-2" aria-label="Files">
        {items.map((item, index) => {
          const selected = selectedId === item.id
          return (
            <li
              key={item.id}
              className={`flex gap-3 rounded-box border bg-base-100 p-3 ${
                compact ? 'flex-row items-center' : 'flex-col sm:flex-row sm:items-center'
              } ${selected ? 'border-primary' : 'border-base-300'}`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <Preview item={item} />
                <div className="min-w-0">
                  {onSelect ? (
                    <button
                      type="button"
                      className="link link-hover block max-w-full truncate text-left font-medium"
                      onClick={() => onSelect(item.id)}
                      aria-pressed={selected}
                    >
                      {item.name}
                    </button>
                  ) : (
                    <p className="truncate font-medium">{item.name}</p>
                  )}
                  <p className="text-xs text-base-content/70">
                    {item.progress?.label ?? item.detail ?? formatBytes(item.size)}
                    {item.output ? ` · ${item.output.filename}` : ''}
                  </p>
                  {item.message ? <p className="mt-1 text-sm text-base-content/80">{item.message}</p> : null}
                </div>
              </div>
              <div className={`flex flex-wrap items-center gap-2 ${compact ? 'justify-end' : 'sm:justify-end'}`}>
                {item.status === 'working' ? (
                  <WorkingBadge />
                ) : (
                  <span className={`badge ${statusClass[item.status]}`}>{statusLabel[item.status]}</span>
                )}
                {onCompare && item.output?.previewUrl ? (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCompare(item.id)}>
                    Compare
                  </button>
                ) : null}
                {onMove ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-square"
                      aria-label={`Move ${item.name} up`}
                      onClick={() => onMove(item.id, -1)}
                      disabled={index === 0}
                    >
                      <FiArrowUp aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-square"
                      aria-label={`Move ${item.name} down`}
                      onClick={() => onMove(item.id, 1)}
                      disabled={index === items.length - 1}
                    >
                      <FiArrowDown aria-hidden="true" />
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-square text-error"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => onRemove(item.id)}
                >
                  <FiTrash2 aria-hidden="true" />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )

  if (!panelAdd) return list
  return (
    <PanelQueueDrop accept={panelAdd.accept} multiple={panelAdd.multiple} hint={panelAdd.hint} onFiles={panelAdd.onFiles}>
      {list}
    </PanelQueueDrop>
  )
}

function QueueProgress({ items }: { items: QueueItem[] }) {
  const working = items.some((item) => item.status === 'working')
  if (!working) return null
  const active = items.find((item) => item.status === 'working' && item.progress)
  if (active?.progress) {
    return <WorkProgress label={active.progress.label} value={active.progress.value} max={active.progress.max} />
  }
  if (items.length > 1) {
    const finished = items.filter((item) => item.status === 'done' || item.status === 'error').length
    return <WorkProgress label={`${finished} of ${items.length} files`} value={finished} max={items.length} />
  }
  return <WorkProgress label="Working" />
}
