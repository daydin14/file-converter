import { formatFromName, isAcceptedDataName } from './data/convert'
import { isAcceptedImageName } from './image/convert'

export type RoutedTool = 'images' | 'pdf' | 'data'

export interface RoutableFile {
  name: string
  type?: string
}

export type RouteResult =
  | { ok: true; tool: RoutedTool; pdfMode?: 'render' }
  | { ok: false; message: string }

export function fileKind(file: RoutableFile): RoutedTool | 'unknown' {
  const name = file.name.toLowerCase()
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf'
  if (isAcceptedDataName(file.name) || formatFromName(file.name)) return 'data'
  if (isAcceptedImageName(file.name, file.type ?? '')) return 'images'
  return 'unknown'
}

export function routeDroppedFiles(files: RoutableFile[]): RouteResult {
  if (files.length === 0) {
    return { ok: false, message: 'No files were found in that drop.' }
  }

  const kinds = new Set(files.map((file) => fileKind(file)))
  if (kinds.has('unknown')) {
    const unknown = files.find((file) => fileKind(file) === 'unknown')
    return {
      ok: false,
      message: `${unknown?.name || 'That file'} isn't a supported image, PDF, or data file.`,
    }
  }
  if (kinds.size > 1) {
    return {
      ok: false,
      message: 'Drop one kind of file at a time: images, PDFs, or data files.',
    }
  }

  const tool = [...kinds][0]
  if (tool === 'pdf') return { ok: true, tool, pdfMode: 'render' }
  if (tool === 'images' || tool === 'data') return { ok: true, tool }
  return { ok: false, message: 'Those files could not be routed to a tool.' }
}
