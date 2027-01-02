import { useEffect, useRef } from 'react'
import { parsePendingImage, parsePendingNotice, pendingImageKey, pendingNoticeKey } from '../lib/contextImage'
import { fetchPendingFile } from '../lib/contextFetch'
import { errorMessage } from '../lib/errors'

const handled = new Set<string>()

function extensionApi(): ChromeApi | null {
  if (import.meta.env.VITE_EXTENSION !== 'true') return null
  const api = (globalThis as { chrome?: ChromeApi }).chrome
  return api?.storage?.session ? api : null
}

// Picks up a file sent from the right-click menus ("Convert this image", "Convert this file",
// "PDF to images") and any message the background left for the user.
// The side panel also listens for new clicks while it stays open; the full app only checks when it loads.
export function usePendingImage(
  onFile: (file: File) => void,
  onError: (message: string) => void,
  listen: boolean,
): void {
  const callbacks = useRef({ onFile, onError })
  const mounted = useRef(false)
  useEffect(() => {
    callbacks.current = { onFile, onError }
  }, [onFile, onError])

  useEffect(() => {
    const api = extensionApi()
    if (!api) return
    const storage = api.storage
    mounted.current = true

    async function takeFile(value: unknown) {
      const pending = parsePendingImage(value)
      if (!pending || handled.has(pending.id)) return
      handled.add(pending.id)
      await storage.session.remove(pendingImageKey).catch(() => undefined)
      try {
        const file = await fetchPendingFile(pending)
        if (mounted.current) callbacks.current.onFile(file)
      } catch (error) {
        if (mounted.current) callbacks.current.onError(errorMessage(error, 'That file could not be opened.'))
      }
    }

    async function takeNotice(value: unknown) {
      const notice = parsePendingNotice(value)
      if (!notice || handled.has(notice.id)) return
      handled.add(notice.id)
      await storage.session.remove(pendingNoticeKey).catch(() => undefined)
      await api?.action.setBadgeText({ text: '' }).catch(() => undefined)
      if (mounted.current) callbacks.current.onError(notice.message)
    }

    void storage.session
      .get([pendingImageKey, pendingNoticeKey])
      .then((stored) => Promise.all([takeFile(stored[pendingImageKey]), takeNotice(stored[pendingNoticeKey])]))
      .catch(() => undefined)
    const listener: ChromeStorageChangeListener = (changes, area) => {
      if (area !== 'session') return
      if (changes[pendingImageKey]?.newValue) void takeFile(changes[pendingImageKey].newValue)
      if (changes[pendingNoticeKey]?.newValue) void takeNotice(changes[pendingNoticeKey].newValue)
    }
    if (listen) storage.onChanged.addListener(listener)
    return () => {
      mounted.current = false
      if (listen) storage.onChanged.removeListener(listener)
    }
  }, [listen])
}
