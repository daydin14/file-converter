import { useState } from 'react'
import { CompressPdfPanel } from './pdf/CompressPdfPanel'
import { EditPdfPanel } from './pdf/EditPdfPanel'
import { ImagesToPdfPanel } from './pdf/ImagesToPdfPanel'
import { MergePdfPanel } from './pdf/MergePdfPanel'
import { PdfToImagesPanel } from './pdf/PdfToImagesPanel'
import { SplitPdfPanel } from './pdf/SplitPdfPanel'
import { ToolHeader } from '../components/ToolHeader'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { defaultPdfMode } from '../lib/toolDefaults'

const modes = [
  { id: 'render', label: 'PDF to images' },
  { id: 'images', label: 'Images to PDF' },
  { id: 'merge', label: 'Merge' },
  { id: 'split', label: 'Split / extract' },
  { id: 'edit', label: 'Edit pages' },
  { id: 'compress', label: 'Compress PDF' },
] as const

export type PdfMode = (typeof modes)[number]['id']

const noFiles: File[] = []

export function PdfPage({
  compact = false,
  initialMode,
  initialFiles = noFiles,
}: {
  compact?: boolean
  initialMode?: PdfMode
  initialFiles?: File[]
}) {
  useDocumentTitle(compact ? "Dave's File Converter" : 'PDF · File Converter')
  const [mode, setMode] = useState<PdfMode>(initialMode ?? defaultPdfMode)
  const [files] = useState<File[]>(initialFiles)

  const pdfFiles = mode === 'images' ? [] : files

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-6'}`}>
      {compact ? null : (
        <ToolHeader
          eyebrow="PDF"
          title="Build, convert, merge, split, and compress."
          description="Everything stays in the tab. Password-protected PDFs are skipped. Pages are copied as they are; forms and attachments are not a focus of this tool."
        />
      )}
      <div role="tablist" aria-label="PDF tools" className="tabs tabs-box w-full flex-wrap">
        {modes.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`pdf-tab-${item.id}`}
            className={`tab ${mode === item.id ? 'tab-active' : ''}`}
            aria-selected={mode === item.id}
            aria-controls={`pdf-panel-${item.id}`}
            onClick={() => setMode(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <section
        role="tabpanel"
        id={`pdf-panel-${mode}`}
        aria-labelledby={`pdf-tab-${mode}`}
        className={compact ? '' : 'rounded-box border border-base-300 bg-base-100/70 p-4'}
      >
        {mode === 'images' ? <ImagesToPdfPanel compact={compact} /> : null}
        {mode === 'render' ? <PdfToImagesPanel compact={compact} initialFiles={pdfFiles} /> : null}
        {mode === 'merge' ? <MergePdfPanel compact={compact} initialFiles={pdfFiles} /> : null}
        {mode === 'split' ? <SplitPdfPanel compact={compact} initialFiles={pdfFiles} /> : null}
        {mode === 'edit' ? <EditPdfPanel compact={compact} initialFiles={pdfFiles} /> : null}
        {mode === 'compress' ? <CompressPdfPanel compact={compact} initialFiles={pdfFiles} /> : null}
      </section>
    </div>
  )
}
