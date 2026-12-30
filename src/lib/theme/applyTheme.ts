import { readableOn, relativeLuminance } from './contrast'
import { presetById, systemThemeId, type ThemeColors } from './presets'
import { readAppearance, type AppearanceSettings, type CustomTheme } from './themeStore'

const variableByKey: Record<keyof ThemeColors, string> = {
  base100: '--color-base-100',
  base200: '--color-base-200',
  baseContent: '--color-base-content',
  primary: '--color-primary',
  primaryContent: '--color-primary-content',
  secondary: '--color-secondary',
  accent: '--color-accent',
  success: '--color-success',
  warning: '--color-warning',
  error: '--color-error',
}

export function resolveTheme(settings: AppearanceSettings, prefersDark: boolean): { id: string; colors: ThemeColors; colorScheme: 'light' | 'dark' } {
  const themeId = settings.themeId === systemThemeId ? (prefersDark ? settings.darkThemeId : settings.lightThemeId) : settings.themeId
  return resolveThemeId(themeId, settings.customThemes)
}

function resolveThemeId(
  themeId: string,
  customThemes: AppearanceSettings['customThemes'],
): { id: string; colors: ThemeColors; colorScheme: 'light' | 'dark' } {
  const custom = customThemes.find((theme) => theme.id === themeId)
  if (custom) {
    return {
      id: custom.id,
      colors: custom.colors,
      colorScheme: relativeLuminance(custom.colors.base100) < 0.4 ? 'dark' : 'light',
    }
  }
  return presetById(themeId) ?? presetById('light')!
}

export function applyThemeColors(
  colors: ThemeColors,
  colorScheme: 'light' | 'dark',
  root: HTMLElement = document.documentElement,
  themeName?: string,
): void {
  root.dataset.theme = themeName || (colorScheme === 'dark' ? 'ink' : 'paper')
  root.style.colorScheme = colorScheme
  for (const [key, variable] of Object.entries(variableByKey)) {
    root.style.setProperty(variable, colors[key as keyof ThemeColors])
  }
  root.style.setProperty('--color-base-300', `color-mix(in oklch, ${colors.base200} 72%, ${colors.baseContent})`)
  root.style.setProperty('--color-secondary-content', readableOn(colors.secondary))
  root.style.setProperty('--color-accent-content', readableOn(colors.accent))
  root.style.setProperty('--color-success-content', readableOn(colors.success))
  root.style.setProperty('--color-warning-content', readableOn(colors.warning))
  root.style.setProperty('--color-error-content', readableOn(colors.error))
  root.style.setProperty('--color-neutral', colors.baseContent)
  root.style.setProperty('--color-neutral-content', colors.base100)
}

export function applyStoredTheme(settings: AppearanceSettings = readAppearance()): void {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const resolved = resolveTheme(settings, prefersDark)
  const preset = presetById(resolved.id)
  applyThemeColors(resolved.colors, resolved.colorScheme, document.documentElement, preset?.id)
}

export function themeFromPresetOrCustom(id: string, customThemes: CustomTheme[]): ThemeColors {
  return customThemes.find((theme) => theme.id === id)?.colors ?? presetById(id)?.colors ?? presetById('light')!.colors
}
