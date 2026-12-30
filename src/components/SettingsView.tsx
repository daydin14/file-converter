import { useMemo, useRef, useState } from 'react'
import { ThemePickCard } from './ThemePalette'
import { useAppearance } from '../hooks/useAppearance'
import { contrastRatio, meetsWcagAa, normalizeHex } from '../lib/theme/contrast'
import { resolveTheme } from '../lib/theme/applyTheme'
import { deriveThemeColors } from '../lib/theme/derive'
import {
  keyThemeColorKeys,
  presetById,
  presetsFor,
  themeColorKeys,
  type KeyThemeColor,
  type ThemeColorKey,
  type ThemeColors,
} from '../lib/theme/presets'
import {
  activeThemeId,
  exportTheme,
  parseImportedTheme,
  showingScheme,
  themeSchemeOf,
  type CustomTheme,
  type ThemeMode,
} from '../lib/theme/themeStore'
import { downloadBlob } from '../lib/download'
import { appShortcuts, isMacPlatform, shortcutKeys } from '../lib/shortcuts'
import { ToolbarIconSetting } from '../extension/ToolbarIconSetting'
import { saveToolbarIcon } from '../extension/toolbarIconApi'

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
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<CustomTheme | null>(null)
  const [scheme, setScheme] = useState<'light' | 'dark'>('light')
  const [advanced, setAdvanced] = useState(false)
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [toolbarReset, setToolbarReset] = useState(0)
  const extensionPanel = compact && import.meta.env.VITE_EXTENSION === 'true'
  const prefersDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  const currentSide = showingScheme(appearance.settings, prefersDark)
  const [themeTab, setThemeTab] = useState<'light' | 'dark'>(currentSide)

  function openBuilder(theme: CustomTheme, nextScheme: 'light' | 'dark') {
    setDraft(theme)
    setScheme(nextScheme)
    setAdvanced(false)
    setMessage(null)
    dialogRef.current?.showModal()
  }

  function startFrom(themeId: string) {
    const custom = appearance.settings.customThemes.find((theme) => theme.id === themeId)
    const preset = presetById(themeId) ?? presetById('light')!
    openBuilder(
      {
        id: custom?.id ?? `custom-${crypto.randomUUID()}`,
        name: custom?.name ?? 'My theme',
        colors: { ...(custom?.colors ?? preset.colors) },
      },
      custom ? (custom.colors.base100 && presetById('dark') && relativeDark(custom.colors.base100) ? 'dark' : 'light') : preset.colorScheme,
    )
  }

  function updateKeyColor(key: KeyThemeColor, value: string) {
    if (!draft) return
    const hex = normalizeHex(value) ?? value
    const nextKeys = {
      base100: key === 'base100' ? hex : draft.colors.base100,
      baseContent: key === 'baseContent' ? hex : draft.colors.baseContent,
      primary: key === 'primary' ? hex : draft.colors.primary,
      accent: key === 'accent' ? hex : draft.colors.accent,
    }
    const derived = deriveThemeColors(scheme, nextKeys, advanced ? draft.colors : {})
    setDraft({ ...draft, colors: advanced ? { ...derived, ...draft.colors, [key]: hex } : derived })
  }

  function updateAdvancedColor(key: ThemeColorKey, value: string) {
    if (!draft) return
    setDraft({ ...draft, colors: { ...draft.colors, [key]: normalizeHex(value) ?? value } })
  }

  function changeScheme(next: 'light' | 'dark') {
    if (!draft) return
    setScheme(next)
    const base = presetById(next === 'dark' ? 'dark' : 'light')!
    setDraft({
      ...draft,
      colors: deriveThemeColors(next, {
        base100: base.colors.base100,
        baseContent: base.colors.baseContent,
        primary: draft.colors.primary,
        accent: draft.colors.accent,
      }),
    })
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
    dialogRef.current?.close()
  }

  async function exportThemeFile(theme: CustomTheme) {
    const text = exportTheme(theme)
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Theme JSON copied.')
    } catch {
      setMessage('Copy failed. Download the JSON file instead.')
    }
    downloadBlob(new Blob([text], { type: 'application/json' }), `${theme.name.trim() || 'theme'}.json`)
  }

  function importTheme(text: string) {
    try {
      const theme = parseImportedTheme(text)
      appearance.saveCustomTheme(theme)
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
      notes.push(`Text contrast is ${contrastRatio(draft.colors.baseContent, draft.colors.base100).toFixed(1)}:1.`)
    }
    if (!meetsWcagAa(draft.colors.primaryContent, draft.colors.primary)) {
      notes.push(`Primary contrast is ${contrastRatio(draft.colors.primaryContent, draft.colors.primary).toFixed(1)}:1.`)
    }
    return notes
  }, [draft])

  return (
    <div className={`flex min-w-0 flex-col ${compact ? 'gap-3' : 'gap-5'}`}>
      <div>
        <div className="breadcrumbs text-sm">
          <ul>
            <li>Settings</li>
            <li>Themes</li>
            {draft ? <li>Custom</li> : null}
          </ul>
        </div>
        <h1 className={`font-display ${compact ? 'text-2xl' : 'text-4xl'}`}>Settings</h1>
        <p className="mt-1 text-sm text-base-content/75">Themes and converter preferences stay on this device.</p>
      </div>

      <section className="card min-w-0 border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body min-w-0 gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="card-title font-display text-xl">Theme</h2>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => startFrom(activeThemeId(appearance.settings, prefersDark))}
            >
              New theme
            </button>
          </div>

          <div className="join w-full" role="group" aria-label="Theme mode">
            {(['system', 'light', 'dark'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`btn btn-sm join-item flex-1 ${appearance.settings.themeId === mode ? 'btn-active' : ''}`}
                aria-pressed={appearance.settings.themeId === mode}
                onClick={() => {
                  appearance.setMode(mode)
                  if (mode !== 'system') setThemeTab(mode)
                }}
              >
                {mode === 'system' ? 'System' : mode === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>

          <div role="tablist" aria-label="Theme lists" className="tabs tabs-box w-full">
            {(['light', 'dark'] as const).map((side) => (
              <button
                key={side}
                type="button"
                role="tab"
                id={`theme-tab-${side}`}
                className={`tab flex-1 gap-1 ${themeTab === side ? 'tab-active' : ''}`}
                aria-selected={themeTab === side}
                aria-controls={`theme-panel-${side}`}
                onClick={() => setThemeTab(side)}
              >
                {side === 'light' ? 'Light' : 'Dark'}
                {currentSide === side ? <span className="badge badge-primary badge-xs">Active</span> : null}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`theme-panel-${themeTab}`} aria-labelledby={`theme-tab-${themeTab}`} className="flex flex-col gap-2">
            {themeTab !== currentSide ? (
              <p className="text-xs text-base-content/70">Used when {themeTab === 'dark' ? 'Dark' : 'Light'} mode is on.</p>
            ) : null}
            <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'}`}>
              {themeChoices(themeTab, appearance.settings.customThemes).map((theme) => {
                const selectedId = themeTab === 'light' ? appearance.settings.lightThemeId : appearance.settings.darkThemeId
                const custom = appearance.settings.customThemes.find((item) => item.id === theme.id)
                return (
                  <ThemePickCard
                    key={theme.id}
                    name={theme.name}
                    selected={selectedId === theme.id}
                    selectedLabel={themeTab === 'light' ? 'Your light theme' : 'Your dark theme'}
                    custom={Boolean(custom)}
                    colors={theme.colors}
                    onSelect={() => appearance.setPreferredTheme(themeTab, theme.id)}
                    onCustomize={custom ? undefined : () => startFrom(theme.id)}
                    menu={
                      custom ? (
                        <div className="dropdown dropdown-end">
                          <button type="button" tabIndex={0} className="btn btn-ghost btn-xs" aria-label={`${theme.name} theme menu`}>
                            Menu
                          </button>
                          <ul tabIndex={0} className="menu dropdown-content z-20 w-40 rounded-box border border-base-300 bg-base-100 p-1 shadow">
                            <li>
                              <button type="button" onClick={() => startFrom(theme.id)}>
                                Edit
                              </button>
                            </li>
                            <li>
                              <button
                                type="button"
                                onClick={() => {
                                  appearance.saveCustomTheme({
                                    ...custom,
                                    id: `custom-${crypto.randomUUID()}`,
                                    name: `${custom.name} copy`,
                                    colors: { ...custom.colors },
                                  })
                                }}
                              >
                                Duplicate
                              </button>
                            </li>
                            <li>
                              <button type="button" onClick={() => void exportThemeFile(custom)}>
                                Export
                              </button>
                            </li>
                            <li>
                              <button type="button" className="text-error" onClick={() => appearance.deleteCustomTheme(custom.id)}>
                                Delete
                              </button>
                            </li>
                          </ul>
                        </div>
                      ) : null
                    }
                  />
                )
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="card min-w-0 border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body min-w-0 gap-3 p-4">
          <h2 className="card-title font-display text-xl">Keyboard shortcuts</h2>
          <ul className="flex flex-col gap-3">
            {appShortcuts.map((shortcut) => {
              const mac = isMacPlatform(navigator.platform)
              const extensionBuild = import.meta.env.VITE_EXTENSION === 'true'
              return (
                <li key={shortcut.id} className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div>
                    <p className="text-sm">{shortcut.action}</p>
                    {shortcut.extensionOnly && !extensionBuild ? (
                      <p className="text-xs text-base-content/70">Extension only</p>
                    ) : null}
                    {shortcut.note ? <p className="break-words text-xs text-base-content/70">{shortcut.note}</p> : null}
                  </div>
                  <span className="flex flex-wrap items-center gap-1">
                    {shortcutKeys(shortcut, mac).map((key, index) => (
                      <span key={`${shortcut.id}-${key}`} className="flex items-center gap-1">
                        {index > 0 && shortcut.id !== 'compare-images' ? <span aria-hidden="true">+</span> : null}
                        <kbd className="kbd kbd-sm">{key}</kbd>
                      </span>
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <section className="card min-w-0 border border-base-300 bg-base-100 shadow-sm">
        <div className="card-body min-w-0 gap-3 p-4">
          <h2 className="card-title font-display text-xl">Preferences</h2>
          <label className="label cursor-pointer items-start justify-start gap-3 whitespace-normal">
            <input
              className="toggle toggle-primary mt-0.5 shrink-0"
              type="checkbox"
              checked={appearance.settings.autoDownload}
              onChange={(event) => appearance.setAutoDownload(event.target.checked)}
            />
            <span className="label-text min-w-0 whitespace-normal break-words">Download files automatically after conversion</span>
          </label>
          <div className="card-actions flex-wrap">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                appearance.resetAppearance()
                if (extensionPanel) {
                  void saveToolbarIcon('default').then(() => setToolbarReset((value) => value + 1))
                }
              }}
            >
              Reset all settings
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm whitespace-normal"
              onClick={() => {
                const keys = Object.keys(localStorage).filter((key) => key.startsWith(toolSettingPrefix))
                for (const key of keys) localStorage.removeItem(key)
                setMessage('Saved tool settings cleared.')
              }}
            >
              Clear saved tool settings
            </button>
          </div>
        </div>
      </section>

      {extensionPanel ? <ToolbarIconSetting resetKey={toolbarReset} /> : null}

      {message ? (
        <div role="status" className="alert alert-info py-2 text-sm">
          <span>{message}</span>
        </div>
      ) : null}

      <dialog ref={dialogRef} className="modal">
        <div className="modal-box max-w-lg">
          <h2 className="font-display text-2xl">Custom theme</h2>
          {draft ? (
            <div className="mt-3 flex flex-col gap-3">
              <ul className="steps steps-horizontal w-full text-xs">
                <li className={`step ${draft.name.trim() ? 'step-primary' : ''}`}>Name</li>
                <li className="step step-primary">Colors</li>
                <li className="step">Save</li>
              </ul>
              <label className="form-control w-full">
                <span className="label-text mb-1 text-sm">Name</span>
                <input
                  className="input input-sm w-full"
                  value={draft.name}
                  onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                />
              </label>
              <div className="join" role="group" aria-label="Theme base">
                <button type="button" className={`btn btn-sm join-item ${scheme === 'light' ? 'btn-active' : ''}`} onClick={() => changeScheme('light')}>
                  Light base
                </button>
                <button type="button" className={`btn btn-sm join-item ${scheme === 'dark' ? 'btn-active' : ''}`} onClick={() => changeScheme('dark')}>
                  Dark base
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {keyThemeColorKeys.map((key) => (
                  <ColorField key={key} label={colorLabels[key]} value={draft.colors[key]} onChange={(value) => updateKeyColor(key, value)} />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <ThemePreview
                  label="Current"
                  colors={resolveTheme(appearance.settings, window.matchMedia('(prefers-color-scheme: dark)').matches).colors}
                />
                <ThemePreview label="Edited" colors={draft.colors} />
              </div>
              {warnings.length > 0 ? (
                <div role="status" className="alert alert-warning py-2 text-xs">
                  <span>{warnings.join(' ')} Aim for 4.5:1.</span>
                </div>
              ) : null}
              <div className={`collapse collapse-arrow border border-base-300 bg-base-200 ${advanced ? 'collapse-open' : ''}`}>
                <button type="button" className="collapse-title min-h-0 py-2 text-sm font-medium" onClick={() => setAdvanced((open) => !open)}>
                  Advanced
                </button>
                <div className="collapse-content">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {themeColorKeys
                      .filter((key) => !keyThemeColorKeys.includes(key as KeyThemeColor))
                      .map((key) => (
                        <ColorField key={key} label={colorLabels[key]} value={draft.colors[key]} onChange={(value) => updateAdvancedColor(key, value)} />
                      ))}
                  </div>
                  <label className="form-control mt-3 w-full">
                    <span className="label-text mb-1 text-sm">Import theme JSON</span>
                    <textarea
                      className="textarea textarea-sm w-full"
                      rows={3}
                      value={importText}
                      onChange={(event) => setImportText(event.target.value)}
                    />
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-sm" disabled={!importText.trim()} onClick={() => importTheme(importText)}>
                      Import
                    </button>
                    <label className="btn btn-sm">
                      Upload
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
                    <button type="button" className="btn btn-sm" onClick={() => void exportThemeFile(draft)}>
                      Export
                    </button>
                  </div>
                </div>
              </div>
              <div className="modal-action">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => dialogRef.current?.close()}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={saveDraft}>
                  Save theme
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <form method="dialog" className="modal-backdrop">
          <button type="submit">Close</button>
        </form>
      </dialog>
    </div>
  )
}

function relativeDark(hex: string): boolean {
  const value = normalizeHex(hex)
  if (!value) return false
  const channels = [1, 3, 5].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16) / 255)
  const luminance = channels.reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index]!, 0)
  return luminance < 0.4
}

function themeChoices(scheme: 'light' | 'dark', customThemes: CustomTheme[]) {
  return [
    ...presetsFor(scheme).map((preset) => ({ id: preset.id, name: preset.name, colors: preset.colors })),
    ...customThemes
      .filter((theme) => themeSchemeOf(theme.id, customThemes) === scheme)
      .map((theme) => ({ id: theme.id, name: theme.name, colors: theme.colors })),
  ]
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input
        aria-label={`${label} color`}
        type="color"
        className="h-8 w-9 cursor-pointer rounded border border-base-300 bg-base-100"
        value={normalizeHex(value) ?? '#000000'}
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="label-text text-xs">{label}</span>
        <input aria-label={`${label} hex`} className="input input-xs w-full" value={value} onChange={(event) => onChange(event.target.value)} />
      </span>
    </label>
  )
}

function ThemePreview({ colors, label = 'Preview' }: { colors: ThemeColors; label?: string }) {
  return (
    <div className="rounded-box border p-2" style={{ background: colors.base200, color: colors.baseContent, borderColor: colors.baseContent }}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium">{label}</span>
        <span className="badge badge-sm" style={{ background: colors.primary, color: colors.primaryContent }}>
          Button
        </span>
      </div>
      <div className="mt-2 rounded-box px-2 py-1 text-xs" style={{ background: colors.base100 }}>
        photo.png
      </div>
    </div>
  )
}
