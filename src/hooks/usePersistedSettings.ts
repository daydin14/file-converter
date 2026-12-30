import { useCallback, useState } from 'react'
import { clearSettings, readSettings, writeSettings } from '../lib/settings'

export function usePersistedSettings<T extends object>(tool: string, defaults: T) {
  const [settings, setSettings] = useState(() => readSettings(tool, defaults))

  const update = useCallback(
    (patch: Partial<T>) => {
      setSettings((current) => {
        const next = { ...current, ...patch }
        writeSettings(tool, next)
        return next
      })
    },
    [tool],
  )

  const reset = useCallback(() => {
    clearSettings(tool)
    setSettings({ ...defaults })
  }, [defaults, tool])

  return { settings, update, reset }
}
