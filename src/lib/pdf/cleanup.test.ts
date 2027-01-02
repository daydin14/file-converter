import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { cleanupPdf, keepSmaller } from './compress'

describe('lossless pdf cleanup', () => {
  it('drops unused objects, keeps pages, and keeps the title', async () => {
    const document = await PDFDocument.create()
    document.setTitle('Quarterly report')
    for (let index = 0; index < 3; index += 1) {
      document.addPage([300, 400]).drawText(`Page ${index + 1}`, { x: 20, y: 350 })
    }
    // An orphaned stream, like the leftovers an editor leaves behind after saving over a file.
    document.context.register(document.context.stream(new Uint8Array(60_000).fill(7)))
    const bloated = await document.save({ useObjectStreams: false })

    const cleaned = await cleanupPdf(bloated)
    expect(cleaned.length).toBeLessThan(bloated.length / 2)
    const reopened = await PDFDocument.load(cleaned)
    expect(reopened.getPageCount()).toBe(3)
    expect(reopened.getTitle()).toBe('Quarterly report')
  })

  it('keeps the original when the output is not smaller', () => {
    expect(keepSmaller(1000, 900)).toBe('output')
    expect(keepSmaller(1000, 1000)).toBe('original')
    expect(keepSmaller(1000, 1200)).toBe('original')
  })
})
