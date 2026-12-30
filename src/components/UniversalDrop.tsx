import { useState } from 'react'
import { DropZone } from './DropZone'
import { Notice } from './Notice'
import { usePanelTool } from '../extension/usePanelTool'
import { routeDroppedFiles } from '../lib/routeFiles'

const accept =
  '.png,.jpg,.jpeg,.webp,.gif,.bmp,.ico,.avif,.heic,.heif,.pdf,.csv,.json,.xml,.yaml,.yml,.xlsx,image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,application/pdf,text/csv,application/json'

export function UniversalDrop({
  compact = false,
  onRoute,
}: {
  compact?: boolean
  onRoute: (tool: 'images' | 'pdf' | 'data', files: File[], pdfMode?: 'render') => void
}) {
  const panel = usePanelTool()
  const [message, setMessage] = useState<string | null>(null)

  function handle(files: File[]) {
    if (panel) {
      panel.deliver(files)
      return
    }
    const route = routeDroppedFiles(files)
    if (!route.ok) {
      setMessage(route.message)
      return
    }
    setMessage(null)
    onRoute(route.tool, files, route.pdfMode)
  }

  const hint = panel?.target?.hint ?? 'Images, including HEIC and HEIF as input, PDFs, CSV, JSON, XML, YAML, and XLSX. One kind at a time.'
  const title = panel?.target ? panel.target.hint : 'Drop any supported file, or browse'

  return (
    <div className="flex flex-col gap-2">
      <DropZone
        compact={compact}
        accept={panel?.target?.accept ?? accept}
        title={title}
        hint={panel?.target ? 'Drop, browse, or paste. Files are added to this tool.' : hint}
        onFiles={(list) => handle([...list])}
      />
      <Notice message={panel ? panel.message : message} />
    </div>
  )
}
