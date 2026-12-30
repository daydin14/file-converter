import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { exportEditedPdf, imagesToPdf, normalizeRotation } from './documents'
import { dpiToScale } from './compress'

const png = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  ),
  (char) => char.charCodeAt(0),
)

describe('PDF page operations', () => {
  it('reorders, rotates, and drops pages', async () => {
    const first = await imagesToPdf([{ bytes: png, kind: 'png' }], 'a4')
    const second = await imagesToPdf([{ bytes: png, kind: 'png' }], 'letter')
    const third = await imagesToPdf([{ bytes: png, kind: 'png' }], 'fit')
    const { PDFDocument: Loader } = await import('pdf-lib')
    const merged = await Loader.create()
    for (const part of [first, second, third]) {
      const source = await Loader.load(part)
      const [page] = await merged.copyPages(source, [0])
      if (page) merged.addPage(page)
    }
    const bytes = await merged.save()

    const edited = await exportEditedPdf(bytes, [
      { pageNumber: 3, rotation: 90 },
      { pageNumber: 1, rotation: 0 },
    ])
    const result = await PDFDocument.load(edited)
    expect(result.getPageCount()).toBe(2)
    expect(result.getPage(0).getRotation().angle).toBe(90)
    expect(result.getPage(1).getRotation().angle).toBe(0)
    expect(result.getPage(0).getWidth()).toBeCloseTo((await PDFDocument.load(third)).getPage(0).getWidth(), 1)
  })

  it('normalizes rotation to quarter turns', () => {
    expect(normalizeRotation(450)).toBe(90)
    expect(normalizeRotation(-90)).toBe(270)
    expect(dpiToScale(144)).toBe(2)
  })
})
