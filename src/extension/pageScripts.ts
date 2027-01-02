// These functions run inside the web page through chrome.scripting.executeScript, only after the
// user picks a menu item. Chrome sends their source text, so they must not use imports or outside values.

export interface CollectedTable {
  found: boolean
  tableCount: number
  rows?: { text: string; colSpan: number; rowSpan: number }[][]
  caption?: string
  title?: string
}

export function collectTableInPage(): CollectedTable {
  const tables = Array.from(document.querySelectorAll('table')).filter((table) => table.rows.length > 0)
  const tableFrom = (node: Node | null | undefined): HTMLTableElement | null => {
    const element = node ? (node.nodeType === 1 ? (node as Element) : node.parentElement) : null
    return element ? element.closest('table') : null
  }
  const selection = window.getSelection()
  let table =
    tableFrom(selection && selection.rangeCount > 0 ? selection.anchorNode : null) ??
    tableFrom(document.activeElement && document.activeElement !== document.body ? document.activeElement : null)
  if (!table) {
    let bestArea = 0
    for (const candidate of tables) {
      const rect = candidate.getBoundingClientRect()
      const width = Math.max(0, Math.min(rect.right, window.innerWidth) - Math.max(rect.left, 0))
      const height = Math.max(0, Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0))
      const area = width * height
      if (area > bestArea) {
        bestArea = area
        table = candidate
      }
    }
    if (!table && tables.length === 1) table = tables[0] ?? null
  }
  if (!table) return { found: false, tableCount: tables.length }
  const rows = Array.from(table.rows)
    .slice(0, 20000)
    .map((row) =>
      Array.from(row.cells).map((cell) => ({
        text: (cell.innerText || cell.textContent || '').replace(/\s+/g, ' ').trim(),
        colSpan: cell.colSpan || 1,
        rowSpan: cell.rowSpan,
      })),
    )
  return {
    found: true,
    tableCount: tables.length,
    rows,
    caption: table.caption ? (table.caption.innerText || table.caption.textContent || '').trim() : '',
    title: document.title,
  }
}

export function showToastInPage(message: string, isError: boolean): void {
  const id = 'daves-file-converter-toast'
  document.getElementById(id)?.remove()
  const toast = document.createElement('div')
  toast.id = id
  toast.setAttribute('role', isError ? 'alert' : 'status')
  toast.textContent = message
  Object.assign(toast.style, {
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '2147483647',
    maxWidth: '360px',
    padding: '12px 16px',
    borderRadius: '10px',
    font: '14px/1.4 system-ui, sans-serif',
    color: '#fff',
    background: isError ? '#9f1d2b' : '#1f3a5f',
    boxShadow: '0 6px 24px rgba(0,0,0,.25)',
    cursor: 'pointer',
  })
  toast.addEventListener('click', () => toast.remove())
  document.documentElement.appendChild(toast)
  window.setTimeout(() => toast.remove(), 7000)
}
