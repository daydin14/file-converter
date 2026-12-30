import { useCallback, useEffect, useState } from 'react'
import { applyStoredTheme } from '../lib/theme/applyTheme'
import {
  defaultAppearance,
  readAppearance,
  writeAppearance,
  type AppearanceSettings,
  type CustomTheme,
} from '../lib/theme/themeStore'

export function useAppearance() {
  const [settings, setSettings] = useState<AppearanceSettings>(() => readAppearance())

  const save = useCallback((next: AppearanceSettings) => {
    writeAppearance(next)
    applyStoredTheme(next)
    setSettings(next)
    window.dispatchEvent(new Event('file-converter-appearance'))
  }, [])

  useEffect(() => {
    const sync = () => setSettings(readAppearance())
    window.addEventListener('file-converter-appearance', sync)
    return () => window.removeEventListener('file-converter-appearance', sync)
  }, [])

  useEffect(() => {
    applyStoredTheme(settings)
    if (settings.themeId !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyStoredTheme(settings)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [settings])

  const setThemeId = useCallback(
    (themeId: string) => {
      save({ ...settings, themeId })
    },
    [save, settings],
  )

  const setAutoDownload = useCallback(
    (autoDownload: boolean) => {
      save({ ...settings, autoDownload })
    },
    [save, settings],
  )

  const saveCustomTheme = useCallback(
    (theme: CustomTheme) => {
      const customThemes = settings.customThemes.some((item) => item.id === theme.id)
        ? settings.customThemes.map((item) => (item.id === theme.id ? theme : item))
        : [...settings.customThemes, theme]
      save({ ...settings, themeId: theme.id, customThemes })
    },
    [save, settings],
  )

  const deleteCustomTheme = useCallback(
    (id: string) => {
      const customThemes = settings.customThemes.filter((theme) => theme.id !== id)
      save({
        ...settings,
        customThemes,
        themeId: settings.themeId === id ? 'light' : settings.themeId,
      })
    },
    [save, settings],
  )

  const resetAppearance = useCallback(() => {
    save({ ...defaultAppearance, customThemes: [] })
  }, [save])

  return { settings, setThemeId, setAutoDownload, saveCustomTheme, deleteCustomTheme, resetAppearance }
}
