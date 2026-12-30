import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { filesFromClipboard } from '../lib/clipboardFiles'
import { decidePanelDrop, type PanelFileTarget } from '../lib/panelFiles'
import { PanelToolContext } from './panelToolContext'

export function PanelToolProvider({ children }: { children: ReactNode }) {
  const [target, setTargetState] = useState<PanelFileTarget | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const addRef = useRef<((files: File[]) => void) | null>(null)
  const routeRef = useRef<((tool: 'images' | 'pdf' | 'data', files: File[], pdfMode?: 'render') => void) | null>(null)
  const targetRef = useRef(target)

  const setTarget = useCallback((next: PanelFileTarget | null) => {
    targetRef.current = next
    setTargetState(next)
  }, [])

  const registerAdd = useCallback((add: ((files: File[]) => void) | null) => {
    addRef.current = add
  }, [])

  const setRouteHandler = useCallback((handler: ((tool: 'images' | 'pdf' | 'data', files: File[], pdfMode?: 'render') => void) | null) => {
    routeRef.current = handler
  }, [])

  const deliver = useCallback((files: File[]) => {
    const decision = decidePanelDrop(files, targetRef.current)
    if (decision.action === 'append') {
      addRef.current?.(files)
      setMessage(null)
      return 'append'
    }
    if (decision.action === 'reject') {
      setMessage(decision.message)
      return 'reject'
    }
    setMessage(decision.message || null)
    routeRef.current?.(decision.route.tool, files, decision.route.pdfMode)
    return 'route'
  }, [])

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const files = filesFromClipboard(event.clipboardData)
      if (files.length === 0) return
      event.preventDefault()
      deliver(files)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [deliver])

  const value = useMemo(
    () => ({ target, setTarget, registerAdd, deliver, setRouteHandler, message, setMessage }),
    [deliver, message, registerAdd, setRouteHandler, setTarget, target],
  )

  return <PanelToolContext.Provider value={value}>{children}</PanelToolContext.Provider>
}
