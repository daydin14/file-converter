export interface ProgressState {
  value: number
  max: number
  label: string
}

export function WorkProgress({
  label,
  value,
  max,
}: {
  label: string
  value?: number
  max?: number
}) {
  const determinate = typeof value === 'number' && typeof max === 'number' && max > 0
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="text-sm text-base-content/70">{label}</p>
      <progress
        className="progress progress-primary w-full"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={determinate ? max : undefined}
        aria-valuenow={determinate ? value : undefined}
        max={determinate ? max : undefined}
        value={determinate ? value : undefined}
      />
    </div>
  )
}

export function WorkingBadge() {
  return (
    <span className="badge badge-info gap-1">
      <span className="loading loading-spinner loading-xs" aria-hidden="true" />
      Working
    </span>
  )
}
