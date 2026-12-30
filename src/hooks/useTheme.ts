import { useAppearance } from './useAppearance'

export function useTheme() {
  const { settings, setMode } = useAppearance()
  const dark = document.documentElement.style.colorScheme === 'dark'

  return {
    theme: dark ? 'ink' : 'paper',
    toggle: () => setMode(dark ? 'light' : 'dark'),
    themeId: settings.themeId,
  }
}
