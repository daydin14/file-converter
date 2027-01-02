import { afterEach, describe, expect, it, vi } from 'vitest'
import { contextMenuId, pendingImageKey, pendingNoticeKey } from '../lib/contextImage'
import manifest from '../../extension/manifest.json'
import {
  createContextMenu,
  exportTable,
  handleContextMenuClick,
  iconMenuId,
  linkUrlPatterns,
  menuIds,
  menuItems,
  notify,
  pdfDocumentPatterns,
  syncIconMenu,
} from './contextMenu'

function mockChrome(options: { open?: boolean; openFails?: boolean; stored?: Record<string, unknown>; script?: unknown; scriptFails?: boolean; offscreen?: unknown } = {}) {
  const calls: string[] = []
  const api = {
    runtime: {
      getURL: (path: string) => `chrome-extension://id/${path}`,
      lastError: undefined,
      sendMessage: vi.fn(async () => options.offscreen ?? { ok: true, message: 'Saved table.csv (2 rows × 2 columns).' }),
    },
    contextMenus: {
      removeAll: vi.fn((callback?: () => void) => callback?.()),
      create: vi.fn((_props: unknown, callback?: () => void) => callback?.()),
      update: vi.fn((_id: string, _props: unknown, callback?: () => void) => callback?.()),
    },
    offscreen: { createDocument: vi.fn(async () => undefined) },
    scripting: {
      executeScript: vi.fn(async (injection: { func: { name: string } }) => {
        if (options.scriptFails) throw new Error('Cannot access contents of the page')
        calls.push(`script:${injection.func.name}`)
        return [{ frameId: 0, result: options.script }]
      }),
    },
    action: {
      setBadgeText: vi.fn(async () => undefined),
      setBadgeBackgroundColor: vi.fn(async () => undefined),
    },
    storage: {
      local: {
        get: vi.fn(async () => options.stored ?? {}),
        set: vi.fn(async () => undefined),
      },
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

function storedPending(api: ReturnType<typeof mockChrome>['api']) {
  const call = api.storage.session.set.mock.calls[0] as unknown as [Record<string, { srcUrl: string; kind?: string; message?: string }>]
  return call[0]
}

describe('extension context menus', () => {
  it('asks only for permissions without install warnings', () => {
    expect(manifest.permissions).toEqual(['sidePanel', 'storage', 'contextMenus', 'activeTab', 'scripting', 'offscreen'])
    expect(manifest).not.toHaveProperty('host_permissions')
    expect(manifest.permissions).not.toContain('downloads')
    expect(manifest.permissions).not.toContain('tabs')
  })

  it('builds the image submenu, link, PDF, table, and toolbar menus', () => {
    const items = menuItems('dark')
    const ids = items.map((item) => item.id)
    expect(ids).toEqual([
      'image-menu', contextMenuId, 'save-png', 'save-jpg', 'save-webp', 'compress-image',
      'convert-link', 'pdf-page', 'table-menu', 'table-csv', 'table-xlsx',
      'open-full-app', 'action-pdf', 'icon-style', 'icon-default', 'icon-light', 'icon-dark', 'icon-custom',
    ])
    const children = items.filter((item) => item.parentId === menuIds.imageParent).map((item) => item.title)
    expect(children).toEqual(['Convert this image', 'Save as PNG', 'Save as JPG', 'Save as WebP', 'Compress'])
    const radios = items.filter((item) => item.type === 'radio')
    expect(radios.filter((item) => item.checked).map((item) => item.id)).toEqual(['icon-dark'])
    // Chrome allows at most six top-level items on the toolbar icon menu.
    expect(items.filter((item) => item.contexts.includes('action') && !item.parentId).length).toBeLessThanOrEqual(6)
  })

  it('matches linked files and PDF pages, with or without a query string', () => {
    for (const pattern of ['*://*/*.pdf', '*://*/*.pdf?*', '*://*/*.xlsx', '*://*/*.yml', '*://*/*.heic', '*://*/*.JPG']) {
      expect(linkUrlPatterns).toContain(pattern)
    }
    expect(pdfDocumentPatterns).toContain('*://*/*.pdf?*')
    expect(pdfDocumentPatterns).toContain('file:///*.pdf')
  })

  it('creates the menus with the saved toolbar icon checked', async () => {
    const { api } = mockChrome({ stored: { toolbarIcon: 'light' } })
    await createContextMenu()
    expect(api.contextMenus.removeAll).toHaveBeenCalledOnce()
    const created = api.contextMenus.create.mock.calls.map((call) => call[0] as { id: string; checked?: boolean })
    expect(created.find((item) => item.id === 'icon-light')?.checked).toBe(true)
    expect(created.find((item) => item.id === 'icon-default')?.checked).toBe(false)
  })

  it('keeps the radio items in sync with the panel setting', () => {
    const { api } = mockChrome()
    syncIconMenu('custom')
    expect(api.contextMenus.update).toHaveBeenCalledWith('icon-custom', { checked: true }, expect.any(Function))
  })

  it('saves the toolbar icon style picked from the menu', () => {
    const { api } = mockChrome()
    handleContextMenuClick({ menuItemId: iconMenuId('dark'), checked: true })
    expect(api.storage.local.set).toHaveBeenCalledWith({ toolbarIcon: 'dark' })
  })

  it('stores the image and opens the side panel right away', async () => {
    const { api, calls } = mockChrome({ open: true })
    handleContextMenuClick({ menuItemId: contextMenuId, srcUrl: 'https://example.com/a.png' }, { id: 3, windowId: 9 })
    expect(calls).toEqual(['store', 'open'])
    expect(api.sidePanel.open).toHaveBeenCalledWith({ windowId: 9 })
    expect(storedPending(api)[pendingImageKey]).toMatchObject({ srcUrl: 'https://example.com/a.png', kind: 'image' })
    await Promise.resolve()
    expect(api.tabs.create).not.toHaveBeenCalled()
  })

  it('opens the full app in the right tool when the side panel cannot open', async () => {
    const { api } = mockChrome({ open: true, openFails: true })
    handleContextMenuClick({ menuItemId: 'convert-link', linkUrl: 'https://example.com/report.xlsx' }, { windowId: 1 })
    await vi.waitFor(() => expect(api.tabs.create).toHaveBeenCalledWith({ url: 'chrome-extension://id/extension.html#/data' }))
    expect(storedPending(api)[pendingImageKey]).toMatchObject({ srcUrl: 'https://example.com/report.xlsx', kind: 'file' })
  })

  it('opens the full app on Chrome versions without sidePanel.open', () => {
    const { api } = mockChrome()
    handleContextMenuClick({ menuItemId: contextMenuId, srcUrl: 'https://example.com/a.png' }, { windowId: 1 })
    expect(api.tabs.create).toHaveBeenCalledWith({ url: 'chrome-extension://id/extension.html#/images' })
  })

  it('sends an open PDF to the PDF tool from the page menu and the toolbar menu', () => {
    const page = mockChrome({ open: true })
    handleContextMenuClick({ menuItemId: 'pdf-page', pageUrl: 'https://example.com/doc.pdf' }, { windowId: 1 })
    expect(storedPending(page.api)[pendingImageKey]).toMatchObject({ srcUrl: 'https://example.com/doc.pdf', kind: 'file' })
    vi.unstubAllGlobals()
    const action = mockChrome({ open: true })
    handleContextMenuClick({ menuItemId: 'action-pdf' }, { windowId: 1, url: 'https://example.com/files/doc.pdf?dl=1' })
    expect(storedPending(action.api)[pendingImageKey]).toMatchObject({ srcUrl: 'https://example.com/files/doc.pdf?dl=1' })
  })

  it('explains when the toolbar PDF item is used on a tab that is not a PDF', () => {
    const { api } = mockChrome({ open: true })
    handleContextMenuClick({ menuItemId: 'action-pdf' }, { windowId: 1, url: 'https://example.com/' })
    expect(storedPending(api)[pendingNoticeKey]?.message).toMatch(/not a PDF/)
    expect(api.sidePanel.open).toHaveBeenCalled()
  })

  it('quick-converts an image through the offscreen document and shows the result on the page', async () => {
    const { api, calls } = mockChrome({ offscreen: { ok: true, message: 'Saved a.webp · 50 KB → 20 KB (60% smaller)' } })
    handleContextMenuClick({ menuItemId: 'save-webp', srcUrl: 'https://example.com/a.png', frameId: 0 }, { id: 4, windowId: 1 })
    await vi.waitFor(() => expect(calls).toContain('script:showToastInPage'))
    expect(api.offscreen.createDocument).toHaveBeenCalledOnce()
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({
      target: 'offscreen',
      type: 'quick-convert',
      srcUrl: 'https://example.com/a.png',
      action: 'webp',
    })
    expect(api.sidePanel).toEqual({})
    expect(api.tabs.create).not.toHaveBeenCalled()
  })

  it('exports the table found on the page', async () => {
    const rows = [[{ text: 'A', colSpan: 1, rowSpan: 1 }, { text: 'B', colSpan: 1, rowSpan: 1 }]]
    const { api, calls } = mockChrome({ script: { found: true, tableCount: 1, rows, caption: 'Prices', title: 'Shop' } })
    await exportTable({ id: 5 }, 0, 'xlsx')
    expect(calls[0]).toBe('script:collectTableInPage')
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({ target: 'offscreen', type: 'export-table', rows, format: 'xlsx', stem: 'Prices' })
  })

  it('shows a friendly message when there is no table', async () => {
    const { api } = mockChrome({ script: { found: false, tableCount: 0 } })
    await exportTable({ id: 5 }, 0, 'csv')
    expect(api.runtime.sendMessage).not.toHaveBeenCalled()
    const toast = api.scripting.executeScript.mock.calls[1]?.[0] as unknown as { args: [string, boolean] }
    expect(toast.args[0]).toMatch(/No table found/)
    expect(toast.args[1]).toBe(true)
  })

  it('falls back to a badge and a panel message when the page cannot show a message', async () => {
    const { api } = mockChrome({ scriptFails: true })
    await notify({ id: 1 }, 0, { ok: false, message: 'Blocked' })
    expect(api.action.setBadgeText).toHaveBeenCalledWith({ text: '!' })
    expect(storedPending(api)[pendingNoticeKey]?.message).toBe('Blocked')
  })

  it('ignores clicks without an image or link', () => {
    const { api } = mockChrome({ open: true })
    handleContextMenuClick({ menuItemId: contextMenuId }, { windowId: 1 })
    handleContextMenuClick({ menuItemId: 'convert-link' }, { windowId: 1 })
    handleContextMenuClick({ menuItemId: 'save-png' }, { windowId: 1 })
    expect(api.storage.session.set).not.toHaveBeenCalled()
    expect(api.tabs.create).not.toHaveBeenCalled()
  })
})
