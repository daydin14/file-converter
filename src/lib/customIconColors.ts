// Color choices for the Custom toolbar icon. Pure logic, shared by the side panel
// and (bundled) the background service worker.

export const customIconColorKeys = ['left', 'right', 'arrow', 'outline'] as const

export type CustomIconColorKey = (typeof customIconColorKeys)[number]

export type CustomIconColors = Record<CustomIconColorKey, string>

export const customIconColorsStorageKey = 'toolbarIconColors'

export const customIconColorLabels: Record<CustomIconColorKey, string> = {
  left: 'Left page',
  right: 'Right page',
  arrow: 'Arrow',
  outline: 'Outline',
}

// The kerismaker color artwork's own colors.
export const defaultCustomIconColors: CustomIconColors = {
  left: '#dcf1ff',
  right: '#ffe1a8',
  arrow: '#ff3c4c',
  outline: '#302d3d',
}

export const customIconPresets: { id: string; name: string; colors: CustomIconColors }[] = [
  { id: 'default', name: 'Default', colors: defaultCustomIconColors },
  { id: 'ocean', name: 'Ocean', colors: { left: '#d7f3f7', right: '#9fd8ef', arrow: '#0b6fa4', outline: '#0d2b45' } },
  { id: 'forest', name: 'Forest', colors: { left: '#e3f4d7', right: '#b9dca0', arrow: '#2f7d32', outline: '#1f3320' } },
  { id: 'sunset', name: 'Sunset', colors: { left: '#ffe0c2', right: '#ffb38a', arrow: '#d6336c', outline: '#4a1f2b' } },
  { id: 'mono', name: 'Mono', colors: { left: '#f2f2f2', right: '#cfcfcf', arrow: '#6b6b6b', outline: '#1a1a1a' } },
  { id: 'neon', name: 'Neon', colors: { left: '#1b1035', right: '#2d1b5e', arrow: '#39ff14', outline: '#ff3cf0' } },
]

const hexPattern = /^#?[0-9a-f]{6}$/i

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!hexPattern.test(trimmed)) return null
  const digits = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed
  return `#${digits.toLowerCase()}`
}

export function parseCustomIconColors(value: unknown): CustomIconColors {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const result = { ...defaultCustomIconColors }
  for (const key of customIconColorKeys) {
    const color = normalizeHexColor(source[key])
    if (color) result[key] = color
  }
  return result
}

export function sameCustomIconColors(a: CustomIconColors, b: CustomIconColors): boolean {
  return customIconColorKeys.every((key) => a[key] === b[key])
}

export function matchingPresetId(colors: CustomIconColors): string | null {
  return customIconPresets.find((preset) => sameCustomIconColors(preset.colors, colors))?.id ?? null
}

export function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) ?? '#000000'
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ]
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb.map((channel) => Math.round(Math.min(255, Math.max(0, channel))).toString(16).padStart(2, '0')).join('')}`
}

function mix(a: [number, number, number], b: [number, number, number], amount: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount]
}

function luminance(rgb: [number, number, number]): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

// The small accent shapes (the folded corners and the shading on the left page)
// follow the page color: a darker shade of it, blended toward the outline color
// when the page is already dark so the accents stay visible.
export function deriveAccentColor(page: string, outline: string): string {
  const pageRgb = hexToRgb(page)
  const darker = mix(pageRgb, [0, 0, 0], 0.2)
  const towardOutline = mix(pageRgb, hexToRgb(outline), 0.35)
  return rgbToHex(luminance(pageRgb) < 70 ? towardOutline : darker)
}

export type CustomIconRegion =
  | 'left'
  | 'right'
  | 'arrow'
  | 'outline'
  | 'leftAccent'
  | 'rightAccent'
  | 'highlight'

export const customIconRegions: CustomIconRegion[] = [
  'left',
  'right',
  'arrow',
  'outline',
  'leftAccent',
  'rightAccent',
  'highlight',
]

export function customIconRegionColors(colors: CustomIconColors): Record<CustomIconRegion, [number, number, number]> {
  return {
    left: hexToRgb(colors.left),
    right: hexToRgb(colors.right),
    arrow: hexToRgb(colors.arrow),
    outline: hexToRgb(colors.outline),
    leftAccent: hexToRgb(deriveAccentColor(colors.left, colors.outline)),
    rightAccent: hexToRgb(deriveAccentColor(colors.right, colors.outline)),
    highlight: [255, 255, 255],
  }
}
