import { useCallback, useState } from 'react'
import { FiArrowRight, FiFileText, FiImage, FiTable } from 'react-icons/fi'
import { Link, useNavigate } from 'react-router'
import type { IconType } from 'react-icons'
import { ExtensionPromo } from '../components/ExtensionPromo'
import { PrivacyNote } from '../components/PrivacyNote'
import { Notice } from '../components/Notice'
import { UniversalDrop } from '../components/UniversalDrop'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { usePasteFiles } from '../hooks/usePasteFiles'
import { routeDroppedFiles } from '../lib/routeFiles'

const tools: {
  to: string
  title: string
  text: string
  icon: IconType
  convertsFrom: string[]
  savesAs: string[]
}[] = [
  {
    to: '/images',
    title: 'Images',
    text: 'Change format, resize, and set compression. GIF is read as a still image. HEIC and HEIF can be opened, then saved as another format.',
    icon: FiImage,
    convertsFrom: ['PNG', 'JPG', 'WebP', 'AVIF', 'GIF', 'HEIC/HEIF', 'BMP', 'ICO'],
    savesAs: ['PNG', 'JPG', 'WebP', 'AVIF (browser-dependent)', 'BMP', 'ICO'],
  },
  {
    to: '/pdf',
    title: 'PDFs',
    text: 'Turn images into a PDF, save PDF pages as pictures, merge files, or extract pages.',
    icon: FiFileText,
    convertsFrom: ['PDF', 'PNG', 'JPG', 'WebP', 'GIF', 'AVIF', 'HEIC/HEIF', 'BMP', 'ICO'],
    savesAs: ['PDF', 'PNG', 'JPG'],
  },
  {
    to: '/data',
    title: 'Data',
    text: 'Move rows between spreadsheets and text formats, with a preview before you download.',
    icon: FiTable,
    convertsFrom: ['CSV', 'JSON', 'XML', 'YAML', 'XLSX'],
    savesAs: ['CSV', 'JSON', 'XML', 'YAML', 'XLSX'],
  },
]

function FormatRow({ label, formats }: { label: string; formats: string[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">{label}</p>
      <ul className="flex flex-wrap gap-1.5" aria-label={label}>
        {formats.map((format) => (
          <li key={format} className="badge badge-outline">
            {format}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function HomePage() {
  useDocumentTitle("Dave's File Converter")
  const navigate = useNavigate()
  const [pasteMessage, setPasteMessage] = useState<string | null>(null)

  const routeFiles = useCallback(
    (files: File[]) => {
      const route = routeDroppedFiles(files)
      if (!route.ok) {
        setPasteMessage(route.message)
        return
      }
      setPasteMessage(null)
      void navigate(route.tool === 'images' ? '/images' : route.tool === 'pdf' ? '/pdf' : '/data', {
        state: { files, pdfMode: route.pdfMode },
      })
    },
    [navigate],
  )
  usePasteFiles(routeFiles)

  return (
    <div className="flex flex-col gap-10">
      <Notice message={pasteMessage} />

      <section className="hero rounded-box bg-base-200">
        <div className="hero-content w-full px-4 py-10 text-center sm:py-14">
          <div className="flex w-full max-w-3xl flex-col items-center">
            <p className="text-sm font-semibold tracking-[0.16em] text-primary uppercase">On your device</p>
            <h1 className="mt-3 font-display text-4xl tracking-tight text-balance sm:text-6xl">
              Convert files without uploading them.
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-base-content/80">
              Images, PDFs, and spreadsheets. Drop your files and download the result. No account and no server.
            </p>
            <div className="mt-6 w-full text-left">
              <UniversalDrop
                onRoute={(tool, files, pdfMode) => {
                  void navigate(tool === 'images' ? '/images' : tool === 'pdf' ? '/pdf' : '/data', {
                    state: { files, pdfMode },
                  })
                }}
              />
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/images" className="btn btn-primary">
                Convert an image
                <FiArrowRight aria-hidden="true" />
              </Link>
              <Link to="/pdf" className="btn btn-outline">
                Make a PDF
              </Link>
            </div>
          </div>
        </div>
      </section>

      <PrivacyNote />

      <section className="grid gap-4 rounded-box border border-base-300 bg-base-100/70 p-5 sm:grid-cols-3" aria-labelledby="how-to-heading">
        <h2 id="how-to-heading" className="sr-only">
          How to convert a file
        </h2>
        {[
          ['1', 'Drop files', 'Or use the file picker. Several files are fine.'],
          ['2', 'Choose a format', 'Set size, quality, pages, or the data format you need.'],
          ['3', 'Download', 'Save one file, or a ZIP when a batch produces more than one.'],
        ].map(([step, title, text]) => (
          <div key={step}>
            <p className="font-display text-3xl text-primary">{step}</p>
            <h3 className="mt-1 font-semibold">{title}</h3>
            <p className="mt-1 text-sm leading-6 text-base-content/75">{text}</p>
          </div>
        ))}
      </section>

      <section aria-label="Tools" className="grid gap-4 md:grid-cols-3">
        {tools.map((tool) => {
          const Icon = tool.icon
          return (
            <Link
              key={tool.to}
              to={tool.to}
              className="card border border-base-300 bg-base-100 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <div className="card-body gap-3">
                <span className="flex size-11 items-center justify-center rounded-box bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <h2 className="card-title font-display text-2xl">{tool.title}</h2>
                <p className="text-sm leading-6 text-base-content/80">{tool.text}</p>
                <FormatRow label="Converts from" formats={tool.convertsFrom} />
                <FormatRow label="Saves as" formats={tool.savesAs} />
              </div>
            </Link>
          )
        })}
      </section>

      {import.meta.env.VITE_EXTENSION === 'true' ? null : <ExtensionPromo />}
    </div>
  )
}
