export const toolbarIconChoices = ['default', 'light', 'dark', 'custom'] as const

export type ToolbarIconChoice = (typeof toolbarIconChoices)[number]

export const toolbarIconStorageKey = 'toolbarIcon'

export const toolbarIconSizes = [16, 32, 48, 128] as const

export function parseToolbarIcon(value: unknown): ToolbarIconChoice {
  return value === 'light' || value === 'dark' || value === 'custom' ? value : 'default'
}

export function toolbarIconFile(choice: ToolbarIconChoice, size: (typeof toolbarIconSizes)[number]): string {
  if (choice === 'default') return `icons/icon-${size}.png`
  return `icons/icon-${choice}-${size}.png`
}

export function toolbarIconPaths(choice: ToolbarIconChoice): Record<(typeof toolbarIconSizes)[number], string> {
  return {
    16: toolbarIconFile(choice, 16),
    32: toolbarIconFile(choice, 32),
    48: toolbarIconFile(choice, 48),
    128: toolbarIconFile(choice, 128),
  }
}
