import { readableOn } from './contrast'
import { presetById, type ThemeColors } from './presets'

function channel(hex: string, offset: number): number {
  return Number.parseInt(hex.slice(offset, offset + 2), 16)
}

function mix(from: string, to: string, amount: number): string {
  const mixed = [1, 3, 5].map((offset) => {
    const value = Math.round(channel(from, offset) * (1 - amount) + channel(to, offset) * amount)
    return value.toString(16).padStart(2, '0')
  })
  return `#${mixed.join('')}`
}

export function deriveThemeColors(
  scheme: 'light' | 'dark',
  keys: Pick<ThemeColors, 'base100' | 'baseContent' | 'primary' | 'accent'>,
  overrides: Partial<ThemeColors> = {},
): ThemeColors {
  const fallback = presetById(scheme === 'dark' ? 'dark' : 'light')!.colors
  const derived: ThemeColors = {
    base100: keys.base100,
    base200: scheme === 'dark' ? mix(keys.base100, '#000000', 0.28) : mix(keys.base100, keys.baseContent, 0.08),
    baseContent: keys.baseContent,
    primary: keys.primary,
    primaryContent: readableOn(keys.primary),
    secondary: mix(keys.primary, keys.accent, 0.45),
    accent: keys.accent,
    success: fallback.success,
    warning: fallback.warning,
    error: fallback.error,
  }
  return { ...derived, ...overrides }
}
