export interface AppShortcut {
  id: string
  action: string
  keys: string[]
  macKeys?: string[]
  note?: string
  extensionOnly?: boolean
}

export const appShortcuts: AppShortcut[] = [
  {
    id: 'paste-files',
    action: 'Paste files from the clipboard',
    keys: ['Ctrl', 'V'],
    macKeys: ['Cmd', 'V'],
  },
  {
    id: 'compare-images',
    action: 'Move the before and after comparison',
    keys: ['←', '→', '↑', '↓'],
    note: 'Home shows the original. End shows the converted image.',
  },
  {
    id: 'open-side-panel',
    action: 'Open the extension side panel',
    keys: ['Alt', 'Shift', 'F'],
    note: 'Change this at chrome://extensions/shortcuts.',
    extensionOnly: true,
  },
]

export function shortcutKeys(shortcut: AppShortcut, mac: boolean): string[] {
  return mac && shortcut.macKeys ? shortcut.macKeys : shortcut.keys
}

export function isMacPlatform(platform = ''): boolean {
  return /mac|iphone|ipad/i.test(platform)
}

export function shortcutById(id: string): AppShortcut {
  const shortcut = appShortcuts.find((item) => item.id === id)
  if (!shortcut) throw new Error(`Unknown shortcut ${id}.`)
  return shortcut
}
