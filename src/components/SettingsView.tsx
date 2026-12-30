import { useMemo, useState } from 'react'
import { useAppearance } from '../hooks/useAppearance'
import { contrastRatio, meetsWcagAa, normalizeHex } from '../lib/theme/contrast'
import { presetById, systemThemeId, themeColorKeys, themePresets, type ThemeColorKey, type ThemeColors } from '../lib/theme/presets'
import { exportTheme, parseImportedTheme, type CustomTheme } from '../lib/theme/themeStore'
import { downloadBlob } from '../lib/download'

const colorLabels: Record<ThemeColorKey, string> = {
  base100: 'Background',
  base200: 'Surface',
  baseContent: 'Text',
  primary: 'Primary',
  primaryContent: 'Primary text',
  secondary: 'Secondary',
  accent: 'Accent',
  success: 'Success',
  warning: 'Warning',
  error: 'Error',
}

const toolSettingPrefix = 'file-converter-settings:'

export function SettingsView({ compact = false }: { compact?: boolean }) {
  const appearance = useAppearance()
  const [draft, setDraft] = useState<CustomTheme | null>(null)
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  const previewColors = draft?.colors ?? presetById('light')!.colors

  function startFrom(themeId: string) {
    const custom = appearance.settings.customThemes.find((theme) => theme.id === themeId)
    const colors = custom?.colors ?? presetById(themeId)?.colors ?? presetById('light')!.colors
    setDraft({
      id: custom?.id ?? `custom-${crypto.randomUUID()}`,
      name: custom?.name ?? 'My theme',
      colors: { ...colors },
    })
    setMessage(null)
  }

  function updateColor(key: ThemeColorKey, value: string) {
    if (!draft) return
    const hex = normalizeHex(value)
    setDraft({ ...draft, colors: { ...draft.colors, [key]: hex ?? value } })
  }

  function saveDraft() {
    if (!draft) return
    const colors = {} as ThemeColors
    for (const key of themeColorKeys) {
      const hex = normalizeHex(draft.colors[key])
      if (!hex) {
        setMessage(`${colorLabels[key]} needs a hex color such as #2f5f86.`)
        return
      }
      colors[key] = hex
    }
    const name = draft.name.trim()
    if (!name) {
      setMessage('Give the theme a name before saving.')
      return
    }
    const saved = { ...draft, name, colors }
    appearance.saveCustomTheme(saved)
    setDraft(saved)
    setMessage('Theme saved.')
  }

  async function exportDraft() {
    if (!draft) return
    const text = exportTheme(draft)
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Theme JSON copied.')
    } catch {
      setMessage('Copy failed. Download the JSON file instead.')
    }
    downloadBlob(new Blob([text], { type: 'application/json' }), `${draft.name.trim() || 'theme'}.json`)
  }

  function importTheme(text: string) {
    try {
      const theme = parseImportedTheme(text)
      appearance.saveCustomTheme(theme)
      setDraft(theme)
      setImportText('')
      setMessage(`Imported ${theme.name}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That theme could not be imported.')
    }
  }

  const warnings = useMemo(() => {
    if (!draft) return []
    const notes: string[] = []
    if (!meetsWcagAa(draft.colors.baseContent, draft.colors.base100)) {
      notes.push(`Text on the background is ${contrastRatio(draft.colors.baseContent, draft.colors.base100).toFixed(1)}:1, below 4.5:1.`)
    }
    if (!meetsWcagAa(draft.colors.primaryContent, draft.colors.primary)) {
      notes.push(`Primary text on primary is ${contrastRatio(draft.colors.primaryContent, draft.colors.primary).toFixed(1)}:1, below 4.5:1.`)
    }
    return notes
  }, [draft])

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-6'}`}>
      <div>
        <h1 className={`font-display ${compact ? 'text-2xl' : 'text-4xl'}`}>Settings</h1>
        <p className="mt-1 text-sm text-base-content/75">Themes and a few converter preferences stay on this device.</p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Theme</h2>
        <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
          <ThemeSwatch
            name="System"
            selected={appearance.settings.themeId === systemThemeId}
            colors={presetById('light')!.colors}
            onSelect={() => appearance.setThemeId(systemThemeId)}
          />
          {themePresets.map((preset) => (
            <ThemeSwatch
              key={preset.id}
              name={preset.name}
              selected={appearance.settings.themeId === preset.id}
              colors={preset.colors}
              onSelect={() => appearance.setThemeId(preset.id)}
            />
          ))}
          {appearance.settings.customThemes.map((theme) => (
            <ThemeSwatch
              key={theme.id}
              name={theme.name}
              selected={appearance.settings.themeId === theme.id}
              colors={theme.colors}
              onSelect={() => appearance.setThemeId(theme.id)}
            />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl">Custom theme</h2>
          <button type="button" className="btn btn-sm" onClick={() => startFrom(appearance.settings.themeId === systemThemeId ? 'light' : appearance.settings.themeId)}>
            {draft ? 'Start again' : 'Create theme'}
          </button>
        </div>
        {appearance.settings.customThemes.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {appearance.settings.customThemes.map((theme) => (
              <li key={theme.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{theme.name}</span>
                <button type="button" className="btn btn-ghost btn-xs" onClick={() => setDraft({ ...theme, colors: { ...theme.colors } })}>
                  Edit
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => {
                    const copy = { ...theme, id: `custom-${crypto.randomUUID()}`, name: `${theme.name} copy`, colors: { ...theme.colors } }
                    appearance.saveCustomTheme(copy)
                    setDraft(copy)
                  }}
                >
                  Duplicate
                </button>
                <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => appearance.deleteCustomTheme(theme.id)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {draft ? (
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Theme name
              <input className="input input-sm w-full" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <div className={`grid gap-2 ${compact ? '' : 'sm:grid-cols-2'}`}>
              {themeColorKeys.map((key) => (
                <label key={key} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0">{colorLabels[key]}</span>
                  <input
                    aria-label={`${colorLabels[key]} color`}
                    type="color"
                    className="h-8 w-10 cursor-pointer rounded border border-base-300 bg-base-100"
                    value={normalizeHex(draft.colors[key]) ?? '#000000'}
                    onChange={(event) => updateColor(key, event.target.value)}
                  />
                  <input
                    aria-label={`${colorLabels[key]} hex`}
                    className="input input-sm min-w-0 flex-1"
                    value={draft.colors[key]}
                    onChange={(event) => updateColor(key, event.target.value)}
                  />
                </label>
              ))}
            </div>
            {warnings.map((warning) => (
              <p key={warning} role="status" className="text-sm text-warning">
                {warning}
              </p>
            ))}
            <ThemePreview colors={previewColors} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary btn-sm" onClick={saveDraft}>
                Save theme
              </button>
              <button type="button" className="btn btn-sm" onClick={() => void exportDraft()}>
                Export
              </button>
            </div>
          </div>
        ) : null}

        <label className="flex flex-col gap-1 text-sm">
          Import theme JSON
          <textarea
            className="textarea textarea-sm w-full"
            rows={compact ? 3 : 4}
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm" disabled={!importText.trim()} onClick={() => importTheme(importText)}>
            Import pasted theme
          </button>
          <label className="btn btn-sm">
            Upload theme
            <input
              className="sr-only"
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                void file.text().then(importTheme)
                event.target.value = ''
              }}
            />
          </label>
        </div>
      </section>

      <label className="flex items-center gap-3 text-sm">
        <input
          className="toggle toggle-primary"
          type="checkbox"
          checked={appearance.settings.autoDownload}
          onChange={(event) => appearance.setAutoDownload(event.target.checked)}
        />
        Download files automatically after conversion
      </label>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => appearance.resetAppearance()}>
          Reset all settings
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            const keys = Object.keys(localStorage).filter((key) => key.startsWith(toolSettingPrefix))
            for (const key of keys) localStorage.removeItem(key)
            setMessage('Saved tool settings cleared.')
          }}
        >
          Clear saved tool settings
        </button>
      </div>
      {message ? (
        <p role="status" className="text-sm text-base-content/80">
          {message}
        </p>
      ) : null}
    </div>
  )
}

function ThemeSwatch({
  name,
  selected,
  colors,
  onSelect,
}: {
  name: string
  selected: boolean
  colors: ThemeColors
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      className={`rounded-box border p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        selected ? 'border-primary' : 'border-base-300'
      }`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="mb-2 flex h-10 overflow-hidden rounded-box border border-base-300" aria-hidden="true">
        <span className="flex-1" style={{ background: colors.base200 }} />
        <span className="flex-1" style={{ background: colors.base100 }} />
        <span className="w-6" style={{ background: colors.primary }} />
        <span className="w-6" style={{ background: colors.baseContent }} />
      </span>
      <span className="text-sm font-medium">{name}</span>
    </button>
  )
}

function ThemePreview({ colors }: { colors: ThemeColors }) {
  return (
    <div
      className="flex flex-col gap-2 rounded-box border p-3"
      style={{ background: colors.base200, color: colors.baseContent, borderColor: colors.baseContent }}
    >
      <p className="text-sm font-medium">Preview</p>
      <button type="button" className="btn btn-sm w-fit" style={{ background: colors.primary, color: colors.primaryContent, borderColor: colors.primary }}>
        Button
      </button>
      <div className="rounded-box border border-dashed p-3 text-center text-sm" style={{ background: colors.base100, borderColor: colors.primary }}>
        Drop files here
      </div>
      <div className="flex items-center justify-between rounded-box p-2 text-sm" style={{ background: colors.base100 }}>
        <span>photo.png</span>
        <span className="badge" style={{ background: colors.success, color: '#ffffff' }}>
          Done
        </span>
      </div>
      <select className="select select-sm" defaultValue="webp" aria-label="Preview format" style={{ background: colors.base100, color: colors.baseContent }}>
        <option value="webp">WebP</option>
      </select>
    </div>
  )
}
