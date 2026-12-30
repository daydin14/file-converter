import { useEffect, useRef, useState } from 'react'
import { FiDownload } from 'react-icons/fi'
import { DropZone } from '../components/DropZone'
import { Field } from '../components/Field'
import { FileQueue } from '../components/FileQueue'
import { Notice } from '../components/Notice'
import { useFileQueue } from '../hooks/useFileQueue'
import { errorMessage } from '../lib/errors'
import { replaceExtension } from '../lib/filenames'
import {
  browserSupportsAvifEncode,
  convertImageFile,
  extensionForImage,
  imageAccept,
  isAcceptedImageName,
  type OutputImageFormat,
} from '../lib/image/convert'
import { saveOutputs } from '../lib/saveOutputs'

const outputFormats: { value: OutputImageFormat; label: string }[] = [
  { value: 'webp', label: 'WebP' },
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPG' },
  { value: 'avif', label: 'AVIF' },
  { value: 'bmp', label: 'BMP' },
  { value: 'ico', label: 'ICO' },
]

const lossless = new Set<OutputImageFormat>(['png', 'bmp', 'ico'])

function optionalSize(value: string): number | null {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null
}

function rejectImage(file: File): string | null {
  if (!isAcceptedImageName(file.name, file.type)) return `${file.name || 'That file'} is not a supported image.`
  return null
}

export function ImageTool() {
  const queue = useFileQueue('image')
  const lock = useRef(false)
  const [formats, setFormats] = useState(outputFormats)
  const [format, setFormat] = useState<OutputImageFormat>('webp')
  const [quality, setQuality] = useState(0.85)
  const [maxWidth, setMaxWidth] = useState('')
  const [maxHeight, setMaxHeight] = useState('')
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)

  useEffect(() => {
    void browserSupportsAvifEncode().then((supported) => {
      if (supported) return
      setFormats((current) => current.filter((item) => item.value !== 'avif'))
      setFormat((current) => (current === 'avif' ? 'webp' : current))
    })
  }, [])

  async function convert() {
    if (lock.current || queue.items.length === 0) return
    lock.current = true
    try {
      for (const item of queue.items.filter((entry) => entry.status !== 'working')) {
        queue.update(item.id, { status: 'working', message: null, output: null })
        try {
          const blob = await convertImageFile(item.file, {
            format,
            quality,
            maxWidth: optionalSize(maxWidth),
            maxHeight: optionalSize(maxHeight),
            allowUpscale: false,
          })
          const filename = replaceExtension(item.name, extensionForImage(format))
          const previewUrl = blob.type.startsWith('image/') && blob.type !== 'image/bmp' ? URL.createObjectURL(blob) : null
          queue.update(item.id, { status: 'done', message: null, output: { blob, filename, previewUrl } })
        } catch (error) {
          queue.update(item.id, { status: 'error', message: errorMessage(error, 'This image could not be converted.') })
        }
      }
    } finally {
      lock.current = false
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <Field id="panel-image-format" label="Format">
          <select
            id="panel-image-format"
            className="select select-sm w-full"
            value={format}
            onChange={(event) => setFormat(event.target.value as OutputImageFormat)}
          >
            {formats.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="panel-image-quality" label={`Quality, ${Math.round(quality * 100)}%`}>
          <input
            id="panel-image-quality"
            className="range range-primary range-sm mt-2"
            type="range"
            min={0.4}
            max={1}
            step={0.05}
            value={quality}
            disabled={lossless.has(format)}
            onChange={(event) => setQuality(Number(event.target.value))}
          />
        </Field>
        <Field id="panel-image-width" label="Max width">
          <input
            id="panel-image-width"
            className="input input-sm w-full"
            inputMode="numeric"
            placeholder="Pixels"
            value={maxWidth}
            onChange={(event) => setMaxWidth(event.target.value)}
          />
        </Field>
        <Field id="panel-image-height" label="Max height">
          <input
            id="panel-image-height"
            className="input input-sm w-full"
            inputMode="numeric"
            placeholder="Pixels"
            value={maxHeight}
            onChange={(event) => setMaxHeight(event.target.value)}
          />
        </Field>
      </div>

      <DropZone
        compact
        accept={imageAccept}
        title="Drop images, or browse"
        hint="PNG, JPG, WebP, GIF, AVIF, BMP, ICO"
        onFiles={(files) => queue.addFiles(files, rejectImage)}
      />
      <Notice message={queue.notice} />
      <FileQueue compact items={queue.items} onRemove={queue.remove} />

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy || queue.items.length === 0} onClick={() => void convert()}>
          {busy ? 'Converting…' : 'Convert'}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={finished.length === 0}
          onClick={() =>
            void saveOutputs(
              finished.flatMap((item) => (item.output ? [{ filename: item.output.filename, blob: item.output.blob }] : [])),
              'converted-images.zip',
            )
          }
        >
          <FiDownload aria-hidden="true" />
          Download
        </button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={queue.items.length === 0 || busy} onClick={queue.clear}>
          Clear
        </button>
      </div>
    </div>
  )
}
