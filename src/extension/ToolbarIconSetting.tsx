import { useEffect, useState } from 'react'
import { toolbarIconChoices, toolbarIconFile, type ToolbarIconChoice } from '../lib/toolbarIcon'
import { readToolbarIcon, saveToolbarIcon } from './toolbarIconApi'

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
}

export function ToolbarIconSetting({ resetKey = 0 }: { resetKey?: number }) {
  const [choice, setChoice] = useState<ToolbarIconChoice>('default')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void readToolbarIcon()
      .then((stored) => {
        if (!cancelled) setChoice(stored)
      })
      .catch(() => {
        if (!cancelled) setError('Could not read the saved toolbar icon.')
      })
    return () => {
      cancelled = true
    }
  }, [resetKey])

  async function choose(next: ToolbarIconChoice) {
    setChoice(next)
    setError(null)
    try {
      await saveToolbarIcon(next)
    } catch {
      setError('Could not change the toolbar icon.')
    }
  }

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
                  <img
                    src={chrome.runtime.getURL(toolbarIconFile(item, 48))}
                    alt=""
                    width={32}
                    height={32}
                    className="size-8"
                  />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{labels[item].title}</span>
                  <span className="block text-xs text-base-content/70">{labels[item].detail}</span>
                </span>
              </label>
            )
          })}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  )
}
