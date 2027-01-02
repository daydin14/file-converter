import { useCallback, useEffect, useRef, useState } from 'react'
import {
  parseSavedPresets,
  pickPresetSettings,
  presetBackend,
  removePreset,
  savedPresetsKey,
  upsertPreset,
  type SavedPreset,
} from '../lib/savedPresets'

export function useSavedPresets<T extends object>(tool: string, defaults: T, fields: readonly (keyof T)[]) {
  const [presets, setPresets] = useState<SavedPreset<T>[]>([])
  const latest = useRef(presets)
  const key = savedPresetsKey(tool)
  const fieldsKey = fields.join('|')

  useEffect(() => {
    latest.current = presets
  }, [presets])

  useEffect(() => {
    const backend = presetBackend()
    if (!backend) return
    let active = true
    void backend
      .read(key)
      .then((value) => {
        if (active) setPresets(parseSavedPresets(value, defaults, fields))
      })
      .catch(() => undefined)
    const unsubscribe = backend.subscribe?.(key, (value) => {
      if (active) setPresets(parseSavedPresets(value, defaults, fields))
    })
    return () => {
      active = false
      unsubscribe?.()
    }
    // fieldsKey stands in for the fields array, which callers usually pass inline.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fieldsKey])

  const persist = useCallback(
    async (next: SavedPreset<T>[]) => {
      setPresets(next)
      latest.current = next
      await presetBackend()?.write(key, next)
    },
    [key],
  )

  const save = useCallback(
    async (name: string, settings: T): Promise<{ ok: boolean; message: string }> => {
      const result = upsertPreset(latest.current, name, pickPresetSettings(settings, fields))
      if (!result.ok) return { ok: false, message: result.message }
      try {
        await persist(result.presets)
      } catch {
        return { ok: false, message: 'The preset could not be saved. Storage may be full or turned off.' }
      }
      return { ok: true, message: result.replaced ? `Updated “${result.name}”.` : `Saved “${result.name}”.` }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [persist, fieldsKey],
  )

  const remove = useCallback(
    async (name: string) => {
      try {
        await persist(removePreset(latest.current, name))
      } catch {
        // Keep the in-memory list when storage is unavailable.
      }
    },
    [persist],
  )

  return { presets, save, remove }
}
