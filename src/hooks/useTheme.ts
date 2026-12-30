import { useAppearance } from './useAppearance'

export function useTheme() {
  const { settings, setThemeId } = useAppearance()
  const dark = document.documentElement.style.colorScheme === 'dark'

  return {
    theme: dark ? 'ink' : 'paper',
    toggle: () => setThemeId(dark ? 'light' : 'dark'),
    themeId: settings.themeId,
  }
}
