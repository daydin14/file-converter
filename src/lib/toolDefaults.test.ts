import { describe, expect, it } from 'vitest'
import { clearSettings, readSettings, writeSettings, type SettingsStore } from './settings'
import { panelTargetFor } from './panelFiles'
import { defaultPdfMode, imageDefaults, imagesToPdfDefaults } from './toolDefaults'

function memoryStore(): SettingsStore {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value)
    },
    removeItem: (key) => {
      values.delete(key)
    },
  }
}

describe('tool defaults', () => {
  it('opens the PDF tool on PDF to images', () => {
    expect(defaultPdfMode).toBe('render')
    const target = panelTargetFor('pdf')
    expect(target.pdfMode).toBe('render')
    expect(target.kind).toBe('pdf')
    expect(target.hint).toBe('Add PDFs to convert')
  })

  it('uses JPG and US Letter when nothing is saved', () => {
    const store = memoryStore()
    expect(imageDefaults.format).toBe('jpeg')
    expect(imagesToPdfDefaults.pageSize).toBe('letter')
    expect(readSettings('images', imageDefaults, store).format).toBe('jpeg')
    expect(readSettings('pdf-images', imagesToPdfDefaults, store).pageSize).toBe('letter')
  })

  it('keeps a saved format and page size', () => {
    const store = memoryStore()
    writeSettings('images', { ...imageDefaults, format: 'webp' }, store)
    writeSettings('pdf-images', { ...imagesToPdfDefaults, pageSize: 'a4' }, store)
    expect(readSettings('images', imageDefaults, store).format).toBe('webp')
    expect(readSettings('pdf-images', imagesToPdfDefaults, store).pageSize).toBe('a4')
  })

  it('returns JPG and US Letter after reset', () => {
    const store = memoryStore()
    writeSettings('images', { ...imageDefaults, format: 'png' }, store)
    writeSettings('pdf-images', { ...imagesToPdfDefaults, pageSize: 'fit' }, store)
    clearSettings('images', store)
    clearSettings('pdf-images', store)
    expect(readSettings('images', imageDefaults, store).format).toBe('jpeg')
    expect(readSettings('pdf-images', imagesToPdfDefaults, store).pageSize).toBe('letter')
  })
})
