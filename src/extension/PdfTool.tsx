import { PdfPage, type PdfMode } from '../pages/PdfPage'

export function PdfTool({ mode, files = [] }: { mode?: PdfMode; files?: File[] }) {
  return <PdfPage compact initialMode={mode} initialFiles={files} />
}
