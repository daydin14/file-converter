import { afterEach, describe, expect, it, vi } from 'vitest'
import { contextMenuId, pendingImageKey } from '../lib/contextImage'
import manifest from '../../extension/manifest.json'
import { createContextMenu, handleContextMenuClick } from './contextMenu'

function mockChrome(options: { open?: boolean; openFails?: boolean } = {}) {
  const calls: string[] = []
  const api = {
    runtime: { getURL: (path: string) => `chrome-extension://id/${path}`, lastError: undefined },
    contextMenus: {
      removeAll: vi.fn((callback?: () => void) => callback?.()),
      create: vi.fn((_props: unknown, callback?: () => void) => callback?.()),
    },
    storage: {
      session: {
        set: vi.fn(async () => {
          calls.push('store')
        }),
      },
    },
    sidePanel: options.open
      ? {
          open: vi.fn(() => {
            calls.push('open')
            return options.openFails ? Promise.reject(new Error('No gesture')) : Promise.resolve()
          }),
        }
      : {},
    tabs: {
      create: vi.fn(async () => {
        calls.push('tab')
      }),
    },
  }
  vi.stubGlobal('chrome', api)
  return { api, calls }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Convert this image context menu', () => {
  it('asks only for permissions without install warnings', () => {
    expect(manifest.permissions).toEqual(['sidePanel', 'storage', 'contextMenus', 'activeTab'])
    expect(manifest).not.toHaveProperty('host_permissions')
  })

  it('registers one menu item for images', () => {
    const { api } = mockChrome()
    createContextMenu()
    expect(api.contextMenus.removeAll).toHaveBeenCalledOnce()
    expect(api.contextMenus.create).toHaveBeenCalledWith(
      { id: contextMenuId, title: 'Convert this image', contexts: ['image'] },
      expect.any(Function),
    )
  })

  it('stores the image and opens the side panel right away', async () => {
    const { api, calls } = mockChrome({ open: true })
    handleContextMenuClick({ menuItemId: contextMenuId, srcUrl: 'https://example.com/a.png' }, { id: 3, windowId: 9 })
    // Both calls start in the same tick, so the side panel still has the click's user gesture.
    expect(calls).toEqual(['store', 'open'])
    expect(api.sidePanel.open).toHaveBeenCalledWith({ windowId: 9 })
    const stored = api.storage.session.set.mock.calls[0] as unknown as [Record<string, { srcUrl: string }>]
    expect(stored[0][pendingImageKey]?.srcUrl).toBe('https://example.com/a.png')
    await Promise.resolve()
    expect(api.tabs.create).not.toHaveBeenCalled()
  })

  it('opens the full app when the side panel cannot open', async () => {
    const { api } = mockChrome({ open: true, openFails: true })
    handleContextMenuClick({ menuItemId: contextMenuId, srcUrl: 'https://example.com/a.png' }, { windowId: 1 })
    await vi.waitFor(() => expect(api.tabs.create).toHaveBeenCalledWith({ url: 'chrome-extension://id/extension.html#/images' }))
  })

  it('opens the full app on Chrome versions without sidePanel.open', () => {
    const { api } = mockChrome()
    handleContextMenuClick({ menuItemId: contextMenuId, srcUrl: 'https://example.com/a.png' }, { windowId: 1 })
    expect(api.tabs.create).toHaveBeenCalledOnce()
  })

  it('ignores other menu items and clicks without an image', () => {
    const { api } = mockChrome({ open: true })
    handleContextMenuClick({ menuItemId: 'other', srcUrl: 'https://example.com/a.png' }, { windowId: 1 })
    handleContextMenuClick({ menuItemId: contextMenuId }, { windowId: 1 })
    expect(api.storage.session.set).not.toHaveBeenCalled()
    expect(api.tabs.create).not.toHaveBeenCalled()
  })
})
