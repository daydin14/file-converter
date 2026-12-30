import { useCallback, useEffect, useState } from 'react'
import { applyStoredTheme } from '../lib/theme/applyTheme'
import {
  defaultAppearance,
  preferredThemeId,
  readAppearance,
  themeSchemeOf,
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
    const onChange = () => {
      applyStoredTheme(settings)
      window.dispatchEvent(new Event('file-converter-appearance'))
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [settings])

  const setThemeId = useCallback(
    (themeId: string) => {
      const scheme = themeSchemeOf(themeId, settings.customThemes)
      save({
        ...settings,
        themeId,
        lightThemeId: scheme === 'light' ? themeId : settings.lightThemeId,
        darkThemeId: scheme === 'dark' ? themeId : settings.darkThemeId,
      })
    },
    [save, settings],
  )

  const setPreferredTheme = useCallback(
    (scheme: 'light' | 'dark', themeId: string) => {
      const nextId = preferredThemeId(themeId, scheme, settings.customThemes)
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      const activeScheme =
        settings.themeId === 'system' ? (prefersDark ? 'dark' : 'light') : themeSchemeOf(settings.themeId, settings.customThemes)
      save({
        ...settings,
        lightThemeId: scheme === 'light' ? nextId : settings.lightThemeId,
        darkThemeId: scheme === 'dark' ? nextId : settings.darkThemeId,
        themeId: settings.themeId !== 'system' && activeScheme === scheme ? nextId : settings.themeId,
      })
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
      const scheme = themeSchemeOf(theme.id, customThemes)
      const lightThemeId =
        scheme === 'light' ? theme.id : settings.lightThemeId === theme.id ? 'light' : settings.lightThemeId
      const darkThemeId =
        scheme === 'dark' ? theme.id : settings.darkThemeId === theme.id ? 'dark' : settings.darkThemeId
      save({
        ...settings,
        themeId: theme.id,
        customThemes,
        lightThemeId,
        darkThemeId,
      })
    },
    [save, settings],
  )

  const deleteCustomTheme = useCallback(
    (id: string) => {
      const customThemes = settings.customThemes.filter((theme) => theme.id !== id)
      const lightThemeId = settings.lightThemeId === id ? 'light' : settings.lightThemeId
      const darkThemeId = settings.darkThemeId === id ? 'dark' : settings.darkThemeId
      const deletedScheme = themeSchemeOf(id, settings.customThemes)
      save({
        ...settings,
        customThemes,
        lightThemeId,
        darkThemeId,
        themeId: settings.themeId === id ? (deletedScheme === 'dark' ? darkThemeId : lightThemeId) : settings.themeId,
      })
    },
    [save, settings],
  )

  const resetAppearance = useCallback(() => {
    save({ ...defaultAppearance, customThemes: [] })
  }, [save])

  return { settings, setThemeId, setPreferredTheme, setAutoDownload, saveCustomTheme, deleteCustomTheme, resetAppearance }
}
