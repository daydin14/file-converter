export interface RawTableCell {
  text: string
  colSpan: number
  rowSpan: number
}

export const maxTableRows = 20000
export const maxTableColumns = 1000

function clampSpan(value: number, fallback: number, max: number): number {
  if (!Number.isFinite(value)) return 1
  const whole = Math.floor(value)
  if (whole === 0) return Math.max(1, Math.min(max, fallback))
  return Math.max(1, Math.min(max, whole))
}

// Lays HTML table rows out on a grid the way a browser does: a cell with colspan or rowspan covers
// several grid slots. Its text goes in the top-left slot and the covered slots stay blank, so every
// column lines up. rowspan="0" covers the rest of the table.
export function buildTableGrid(rows: RawTableCell[][]): string[][] {
  const limited = rows.slice(0, maxTableRows)
  const grid: (string | undefined)[][] = limited.map(() => [])
  let width = 0
  limited.forEach((row, rowIndex) => {
    let column = 0
    for (const cell of row) {
      while (grid[rowIndex]?.[column] !== undefined) column += 1
      if (column >= maxTableColumns) break
      const colSpan = clampSpan(cell.colSpan, 1, maxTableColumns - column)
      const rowSpan = clampSpan(cell.rowSpan, limited.length - rowIndex, limited.length - rowIndex)
      for (let r = 0; r < rowSpan; r += 1) {
        const target = grid[rowIndex + r]
        if (!target) continue
        for (let c = 0; c < colSpan; c += 1) {
          target[column + c] = r === 0 && c === 0 ? cell.text : ''
        }
      }
      column += colSpan
      width = Math.max(width, column)
    }
  })
  const filled = grid.map((row) => Array.from({ length: width }, (_, index) => row[index] ?? ''))
  while (filled.length > 0 && filled[filled.length - 1]?.every((value) => value === '')) filled.pop()
  return filled
}

function csvField(value: string): string {
  return /[",\r\n]/.test(value) || /^\s|\s$/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function gridToCsv(grid: string[][]): string {
  return grid.map((row) => row.map(csvField).join(',')).join('\r\n')
}

const numberPattern = /^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/

export type SheetCell = { type: StringConstructor; value: string } | { type: NumberConstructor; value: number } | null

export function gridToSheetRows(grid: string[][]): SheetCell[][] {
  return grid.map((row) =>
    row.map((value): SheetCell => {
      if (!value) return null
      // Keep leading zeros such as ZIP codes and IDs as text.
      if (numberPattern.test(value) && !/^-?0\d/.test(value)) {
        const number = Number(value.replace(/,/g, ''))
        if (Number.isFinite(number)) return { type: Number, value: number }
      }
      return { type: String, value }
    }),
  )
}

export async function gridToXlsx(grid: string[][]): Promise<Uint8Array> {
  const { default: writeXlsxFile } = await import('write-excel-file/universal')
  const blob = await writeXlsxFile(gridToSheetRows(grid) as never).toBlob()
  return new Uint8Array(await blob.arrayBuffer())
}

export function tableFileStem(caption: string, title: string): string {
  const source = caption.trim() || title.trim() || 'table'
  const stem = source
    .split('')
    .filter((char) => char.charCodeAt(0) >= 32)
    .join('')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .trim()
  return stem || 'table'
}
