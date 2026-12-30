import { useEffect } from 'react'

export function useAutoConvert(signature: string, enabled: boolean, convert: () => Promise<void>) {
  useEffect(() => {
    if (!enabled) return
    const timer = window.setTimeout(() => {
      void convert()
    }, 180)
    return () => window.clearTimeout(timer)
  }, [convert, enabled, signature])
}
