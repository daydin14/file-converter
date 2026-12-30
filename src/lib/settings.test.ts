import { describe, expect, it } from 'vitest'
import { clearSettings, readSettings, writeSettings, type SettingsStore } from './settings'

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

describe('settings persistence', () => {
  it('restores saved options and falls back to defaults', () => {
    const store = memoryStore()
    const defaults = { format: 'jpeg', quality: 0.85 }
    expect(readSettings('images', defaults, store)).toEqual(defaults)
    writeSettings('images', { format: 'png', quality: 0.7 }, store)
    expect(readSettings('images', defaults, store)).toEqual({ format: 'png', quality: 0.7 })
  })

  it('clears saved options on reset', () => {
    const store = memoryStore()
    writeSettings('data', { target: 'csv' }, store)
    clearSettings('data', store)
    expect(readSettings('data', { target: 'json' }, store)).toEqual({ target: 'json' })
  })
})
