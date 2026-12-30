import { useState } from 'react'
import { FiExternalLink, FiMoon, FiSun } from 'react-icons/fi'
import { useTheme } from '../hooks/useTheme'
import { DataTool } from './DataTool'
import { ImageTool } from './ImageTool'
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

  return (
    <div className="flex min-h-screen flex-col bg-base-200">
      <header className="sticky top-0 z-10 border-b border-base-300 bg-base-100/95 px-3 py-2 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-base-content/75">Files stay on this device.</p>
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
        <div role="tablist" aria-label="Converter tools" className="tabs tabs-box mt-2 w-full">
          {tools.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className={`tab flex-1 ${tool === item.id ? 'tab-active' : ''}`}
              aria-selected={tool === item.id}
              onClick={() => setTool(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-3 px-3 py-3">
        {tool === 'images' ? <ImageTool /> : null}
        {tool === 'pdf' ? <PdfTool /> : null}
        {tool === 'data' ? <DataTool /> : null}
      </main>

      <footer className="border-t border-base-300 bg-base-100 px-3 py-2">
        <button type="button" className="btn btn-ghost btn-sm w-full" onClick={openFullApp}>
          Open full app
          <FiExternalLink aria-hidden="true" />
        </button>
      </footer>
    </div>
  )
}

function openFullApp() {
  void chrome.tabs.create({ url: chrome.runtime.getURL('extension.html') })
}
