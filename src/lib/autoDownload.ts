import { readAppearance } from './theme/themeStore'

export function shouldAutoDownload(): boolean {
  return readAppearance().autoDownload
}
