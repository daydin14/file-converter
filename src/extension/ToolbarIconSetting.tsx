import { useEffect, useRef, useState } from 'react'
import {
  customIconColorKeys,
  customIconColorLabels,
  customIconPresets,
  defaultCustomIconColors,
  matchingPresetId,
  sameCustomIconColors,
  type CustomIconColors,
} from '../lib/customIconColors'
import { imageDataToDataUrl, renderCustomIcon } from '../lib/customIconRender'
import { toolbarIconChoices, toolbarIconFile, type ToolbarIconChoice } from '../lib/toolbarIcon'
import { readToolbarIconState, saveCustomToolbarIcon, saveToolbarIcon } from './toolbarIconApi'

const labels: Record<ToolbarIconChoice, { title: string; detail: string; preview: string }> = {
  default: {
    title: 'Default',
    detail: 'The current icon.',
    preview: 'bg-base-200',
  },
  light: {
    title: 'Light',
    detail: 'For light browser toolbars.',
    preview: 'bg-[#e8eaed]',
  },
  dark: {
    title: 'Dark',
    detail: 'For dark browser toolbars.',
    preview: 'bg-[#202124]',
  },
  custom: {
    title: 'Custom',
    detail: 'Pick your own colors.',
    preview: 'bg-base-200',
  },
}

const changeError = "Couldn't change the toolbar icon. Try reloading the extension at chrome://extensions."

const previewSizes = [16, 32, 128] as const

type PreviewUrls = Record<(typeof previewSizes)[number], string>

export function ToolbarIconSetting({ resetKey = 0 }: { resetKey?: number }) {
  const [choice, setChoice] = useState<ToolbarIconChoice>('default')
  const [colors, setColors] = useState<CustomIconColors>(defaultCustomIconColors)
  const [preview, setPreview] = useState<PreviewUrls | null>(null)
  const [error, setError] = useState<string | null>(null)
  const applyTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    void readToolbarIconState()
      .then((stored) => {
        if (cancelled) return
        setChoice(stored.choice)
        setColors(stored.colors)
      })
      .catch(() => {
        if (!cancelled) setError('Could not read the saved toolbar icon.')
      })
    return () => {
      cancelled = true
    }
  }, [resetKey])

  useEffect(() => {
    let cancelled = false
    void renderCustomIcon(colors)
      .then(async (images) => {
        const urls = {} as PreviewUrls
        for (const size of previewSizes) urls[size] = await imageDataToDataUrl(images[size])
        if (!cancelled) setPreview(urls)
      })
      .catch(() => {
        if (!cancelled) setPreview(null)
      })
    return () => {
      cancelled = true
    }
  }, [colors])

  useEffect(() => () => window.clearTimeout(applyTimer.current), [])

  async function choose(next: ToolbarIconChoice) {
    window.clearTimeout(applyTimer.current)
    setChoice(next)
    setError(null)
    try {
      if (next === 'custom') await saveCustomToolbarIcon(colors)
      else await saveToolbarIcon(next)
    } catch {
      setError(changeError)
    }
  }

  function updateColors(next: CustomIconColors, immediate: boolean) {
    setColors(next)
    setChoice('custom')
    setError(null)
    window.clearTimeout(applyTimer.current)
    const apply = () => {
      saveCustomToolbarIcon(next).catch(() => setError(changeError))
    }
    if (immediate) apply()
    else applyTimer.current = window.setTimeout(apply, 150)
  }

  const activePreset = matchingPresetId(colors)

  return (
    <section className="card min-w-0 border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body min-w-0 gap-3 p-4">
        <h2 className="card-title font-display text-xl">Toolbar icon</h2>
        <p className="text-sm text-base-content/75">
          Changes the toolbar icon only. The Chrome Web Store and chrome://extensions icons stay the default.
        </p>
        <div role="radiogroup" aria-label="Toolbar icon" className="flex flex-col gap-2">
          {toolbarIconChoices.map((item) => {
            const selected = choice === item
            return (
              <label
                key={item}
                className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-box border p-2 ${
                  selected ? 'border-primary bg-primary/5' : 'border-base-300'
                }`}
              >
                <input
                  className="radio radio-primary radio-sm shrink-0"
                  type="radio"
                  name="toolbar-icon"
                  value={item}
                  checked={selected}
                  onChange={() => void choose(item)}
                />
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-box ${labels[item].preview}`}>
                  {item === 'custom' && preview ? (
                    <img src={preview[32]} alt="" width={32} height={32} className="size-8" />
                  ) : (
                    <img
                      src={chrome.runtime.getURL(toolbarIconFile(item === 'custom' ? 'default' : item, 48))}
                      alt=""
                      width={32}
                      height={32}
                      className="size-8"
                    />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{labels[item].title}</span>
                  <span className="block text-xs text-base-content/70">{labels[item].detail}</span>
                </span>
              </label>
            )
          })}
        </div>
        {choice === 'custom' ? (
          <div className="flex min-w-0 flex-col gap-3 rounded-box border border-base-300 p-3">
            <div>
              <p className="mb-1 text-sm font-medium">Presets</p>
              <div className="flex flex-wrap gap-1.5">
                {customIconPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`btn btn-xs ${activePreset === preset.id ? 'btn-primary' : 'btn-outline'}`}
                    aria-pressed={activePreset === preset.id}
                    onClick={() => updateColors({ ...preset.colors }, true)}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {customIconColorKeys.map((key) => (
                <label key={key} className="flex min-w-0 items-center gap-2 text-sm">
                  <input
                    type="color"
                    className="h-8 w-10 shrink-0 cursor-pointer rounded-box border border-base-300 bg-base-100 p-0.5"
                    value={colors[key]}
                    aria-label={`${customIconColorLabels[key]} color`}
                    onChange={(event) => updateColors({ ...colors, [key]: event.target.value.toLowerCase() }, false)}
                  />
                  <span className="min-w-0">
                    <span className="block truncate">{customIconColorLabels[key]}</span>
                    <span className="block font-mono text-xs text-base-content/60">{colors[key]}</span>
                  </span>
                </label>
              ))}
            </div>
            <div>
              <p className="mb-1 text-sm font-medium">Preview</p>
              <div className="flex flex-col gap-2">
                {[
                  { name: 'Light toolbar', bg: 'bg-[#e8eaed]', text: 'text-[#202124]' },
                  { name: 'Dark toolbar', bg: 'bg-[#202124]', text: 'text-[#e8eaed]' },
                ].map((toolbar) => (
                  <div key={toolbar.name} className={`flex flex-col gap-1 rounded-box p-2 ${toolbar.bg} ${toolbar.text}`}>
                    <span className="text-xs opacity-80">{toolbar.name}</span>
                    <div className="flex items-end gap-3">
                      {previewSizes.map((size) =>
                        preview ? (
                          <img
                            key={size}
                            src={preview[size]}
                            alt={`Custom icon preview at ${size} pixels`}
                            width={size}
                            height={size}
                            style={{ width: size, height: size }}
                          />
                        ) : null,
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-base-content/60">Folded corners and shading follow the page colors.</p>
              <button
                type="button"
                className="btn btn-outline btn-xs shrink-0"
                disabled={sameCustomIconColors(colors, defaultCustomIconColors)}
                onClick={() => updateColors({ ...defaultCustomIconColors }, true)}
              >
                Reset
              </button>
            </div>
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  )
}
