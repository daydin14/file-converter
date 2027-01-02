import { useEffect, useRef } from 'react'
import { fetchPendingImage, parsePendingImage, pendingImageKey } from '../lib/contextImage'
import { errorMessage } from '../lib/errors'

const handled = new Set<string>()

function extensionSession(): ChromeApi['storage'] | null {
  if (import.meta.env.VITE_EXTENSION !== 'true') return null
  const api = (globalThis as { chrome?: ChromeApi }).chrome
  return api?.storage?.session ? api.storage : null
}

// Picks up an image sent from the "Convert this image" context menu.
// The side panel also listens for new clicks while it stays open; the full app only checks when it loads.
export function usePendingImage(
  onImage: (file: File) => void,
  onError: (message: string) => void,
  listen: boolean,
): void {
  const callbacks = useRef({ onImage, onError })
  const mounted = useRef(false)
  useEffect(() => {
    callbacks.current = { onImage, onError }
  }, [onImage, onError])

  useEffect(() => {
    const storage = extensionSession()
    if (!storage) return
    mounted.current = true

    async function take(value: unknown) {
      const pending = parsePendingImage(value)
      if (!pending || handled.has(pending.id)) return
      handled.add(pending.id)
      await storage?.session.remove(pendingImageKey).catch(() => undefined)
      try {
        const file = await fetchPendingImage(pending)
        if (mounted.current) callbacks.current.onImage(file)
      } catch (error) {
        if (mounted.current) callbacks.current.onError(errorMessage(error, 'That image could not be opened.'))
      }
    }

    void storage.session
      .get(pendingImageKey)
      .then((stored) => take(stored[pendingImageKey]))
      .catch(() => undefined)
    const listener: ChromeStorageChangeListener = (changes, area) => {
      if (area === 'session' && changes[pendingImageKey]?.newValue) void take(changes[pendingImageKey].newValue)
    }
    if (listen) storage.onChanged.addListener(listener)
    return () => {
      mounted.current = false
      if (listen) storage.onChanged.removeListener(listener)
    }
  }, [listen])
}
