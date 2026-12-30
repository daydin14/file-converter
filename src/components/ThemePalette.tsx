import { useEffect, useState, type ReactNode } from 'react'
import { FiCheck } from 'react-icons/fi'
import { readableOn } from '../lib/theme/contrast'
import type { ThemeColors } from '../lib/theme/presets'

const paletteColumns: { key: keyof ThemeColors; label: string }[] = [
  { key: 'base100', label: 'Background' },
  { key: 'base200', label: 'Surface' },
  { key: 'primary', label: 'Primary' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'accent', label: 'Accent' },
  { key: 'baseContent', label: 'Text' },
]

export function ThemePalette({ colors }: { colors: ThemeColors }) {
  const [active, setActive] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copyHex(hex: string) {
    const copiedOk = await writeClipboard(hex)
    if (copiedOk) setCopied(hex)
  }

  return (
    <div className="relative">
      <div
        className="theme-palette flex h-12 overflow-hidden rounded-box border border-base-300"
        onMouseLeave={() => setActive(null)}
      >
        {paletteColumns.map((column) => {
          const hex = colors[column.key]
          const open = active === column.key
          return (
            <button
              key={column.key}
              type="button"
              className="theme-palette-swatch relative min-w-0 overflow-hidden"
              style={{
                background: hex,
                color: readableOn(hex),
                flexGrow: open ? 2.6 : 1,
                flexBasis: 0,
              }}
              aria-label={`${column.label} ${hex}`}
              onMouseEnter={() => setActive(column.key)}
              onFocus={() => setActive(column.key)}
              onBlur={() => setActive(null)}
              onClick={(event) => {
                event.stopPropagation()
                setActive(column.key)
                void copyHex(hex)
              }}
            >
              <span className={`theme-palette-hex px-1 text-[10px] font-semibold tracking-wide ${open ? 'opacity-100' : 'opacity-0'}`}>
                {hex}
              </span>
            </button>
          )
        })}
      </div>
      {copied ? (
        <p className="absolute -top-2 right-0 z-10 rounded-box bg-neutral px-2 py-0.5 text-xs text-neutral-content shadow" role="status">
          Copied {copied}
        </p>
      ) : null}
    </div>
  )
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    field.style.left = '-9999px'
    document.body.appendChild(field)
    field.select()
    const ok = document.execCommand('copy')
    field.remove()
    return ok
  }
}

export function ThemePickCard({
  name,
  selected,
  selectedLabel,
  custom = false,
  colors,
  onSelect,
  onCustomize,
  menu,
}: {
  name: string
  selected: boolean
  selectedLabel?: string
  custom?: boolean
  colors: ThemeColors
  onSelect: () => void
  onCustomize?: () => void
  menu?: ReactNode
}) {
  return (
    <div className={`rounded-box border bg-base-100 p-2 ${selected ? 'border-primary ring-2 ring-primary' : 'border-base-300'}`}>
      <button type="button" className="mb-2 flex w-full items-start justify-between gap-2 text-left" aria-pressed={selected} onClick={onSelect}>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-1">
            <span className="truncate text-sm font-medium">{name}</span>
            {custom ? <span className="badge badge-ghost badge-xs">Custom</span> : null}
          </span>
          {selected && selectedLabel ? <span className="badge badge-primary badge-xs mt-1">{selectedLabel}</span> : null}
        </span>
        {selected ? (
          <span className="inline-flex items-center gap-1 text-primary">
            <FiCheck aria-hidden="true" className="size-4" />
            <span className="sr-only">Selected</span>
          </span>
        ) : null}
      </button>
      <ThemePalette colors={colors} />
      {onCustomize || menu ? (
        <div className="mt-2 flex items-center justify-end gap-1">
          {onCustomize ? (
            <button type="button" className="btn btn-ghost btn-xs" onClick={onCustomize}>
              Customize
            </button>
          ) : null}
          {menu}
        </div>
      ) : null}
    </div>
  )
}
