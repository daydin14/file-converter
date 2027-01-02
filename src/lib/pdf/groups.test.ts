import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { splitPdfGroups } from './documents'
import { chunkPageGroups, groupFileName, parsePageGroups, parsePageSelection } from './ranges'

async function blankPdf(pages: number): Promise<Uint8Array> {
  const document = await PDFDocument.create()
  for (let index = 0; index < pages; index += 1) document.addPage([200 + index, 200])
  return document.save()
}

describe('pdf split groups', () => {
  it('turns each range into its own group', () => {
    expect(parsePageGroups('1-3, 4-5, 7-', 8)).toEqual([[1, 2, 3], [4, 5], [7, 8]])
    expect(parsePageGroups('2', 3)).toEqual([[2]])
  })

  it('explains bad group input', () => {
    expect(() => parsePageGroups('', 3)).toThrow(/ranges/)
    expect(() => parsePageGroups('1-9', 3)).toThrow(/outside/)
    expect(() => parsePageGroups('a-b', 3)).toThrow(/not a page/)
  })

  it('chunks a document every N pages', () => {
    expect(chunkPageGroups(10, 4)).toEqual([[1, 2, 3, 4], [5, 6, 7, 8], [9, 10]])
    expect(chunkPageGroups(2, 5)).toEqual([[1, 2]])
    expect(() => chunkPageGroups(10, 0)).toThrow(/how many pages/)
    expect(() => chunkPageGroups(10, 1.5)).toThrow(/how many pages/)
    expect(() => chunkPageGroups(200, 1)).toThrow(/200 files/)
  })

  it('names group files by their page span', () => {
    expect(groupFileName('report', [4])).toBe('report-page-4.pdf')
    expect(groupFileName('report', [1, 2, 3])).toBe('report-pages-1-3.pdf')
  })

  it('still parses selections the same way', () => {
    expect(parsePageSelection('1-2, 2, 4-', 5)).toEqual([1, 2, 4, 5])
  })

  it('writes one PDF per group with the right pages', async () => {
    const source = await blankPdf(5)
    const parts = await splitPdfGroups(source, [[1, 2], [3, 4, 5]])
    expect(parts).toHaveLength(2)
    const second = await PDFDocument.load(parts[1]!)
    expect(second.getPageCount()).toBe(3)
    expect(Math.round(second.getPage(0).getWidth())).toBe(202)
    await expect(splitPdfGroups(source, [[6]])).rejects.toThrow(/not in this PDF/)
  })
})
