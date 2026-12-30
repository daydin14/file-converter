import { FiDownload } from 'react-icons/fi'

export function ToolActions({
  canDownload,
  finishedCount,
  canClear,
  compact = false,
  onDownload,
  onClear,
}: {
  canDownload: boolean
  finishedCount: number
  canClear: boolean
  compact?: boolean
  onDownload: () => void
  onClear: () => void
}) {
  const size = compact ? 'btn-sm' : ''
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={`btn btn-primary ${size}`} disabled={!canDownload} onClick={onDownload}>
        <FiDownload aria-hidden="true" />
        {finishedCount > 1 ? 'Download all (.zip)' : 'Download'}
      </button>
      <button type="button" className={`btn btn-ghost ${size}`} disabled={!canClear} onClick={onClear}>
        Clear
      </button>
    </div>
  )
}

export function ResetDefaults({ onReset }: { onReset: () => void }) {
  return (
    <button type="button" className="link link-hover text-sm text-base-content/70" onClick={onReset}>
      Reset to defaults
    </button>
  )
}
