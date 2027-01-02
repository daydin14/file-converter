import { useId, useState, type FormEvent } from 'react'
import { FiBookmark, FiTrash2 } from 'react-icons/fi'
import { useSavedPresets } from '../hooks/useSavedPresets'
import { maxPresetNameLength, type SavedPreset } from '../lib/savedPresets'

export function SavedPresets<T extends object>({
  tool,
  defaults,
  fields,
  settings,
  onApply,
  describe,
  compact = false,
}: {
  tool: string
  defaults: T
  fields: readonly (keyof T)[]
  settings: T
  onApply: (settings: Partial<T>) => void
  describe?: (settings: Partial<T>) => string
  compact?: boolean
}) {
  const { presets, save, remove } = useSavedPresets(tool, defaults, fields)
  const [name, setName] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const id = useId()
  const inputId = `${id}-name`
  const size = compact ? 'btn-sm' : ''

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    const result = await save(name, settings)
    setStatus(result.message)
    if (result.ok) setName('')
  }

  function apply(preset: SavedPreset<T>) {
    onApply(preset.settings)
    setStatus(`Applied “${preset.name}”.`)
  }

  return (
    <details className="group rounded-box border border-base-300 bg-base-100/80" open={presets.length > 0 ? true : undefined}>
      <summary className={`flex cursor-pointer items-center gap-2 text-sm font-semibold ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
        <FiBookmark aria-hidden="true" className="size-4" />
        Saved presets{presets.length > 0 ? ` (${presets.length})` : ''}
      </summary>
      <div className={`flex flex-col gap-3 ${compact ? 'px-3 pb-3' : 'px-4 pb-4'}`}>
        {presets.length === 0 ? (
          <p className="text-sm text-base-content/70">Save the current settings under a name to reuse them in one click.</p>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Saved presets">
            {presets.map((preset) => (
              <li key={preset.name} className="flex items-center gap-2">
                <button
                  type="button"
                  className={`btn btn-outline ${size} min-w-0 flex-1 justify-start`}
                  onClick={() => apply(preset)}
                  aria-label={`Apply preset ${preset.name}`}
                >
                  <span className="truncate font-medium">{preset.name}</span>
                  {describe ? (
                    <span className="truncate text-xs font-normal text-base-content/70">{describe(preset.settings)}</span>
                  ) : null}
                </button>
                <button
                  type="button"
                  className={`btn btn-ghost btn-square ${size}`}
                  aria-label={`Delete preset ${preset.name}`}
                  onClick={() => {
                    void remove(preset.name)
                    setStatus(`Deleted “${preset.name}”.`)
                  }}
                >
                  <FiTrash2 aria-hidden="true" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => void onSubmit(event)}>
          <div className="flex min-w-40 flex-1 flex-col gap-1">
            <label htmlFor={inputId} className="text-xs font-semibold">
              Preset name
            </label>
            <input
              id={inputId}
              className={compact ? 'input input-sm w-full' : 'input w-full'}
              value={name}
              maxLength={maxPresetNameLength}
              placeholder="For example, Job portal photo"
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <button type="submit" className={`btn btn-secondary ${size}`} disabled={!name.trim()}>
            Save current settings
          </button>
        </form>
        <p className="text-xs text-base-content/70" aria-live="polite">
          {status ?? ''}
        </p>
      </div>
    </details>
  )
}
