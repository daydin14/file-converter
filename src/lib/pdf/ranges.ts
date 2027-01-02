import { ConversionError } from '../errors'
import { LIMITS } from '../limits'

function parseRangePiece(piece: string, pageCount: number): [number, number] {
  const range = /^(\d+)\s*-\s*(\d+)?$/.exec(piece)
  const single = /^(\d+)$/.exec(piece)
  let start: number
  let end: number
  if (range?.[1]) {
    start = Number(range[1])
    end = range[2] === undefined ? pageCount : Number(range[2])
  } else if (single?.[1]) {
    start = Number(single[1])
    end = start
  } else {
    throw new ConversionError(`"${piece}" is not a page or range. Use numbers like 1-3, 5.`)
  }
  if (start < 1 || end < start || start > pageCount || end > pageCount) {
    const label = pageCount === 1 ? 'page' : 'pages'
    throw new ConversionError(`"${piece}" is outside this PDF. It has ${pageCount} ${label}.`)
  }
  return [start, end]
}

// Each comma-separated part becomes its own file: "1-3, 4-6, 7-" makes three PDFs.
export function parsePageGroups(input: string, pageCount: number): number[][] {
  const trimmed = input.trim()
  if (!trimmed) throw new ConversionError('Enter the ranges you want, such as 1-3, 4-6, 7-.')
  if (pageCount < 1) throw new ConversionError('This PDF has no pages.')
  const groups: number[][] = []
  for (const part of trimmed.split(',')) {
    const piece = part.trim()
    if (!piece) continue
    const [start, end] = parseRangePiece(piece, pageCount)
    groups.push(Array.from({ length: end - start + 1 }, (_, index) => start + index))
  }
  if (groups.length === 0) throw new ConversionError('Enter at least one range.')
  if (groups.length > LIMITS.maxPdfPages) throw new ConversionError(`Make up to ${LIMITS.maxPdfPages} files at a time.`)
  return groups
}

// Splits the whole document into files of a fixed size: 10 pages every 4 makes 1-4, 5-8, 9-10.
export function chunkPageGroups(pageCount: number, size: number): number[][] {
  if (pageCount < 1) throw new ConversionError('This PDF has no pages.')
  if (!Number.isInteger(size) || size < 1) throw new ConversionError('Enter how many pages go in each file, such as 2.')
  const groups: number[][] = []
  for (let start = 1; start <= pageCount; start += size) {
    const end = Math.min(pageCount, start + size - 1)
    groups.push(Array.from({ length: end - start + 1 }, (_, index) => start + index))
  }
  if (groups.length > LIMITS.maxPdfPages) {
    throw new ConversionError(`That would make ${groups.length} files. Use a larger number so there are ${LIMITS.maxPdfPages} or fewer.`)
  }
  return groups
}

export function groupFileName(stem: string, group: number[]): string {
  const first = group[0] ?? 1
  const last = group[group.length - 1] ?? first
  return first === last ? `${stem}-page-${first}.pdf` : `${stem}-pages-${first}-${last}.pdf`
}

export function parsePageSelection(input: string, pageCount: number): number[] {
  const trimmed = input.trim()
  if (!trimmed) {
    throw new ConversionError('Enter the pages you want, such as 1-3, 5.')
  }
  if (pageCount < 1) throw new ConversionError('This PDF has no pages.')

  const pages: number[] = []
  const seen = new Set<number>()
  for (const part of trimmed.split(',')) {
    const piece = part.trim()
    if (!piece) continue
    const [start, end] = parseRangePiece(piece, pageCount)
    for (let page = start; page <= end; page += 1) {
      if (!seen.has(page)) {
        seen.add(page)
        pages.push(page)
      }
    }
  }

  if (pages.length === 0) throw new ConversionError('Enter at least one page.')
  if (pages.length > LIMITS.maxPdfPages) {
    throw new ConversionError(`Select up to ${LIMITS.maxPdfPages} pages at a time.`)
  }
  return pages
}
