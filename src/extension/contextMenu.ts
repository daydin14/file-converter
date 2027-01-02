import { contextMenuId, createPendingImage, createPendingNotice, pendingImageKey, pendingNoticeKey } from '../lib/contextImage'
import { isPdfUrl, isQuickAction, type QuickAction } from '../lib/quickConvert'
import { tableFileStem } from '../lib/tableGrid'
import { parseToolbarIcon, toolbarIconChoices, toolbarIconStorageKey, type ToolbarIconChoice } from '../lib/toolbarIcon'
import type { OffscreenRequest, OffscreenResponse } from './offscreenMessages'
import { collectTableInPage, showToastInPage } from './pageScripts'

export const menuIds = {
  imageParent: 'image-menu',
  convertImage: contextMenuId,
  convertLink: 'convert-link',
  pdfPage: 'pdf-page',
  tableParent: 'table-menu',
  tableCsv: 'table-csv',
  tableXlsx: 'table-xlsx',
  openFullApp: 'open-full-app',
  actionPdf: 'action-pdf',
  iconParent: 'icon-style',
} as const

const quickIds: Record<string, QuickAction> = {
  'save-png': 'png',
  'save-jpg': 'jpg',
  'save-webp': 'webp',
  'compress-image': 'compress',
}

const iconLabels: Record<ToolbarIconChoice, string> = {
  default: 'Default',
  light: 'Light (outline)',
  dark: 'Dark',
  custom: 'Custom colors',
}

export function iconMenuId(choice: ToolbarIconChoice): string {
  return `icon-${choice}`
}

function withQuery(patterns: string[]): string[] {
  return patterns.flatMap((pattern) => [pattern, `${pattern}?*`])
}

export const linkExtensions = [
  'pdf', 'csv', 'xlsx', 'xls', 'json', 'xml', 'yaml', 'yml',
  'png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp', 'ico', 'heic', 'heif',
]

export const linkUrlPatterns = withQuery(
  linkExtensions.flatMap((extension) => [`*://*/*.${extension}`, `*://*/*.${extension.toUpperCase()}`]),
)
export const pdfDocumentPatterns = [...withQuery(['*://*/*.pdf', '*://*/*.PDF']), 'file:///*.pdf', 'file:///*.PDF']

export function menuItems(iconChoice: ToolbarIconChoice): ChromeContextMenuProperties[] {
  const image = ['image']
  const page = ['page', 'selection']
  const action = ['action']
  return [
    { id: menuIds.imageParent, title: 'Convert image', contexts: image },
    { id: menuIds.convertImage, parentId: menuIds.imageParent, title: 'Convert this image', contexts: image },
    { id: 'save-png', parentId: menuIds.imageParent, title: 'Save as PNG', contexts: image },
    { id: 'save-jpg', parentId: menuIds.imageParent, title: 'Save as JPG', contexts: image },
    { id: 'save-webp', parentId: menuIds.imageParent, title: 'Save as WebP', contexts: image },
    { id: 'compress-image', parentId: menuIds.imageParent, title: 'Compress', contexts: image },
    { id: menuIds.convertLink, title: 'Convert this file', contexts: ['link'], targetUrlPatterns: linkUrlPatterns },
    { id: menuIds.pdfPage, title: 'PDF to images', contexts: ['page'], documentUrlPatterns: pdfDocumentPatterns },
    { id: menuIds.tableParent, title: 'Save table', contexts: page },
    { id: menuIds.tableCsv, parentId: menuIds.tableParent, title: 'Save table as CSV', contexts: page },
    { id: menuIds.tableXlsx, parentId: menuIds.tableParent, title: 'Save table as Excel', contexts: page },
    { id: menuIds.openFullApp, title: 'Open full app', contexts: action },
    { id: menuIds.actionPdf, title: 'PDF to images (this tab)', contexts: action },
    { id: menuIds.iconParent, title: 'Toolbar icon style', contexts: action },
    ...toolbarIconChoices.map((choice) => ({
      id: iconMenuId(choice),
      parentId: menuIds.iconParent,
      title: iconLabels[choice],
      contexts: action,
      type: 'radio' as const,
      checked: choice === iconChoice,
    })),
  ]
}

function ignoreLastError(): void {
  // Reading lastError keeps Chrome from logging duplicate-id warnings after an update.
  void chrome.runtime.lastError
}

export async function createContextMenu(): Promise<void> {
  let choice: ToolbarIconChoice = 'default'
  try {
    choice = parseToolbarIcon((await chrome.storage.local.get(toolbarIconStorageKey))[toolbarIconStorageKey])
  } catch {
    choice = 'default'
  }
  await new Promise<void>((resolve) => chrome.contextMenus.removeAll(() => resolve()))
  for (const item of menuItems(choice)) chrome.contextMenus.create(item, ignoreLastError)
}

export function syncIconMenu(value: unknown): void {
  chrome.contextMenus.update(iconMenuId(parseToolbarIcon(value)), { checked: true }, ignoreLastError)
}

function openFullApp(hash = '#/images'): Promise<void> {
  return chrome.tabs.create({ url: chrome.runtime.getURL(`extension.html${hash}`) }).then(() => undefined)
}

// Opening the side panel only works while the click's user gesture is active, so call this before any await.
function openConverter(tab: ChromeTab | undefined, hash: string): Promise<void> {
  const open = chrome.sidePanel.open
  if (typeof open === 'function' && tab?.windowId !== undefined) {
    return open.call(chrome.sidePanel, { windowId: tab.windowId }).catch(() => openFullApp(hash))
  }
  return openFullApp(hash)
}

