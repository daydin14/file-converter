import { createContext } from 'react'
import type { PanelFileTarget } from '../lib/panelFiles'

export interface PanelToolContextValue {
  target: PanelFileTarget | null
  setTarget: (target: PanelFileTarget | null) => void
  registerAdd: (add: ((files: File[]) => void) | null) => void
  deliver: (files: File[]) => 'append' | 'route' | 'reject'
  setRouteHandler: (handler: ((tool: 'images' | 'pdf' | 'data', files: File[], pdfMode?: 'render') => void) | null) => void
  message: string | null
  setMessage: (message: string | null) => void
}

export const PanelToolContext = createContext<PanelToolContextValue | null>(null)
