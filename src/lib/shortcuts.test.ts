import { describe, expect, it } from 'vitest'
import { appShortcuts, isMacPlatform, shortcutById, shortcutKeys } from './shortcuts'

describe('keyboard shortcuts', () => {
  it('lists only the shortcuts the app handles', () => {
    expect(appShortcuts.map((shortcut) => shortcut.id)).toEqual(['paste-files', 'compare-images', 'open-side-panel'])
    expect(shortcutById('open-side-panel').extensionOnly).toBe(true)
    expect(shortcutById('open-side-panel').note).toContain('chrome://extensions/shortcuts')
  })

  it('shows Cmd instead of Ctrl on a Mac', () => {
    const paste = shortcutById('paste-files')
    expect(shortcutKeys(paste, false)).toEqual(['Ctrl', 'V'])
    expect(shortcutKeys(paste, true)).toEqual(['Cmd', 'V'])
    expect(isMacPlatform('MacIntel')).toBe(true)
    expect(isMacPlatform('Win32')).toBe(false)
  })
})
