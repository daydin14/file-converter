import { useEffect, useRef } from 'react'

export function useAutoConvert(signature: string, enabled: boolean, convert: () => Promise<void>) {
  const convertRef = useRef(convert)

  useEffect(() => {
    convertRef.current = convert
  }, [convert])

  useEffect(() => {
    if (!enabled) return
    const timer = window.setTimeout(() => {
      void convertRef.current()
    }, 180)
    return () => window.clearTimeout(timer)
  }, [enabled, signature])
}
