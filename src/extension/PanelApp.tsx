import { useCallback, useEffect, useState } from 'react'
import { FiExternalLink, FiMoon, FiSettings, FiSun } from 'react-icons/fi'
import { Notice } from '../components/Notice'
import { SettingsView } from '../components/SettingsView'
import { UniversalDrop } from '../components/UniversalDrop'
import { useTheme } from '../hooks/useTheme'
import { shortcutById, shortcutKeys } from '../lib/shortcuts'
import type { PdfMode } from '../pages/PdfPage'
import { DataTool } from './DataTool'
import { ImageTool } from './ImageTool'
import { PanelToolProvider } from './PanelToolProvider'
import { usePanelTool } from './usePanelTool'
import { usePendingImage } from './usePendingImage'
import { routeDroppedFiles } from '../lib/routeFiles'
import { PdfTool } from './PdfTool'

const tools = [
  { id: 'images', label: 'Images' },
  { id: 'pdf', label: 'PDF' },
  { id: 'data', label: 'Data' },
] as const

type ToolId = (typeof tools)[number]['id']

export function PanelApp() {
  const { theme, toggle } = useTheme()
  const [tool, setTool] = useState<ToolId>('images')
  const [pdfMode, setPdfMode] = useState<PdfMode | undefined>()
  const [pdfFiles, setPdfFiles] = useState<File[]>([])
  const [routeKey, setRouteKey] = useState(0)
  const [toolFiles, setToolFiles] = useState<File[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [contextMessage, setContextMessage] = useState<string | null>(null)

  const openRoute = useCallback((next: ToolId, files: File[], mode?: 'render') => {
    setPdfMode(next === 'pdf' ? (mode ?? 'render') : undefined)
    setPdfFiles(next === 'pdf' ? files : [])
    setToolFiles(files)
    setTool(next)
    setRouteKey((value) => value + 1)
  }, [])

  const openContextImage = useCallback(
    (file: File) => {
      setSettingsOpen(false)
      const route = routeDroppedFiles([file])
      if (!route.ok) {
        setTool('images')
        setContextMessage(route.message)
        return
      }
      setContextMessage(null)
      openRoute(route.tool, [file], route.pdfMode)
    },
    [openRoute],
  )
  const contextImageFailed = useCallback((message: string) => {
    setSettingsOpen(false)
    setContextMessage(message)
  }, [])
  usePendingImage(openContextImage, contextImageFailed, true)

  return (
    <PanelToolProvider>
    <div className="flex min-h-screen flex-col bg-base-200">
      <header className="sticky top-0 z-10 border-b border-base-300 bg-base-100/95 px-3 py-2 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-base-content/75">Files stay on this device.</p>
          <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-pressed={settingsOpen}
            aria-label={settingsOpen ? 'Close settings' : 'Settings'}
            onClick={() => setSettingsOpen((open) => !open)}
          >
            <FiSettings aria-hidden="true" className="size-4" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-square"
            aria-pressed={theme === 'ink'}
            aria-label={theme === 'ink' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={toggle}
          >
            {theme === 'ink' ? <FiSun aria-hidden="true" className="size-4" /> : <FiMoon aria-hidden="true" className="size-4" />}
          </button>
          </div>
        </div>
        {settingsOpen ? null : (
        <div role="tablist" aria-label="Converter tools" className="tabs tabs-box mt-2 w-full">
          {tools.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className={`tab flex-1 ${tool === item.id ? 'tab-active' : ''}`}
              aria-selected={tool === item.id}
              onClick={() => {
                setContextMessage(null)
                setPdfMode(undefined)
                setPdfFiles([])
                setToolFiles([])
                setTool(item.id)
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        )}
      </header>

      <main className="flex min-w-0 flex-1 flex-col gap-3 px-3 py-3">
        {settingsOpen ? (
          <SettingsView compact />
        ) : (
          <>
        <Notice message={contextMessage} />
        <PanelRoutes
          tool={tool}
          pdfMode={pdfMode}
          pdfFiles={pdfFiles}
          toolFiles={toolFiles}
          routeKey={routeKey}
          onRoute={openRoute}
        />
          </>
        )}
      </main>

      <footer className="border-t border-base-300 bg-base-100 px-3 py-2">
        <p className="mb-2 text-xs leading-5 text-base-content/70">
          Shortcut: {shortcutKeys(shortcutById('open-side-panel'), false).join('+')} opens this panel. Change it at chrome://extensions/shortcuts.
        </p>
        <button type="button" className="btn btn-ghost btn-sm w-full" onClick={openFullApp}>
          Open full app
          <FiExternalLink aria-hidden="true" />
        </button>
        <p className="mt-2 text-center text-[11px] leading-4 text-base-content/60">
          Icons by{' '}
          <a
            className="link link-hover"
            href="https://www.flaticon.com/authors/kerismaker"
            target="_blank"
            rel="noopener noreferrer"
          >
            kerismaker
          </a>{' '}
          from{' '}
          <a
            className="link link-hover"
            href="https://www.flaticon.com/free-icon/convert_7515562"
            target="_blank"
            rel="noopener noreferrer"
          >
            Flaticon
          </a>
        </p>
      </footer>
    </div>
    </PanelToolProvider>
  )
}

function PanelRoutes({
  tool,
  pdfMode,
  pdfFiles,
  toolFiles,
  routeKey,
  onRoute,
}: {
  tool: ToolId
  pdfMode: PdfMode | undefined
  pdfFiles: File[]
  toolFiles: File[]
  routeKey: number
  onRoute: (next: ToolId, files: File[], mode?: 'render') => void
}) {
  const panel = usePanelTool()
  const setRouteHandler = panel?.setRouteHandler
  useEffect(() => {
    setRouteHandler?.(onRoute)
    return () => setRouteHandler?.(null)
  }, [onRoute, setRouteHandler])

  return (
    <>
      <UniversalDrop compact onRoute={(next, files, mode) => onRoute(next, files, mode)} />
      {tool === 'images' ? <ImageTool key={`images-${routeKey}`} files={toolFiles} /> : null}
      {tool === 'pdf' ? <PdfTool key={`pdf-${routeKey}`} mode={pdfMode} files={pdfFiles} /> : null}
      {tool === 'data' ? <DataTool key={`data-${routeKey}`} files={toolFiles} /> : null}
    </>
  )
}

function openFullApp() {
  void chrome.tabs.create({ url: chrome.runtime.getURL('extension.html') })
}
