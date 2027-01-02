import { fileKind, routeDroppedFiles, type RouteResult, type RoutableFile } from './routeFiles'
import type { PdfMode } from '../pages/PdfPage'
import { defaultPdfMode } from './toolDefaults'

export type PanelToolId = 'images' | 'pdf' | 'data'

export interface PanelFileTarget {
  tool: PanelToolId
  pdfMode?: PdfMode
  accept: string
  multiple: boolean
  hint: string
  kind: 'images' | 'pdf' | 'data'
}

const pdfAccept = '.pdf,application/pdf'

export function panelTargetFor(tool: PanelToolId, pdfMode: PdfMode = defaultPdfMode): PanelFileTarget {
  if (tool === 'images') {
    return {
      tool,
      accept:
        '.png,.jpg,.jpeg,.webp,.gif,.bmp,.ico,.avif,.heic,.heif,image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,image/heic,image/heif,image/x-icon,image/vnd.microsoft.icon',
      multiple: true,
      hint: 'Add images',
      kind: 'images',
    }
  }
  if (tool === 'data') {
    return {
      tool,
      accept: '.csv,.json,.xml,.yaml,.yml,.xlsx,text/csv,application/json,application/xml,text/xml,text/yaml,application/yaml',
      multiple: true,
      hint: 'Add data files',
      kind: 'data',
    }
  }
  if (pdfMode === 'images') {
    return {
      tool,
      pdfMode,
      accept:
        '.png,.jpg,.jpeg,.webp,.gif,.bmp,.ico,.avif,.heic,.heif,image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif,image/heic,image/heif',
      multiple: true,
      hint: 'Add images to the PDF',
      kind: 'images',
    }
  }
  const hints: Record<Exclude<PdfMode, 'images'>, string> = {
    render: 'Add PDFs to convert',
    merge: 'Add PDFs to merge',
    split: 'Add PDFs to split or extract',
    edit: 'Add a PDF to edit',
    compress: 'Add PDFs to compress',
  }
  return {
    tool,
    pdfMode,
    accept: pdfAccept,
    multiple: pdfMode !== 'edit',
    hint: hints[pdfMode],
    kind: 'pdf',
  }
}

export function filesFitTarget(files: RoutableFile[], target: PanelFileTarget): boolean {
  return files.length > 0 && files.every((file) => fileKind(file) === target.kind)
}

export type PanelDropDecision =
  | { action: 'append' }
  | { action: 'route'; route: Extract<RouteResult, { ok: true }>; message: string }
  | { action: 'reject'; message: string }

export function decidePanelDrop(files: RoutableFile[], target: PanelFileTarget | null): PanelDropDecision {
  if (target && filesFitTarget(files, target)) return { action: 'append' }
  const route = routeDroppedFiles(files)
  if (!route.ok) return { action: 'reject', message: route.message }
  if (!target) return { action: 'route', route, message: '' }
  const label = target.pdfMode === 'merge' ? 'Merge' : target.hint.replace(/^Add /, '')
  return {
    action: 'route',
    route,
    message: `Those files do not match ${label}. Opening the matching tool.`,
  }
}