function sendToConverter(srcUrl: string, pageUrl: string | undefined, kind: 'image' | 'file', tab: ChromeTab | undefined, hash: string) {
  const stored = chrome.storage.session.set({ [pendingImageKey]: createPendingImage(srcUrl, pageUrl, Date.now(), kind) })
  const opened = openConverter(tab, hash)
  void Promise.allSettled([stored, opened])
}

function hashForUrl(url: string): string {
  if (isPdfUrl(url)) return '#/pdf'
  if (/\.(csv|xlsx|xls|json|xml|ya?ml)(\?|#|$)/i.test(url)) return '#/data'
  return '#/images'
}

let offscreenReady: Promise<void> | null = null

function ensureOffscreen(): Promise<void> {
  offscreenReady ??= chrome.offscreen
    .createDocument({
      url: 'offscreen.html',
      reasons: ['BLOBS'],
      justification: 'Converts a right-clicked image or page table into a file and downloads it on the device.',
    })
    .catch((error: unknown) => {
      // A document left over from an earlier service worker is fine to reuse.
      if (!/single offscreen|already/i.test(error instanceof Error ? error.message : String(error))) {
        offscreenReady = null
        throw error
      }
    })
  return offscreenReady
}

async function runOffscreen(request: OffscreenRequest): Promise<OffscreenResponse> {
  await ensureOffscreen()
  const response = await chrome.runtime.sendMessage<OffscreenResponse | undefined>(request)
  return response ?? { ok: false, message: 'The converter did not answer. Try again.' }
}

// Shows the result on the page. Pages the extension cannot touch (chrome:// pages, the Web Store, the
// PDF viewer) get a badge on the toolbar icon instead, and the message waits in the side panel.
export async function notify(tab: ChromeTab | undefined, frameId: number | undefined, result: OffscreenResponse): Promise<void> {
  if (tab?.id !== undefined) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id, frameIds: [frameId ?? 0] },
        func: showToastInPage,
        args: [result.message, !result.ok],
      })
      return
    } catch {
      // Fall through to the badge.
    }
  }
  if (result.ok) return
  await chrome.storage.session.set({ [pendingNoticeKey]: createPendingNotice(result.message) }).catch(() => undefined)
  await chrome.action.setBadgeBackgroundColor({ color: '#9f1d2b' }).catch(() => undefined)
  await chrome.action.setBadgeText({ text: '!' }).catch(() => undefined)
}

async function quickConvert(srcUrl: string, action: QuickAction, tab: ChromeTab | undefined, frameId: number | undefined) {
  let result: OffscreenResponse
  try {
    result = await runOffscreen({ target: 'offscreen', type: 'quick-convert', srcUrl, action })
  } catch {
    result = { ok: false, message: 'The converter could not start. Try again, or open the side panel.' }
  }
  await notify(tab, frameId, result)
}

export async function exportTable(tab: ChromeTab | undefined, frameId: number | undefined, format: 'csv' | 'xlsx') {
  if (tab?.id === undefined) return
  let result: OffscreenResponse
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: tab.id, frameIds: [frameId ?? 0] },
      func: collectTableInPage,
    })
    const table = injection?.result
    if (!table?.found || !table.rows) {
      result = {
        ok: false,
        message:
          table && table.tableCount > 1
            ? 'Several tables are on this page. Select some text inside the one you want, then try again.'
            : 'No table found here. Right-click on a page with a table, or select some text inside it first.',
      }
    } else {
      result = await runOffscreen({
        target: 'offscreen',
        type: 'export-table',
        rows: table.rows,
        format,
        stem: tableFileStem(table.caption ?? '', table.title ?? ''),
      })
    }
  } catch {
    result = { ok: false, message: 'This page does not let extensions read it, so the table could not be saved.' }
  }
  await notify(tab, frameId, result)
}

export function handleContextMenuClick(info: ChromeContextMenuClick, tab?: ChromeTab): void {
  const id = String(info.menuItemId)
  if (id === menuIds.convertImage) {
    if (info.srcUrl) sendToConverter(info.srcUrl, info.pageUrl, 'image', tab, '#/images')
    return
  }
  const quick = quickIds[id]
  if (isQuickAction(quick)) {
    if (info.srcUrl) void quickConvert(info.srcUrl, quick, tab, info.frameId)
    return
  }
  if (id === menuIds.convertLink) {
    if (info.linkUrl) sendToConverter(info.linkUrl, info.pageUrl, 'file', tab, hashForUrl(info.linkUrl))
    return
  }
  if (id === menuIds.pdfPage) {
    const url = info.frameUrl && isPdfUrl(info.frameUrl) ? info.frameUrl : (info.pageUrl ?? tab?.url)
    if (url) sendToConverter(url, undefined, 'file', tab, '#/pdf')
    return
  }
  if (id === menuIds.actionPdf) {
    if (isPdfUrl(tab?.url) && tab?.url) {
      sendToConverter(tab.url, undefined, 'file', tab, '#/pdf')
      return
    }
    const stored = chrome.storage.session.set({
      [pendingNoticeKey]: createPendingNotice('This tab is not a PDF. Open a PDF in Chrome first, or drop a PDF here.'),
    })
    void Promise.allSettled([stored, openConverter(tab, '#/pdf')])
    return
  }
  if (id === menuIds.tableCsv || id === menuIds.tableXlsx) {
    void exportTable(tab, info.frameId, id === menuIds.tableCsv ? 'csv' : 'xlsx')
    return
  }
  if (id === menuIds.openFullApp) {
    void openFullApp('#/')
    return
  }
  const choice = toolbarIconChoices.find((item) => iconMenuId(item) === id)
  if (choice) void chrome.storage.local.set({ [toolbarIconStorageKey]: choice })
}
