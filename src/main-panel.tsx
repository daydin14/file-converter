import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { PanelApp } from './extension/PanelApp'
import './index.css'

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root is missing.')
}

createRoot(rootElement).render(
  <StrictMode>
    <PanelApp />
  </StrictMode>,
)
