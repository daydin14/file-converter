import { useCallback, useContext, useEffect } from 'react'
import { panelTargetFor, type PanelFileTarget, type PanelToolId } from '../lib/panelFiles'
import type { PdfMode } from '../pages/PdfPage'
import { PanelToolContext } from './panelToolContext'

export function usePanelTool() {
  return useContext(PanelToolContext)
}

export function usePanelQueueAdd(
  addFiles: (files: File[] | FileList) => void,
  tool: PanelToolId,
  pdfMode?: PdfMode,
  enabled = true,
) {
  const target = panelTargetFor(tool, pdfMode)
  const panel = usePanelTool()
  const add = useCallback((files: File[]) => addFiles(files), [addFiles])
  useRegisterPanelQueue(add, target, enabled)
  if (!enabled || !panel) return undefined
  return {
    accept: target.accept,
    multiple: target.multiple,
    hint: target.hint,
    onFiles: add,
  }
}

function useRegisterPanelQueue(addFiles: (files: File[]) => void, target: PanelFileTarget, enabled: boolean) {
  const panel = usePanelTool()
  const setTarget = panel?.setTarget
  const registerAdd = panel?.registerAdd
  const targetKey = `${target.tool}:${target.pdfMode ?? ''}:${target.hint}`
  useEffect(() => {
    if (!enabled || !setTarget || !registerAdd) return
    setTarget(target)
    registerAdd(addFiles)
    return () => {
      registerAdd(null)
    }
    // targetKey stands in for the target fields that change between tools and PDF modes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addFiles, enabled, registerAdd, setTarget, targetKey])
}
