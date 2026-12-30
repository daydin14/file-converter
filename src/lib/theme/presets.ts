export const themeColorKeys = [
  'base100',
  'base200',
  'baseContent',
  'primary',
  'primaryContent',
  'secondary',
  'accent',
  'success',
  'warning',
  'error',
] as const

export type ThemeColorKey = (typeof themeColorKeys)[number]

export type ThemeColors = Record<ThemeColorKey, string>

export interface ThemePreset {
  id: string
  name: string
  colorScheme: 'light' | 'dark'
  colors: ThemeColors
}

export const themePresets: ThemePreset[] = [
  {
    id: 'light',
    name: 'Light',
    colorScheme: 'light',
    colors: {
      base100: '#fbf8f2',
      base200: '#f3eee4',
      baseContent: '#2c3544',
      primary: '#2f5f86',
      primaryContent: '#f7f9fb',
      secondary: '#8a5a32',
      accent: '#2f6f64',
      success: '#2f7a52',
      warning: '#8a6410',
      error: '#b42318',
    },
  },
  {
    id: 'dark',
    name: 'Dark',
    colorScheme: 'dark',
    colors: {
      base100: '#2a3140',
      base200: '#1c2230',
      baseContent: '#f3f0e8',
      primary: '#8ec4e0',
      primaryContent: '#1a2433',
      secondary: '#e0b56a',
      accent: '#7dcec0',
      success: '#7dcea0',
      warning: '#e0c36a',
      error: '#f0a39a',
    },
  },
  {
    id: 'contrast',
    name: 'High contrast',
    colorScheme: 'light',
    colors: {
      base100: '#ffffff',
      base200: '#f4f4f4',
      baseContent: '#000000',
      primary: '#0033aa',
      primaryContent: '#ffffff',
      secondary: '#5a3200',
      accent: '#004d40',
      success: '#005c2e',
      warning: '#6b4e00',
      error: '#9b0000',
    },
  },
  {
    id: 'sepia',
    name: 'Sepia',
    colorScheme: 'light',
    colors: {
      base100: '#f7f0e4',
      base200: '#efe3d0',
      baseContent: '#3c2f24',
      primary: '#8a4b2f',
      primaryContent: '#fff8f2',
      secondary: '#6d5438',
      accent: '#6a5a32',
      success: '#3f6b3a',
      warning: '#8a5a12',
      error: '#8f2d24',
    },
  },
  {
    id: 'forest',
    name: 'Forest',
    colorScheme: 'light',
    colors: {
      base100: '#f4f8f3',
      base200: '#e6efe4',
      baseContent: '#1c3328',
      primary: '#1f6b45',
      primaryContent: '#f4fbf6',
      secondary: '#3f5d34',
      accent: '#2c6a62',
      success: '#1f6b45',
      warning: '#8a6410',
      error: '#9b2c2c',
    },
  },
  {
    id: 'purple',
    name: 'Purple',
    colorScheme: 'light',
    colors: {
      base100: '#f8f5fc',
      base200: '#efe8f7',
      baseContent: '#2c2440',
      primary: '#5b3d8f',
      primaryContent: '#faf7ff',
      secondary: '#6d4c7d',
      accent: '#3f5f8a',
      success: '#2f6b4f',
      warning: '#8a6410',
      error: '#9b2c4a',
    },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    colorScheme: 'dark',
    colors: {
      base100: '#151c2c',
      base200: '#0d1320',
      baseContent: '#e7eef8',
      primary: '#8fb4ff',
      primaryContent: '#10182a',
      secondary: '#c3b4ff',
      accent: '#7dcec0',
      success: '#7dcea0',
      warning: '#e0c36a',
      error: '#f0a39a',
    },
  },
]

export const systemThemeId = 'system'

export function presetById(id: string): ThemePreset | undefined {
  return themePresets.find((preset) => preset.id === id)
}
