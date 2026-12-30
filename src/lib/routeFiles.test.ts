import { describe, expect, it } from 'vitest'
import { routeDroppedFiles } from './routeFiles'

describe('routeDroppedFiles', () => {
  it('routes images, PDFs, and data files to the matching tool', () => {
    expect(routeDroppedFiles([{ name: 'photo.png', type: 'image/png' }])).toEqual({ ok: true, tool: 'images' })
    expect(routeDroppedFiles([{ name: 'photo.heic', type: 'image/heic' }])).toEqual({ ok: true, tool: 'images' })
    expect(routeDroppedFiles([{ name: 'notes.pdf', type: 'application/pdf' }])).toEqual({
      ok: true,
      tool: 'pdf',
      pdfMode: 'render',
    })
    expect(routeDroppedFiles([{ name: 'rows.csv', type: 'text/csv' }])).toEqual({ ok: true, tool: 'data' })
  })

  it('rejects a mixed drop with a clear message', () => {
    const result = routeDroppedFiles([
      { name: 'photo.png', type: 'image/png' },
      { name: 'notes.pdf', type: 'application/pdf' },
    ])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toContain('one kind of file')
  })

  it('rejects an unsupported file', () => {
    const result = routeDroppedFiles([{ name: 'clip.mp4', type: 'video/mp4' }])
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.message).toContain('clip.mp4')
  })
})
