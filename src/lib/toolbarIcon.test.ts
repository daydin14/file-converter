import { describe, expect, it } from 'vitest'
import { parseToolbarIcon, toolbarIconFile, toolbarIconPaths } from './toolbarIcon'

describe('toolbar icon choice', () => {
  it('keeps light and dark and falls back to default', () => {
    expect(parseToolbarIcon('light')).toBe('light')
    expect(parseToolbarIcon('dark')).toBe('dark')
    expect(parseToolbarIcon('default')).toBe('default')
    expect(parseToolbarIcon('match')).toBe('default')
    expect(parseToolbarIcon(undefined)).toBe('default')
  })

  it('points default at the store icons and variants at their own files', () => {
    expect(toolbarIconFile('default', 48)).toBe('icons/icon-48.png')
    expect(toolbarIconPaths('light')).toEqual({
      16: 'icons/icon-light-16.png',
      32: 'icons/icon-light-32.png',
      48: 'icons/icon-light-48.png',
      128: 'icons/icon-light-128.png',
    })
    expect(toolbarIconPaths('dark')[128]).toBe('icons/icon-dark-128.png')
  })
})
