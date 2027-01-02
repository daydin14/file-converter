import { describe, expect, it } from 'vitest'
import { compressMaxEdge, isPdfUrl, isQuickAction, quickConvertOptions } from './quickConvert'

describe('quick convert', () => {
  it('maps each menu action to conversion settings', () => {
    expect(quickConvertOptions('png', 'image/webp').format).toBe('png')
    expect(quickConvertOptions('jpg', 'image/png')).toMatchObject({ format: 'jpeg', quality: 0.9 })
    expect(quickConvertOptions('webp', 'image/png')).toMatchObject({ format: 'webp', quality: 0.85 })
  })

  it('compresses JPEGs as JPEG and everything else as WebP, capped in size', () => {
    expect(quickConvertOptions('compress', 'image/jpeg')).toMatchObject({
      format: 'jpeg',
      quality: 0.7,
      maxWidth: compressMaxEdge,
      maxHeight: compressMaxEdge,
      removeExif: true,
    })
    expect(quickConvertOptions('compress', 'image/png').format).toBe('webp')
  })

  it('recognizes quick actions', () => {
    expect(isQuickAction('webp')).toBe(true)
    expect(isQuickAction('gif')).toBe(false)
    expect(isQuickAction(undefined)).toBe(false)
  })

  it('recognizes PDF addresses', () => {
    expect(isPdfUrl('https://example.com/a/report.PDF?download=1#page=2')).toBe(true)
    expect(isPdfUrl('file:///C:/Users/me/doc.pdf')).toBe(true)
    expect(isPdfUrl('https://example.com/pdf')).toBe(false)
    expect(isPdfUrl('chrome://settings/a.pdf')).toBe(false)
    expect(isPdfUrl(undefined)).toBe(false)
    expect(isPdfUrl('not a url')).toBe(false)
  })
})
