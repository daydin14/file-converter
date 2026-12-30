import { useCallback, useEffect, useRef, useState } from 'react'
import { DropZone } from '../components/DropZone'
import { Field } from '../components/Field'
import { FileQueue } from '../components/FileQueue'
import { Notice } from '../components/Notice'
import { ResetDefaults, ToolActions } from '../components/ToolActions'
import { ToolHeader } from '../components/ToolHeader'
import { useAutoConvert } from '../hooks/useAutoConvert'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useFileQueue } from '../hooks/useFileQueue'
import { usePasteFiles } from '../hooks/usePasteFiles'
import { usePersistedSettings } from '../hooks/usePersistedSettings'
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
import { LIMITS, formatBytes } from '../lib/limits'
import { shouldAutoDownload } from '../lib/autoDownload'
import { saveOutputs } from '../lib/saveOutputs'
import { sizeChangeText } from '../lib/sizeChange'

const outputFormats: { value: OutputImageFormat; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
  { value: 'bmp', label: 'BMP' },
  { value: 'ico', label: 'ICO' },
]

const lossless = new Set<OutputImageFormat>(['png', 'bmp', 'ico'])

const imageDefaults = {
  format: 'webp' as OutputImageFormat,
  quality: 0.85,
  maxWidth: '',
  maxHeight: '',
  allowUpscale: false,
}

function optionalSize(value: string): number | null {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null
}

function rejectImage(file: File): string | null {
  if (/\.(heic|heif)$/i.test(file.name)) {
    return `${file.name} is a HEIC photo. Export a JPG or PNG and try again.`
  }
  if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    return `${file.name} is an SVG. Export a PNG from your editor and try again.`
  }
  if (!isAcceptedImageName(file.name, file.type)) {
    return `${file.name || 'That file'} is not a supported image.`
  }
  return null
}

const noFiles: File[] = []

export function ImagePage({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  useDocumentTitle(compact ? "Dave's File Converter" : 'Images · File Converter')
  const queue = useFileQueue('image')
  const runId = useRef(0)
  const loadedPending = useRef(false)
  const { settings, update, reset } = usePersistedSettings('images', imageDefaults)
  const [formats, setFormats] = useState(outputFormats)
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)

  useEffect(() => {
    void browserSupportsAvifEncode().then((supported) => {
      if (supported) return
      setFormats((current) => current.filter((item) => item.value !== 'avif'))
      if (settings.format === 'avif') update({ format: 'webp' })
    })
  }, [settings.format, update])

  useEffect(() => {
    if (loadedPending.current) return
    loadedPending.current = true
    if (initialFiles.length > 0) queue.addFiles(initialFiles, rejectImage)
  }, [initialFiles, queue])

  const addFiles = useCallback(
    (files: File[] | FileList) => {
      queue.addFiles(files, rejectImage)
    },
    [queue],
  )
  usePasteFiles(addFiles)

  const convert = useCallback(async () => {
    if (queue.items.length === 0) return
    const currentRun = ++runId.current
    const snapshot = queue.items
    const outputs: { filename: string; blob: Blob }[] = []
    for (const item of snapshot) {
      if (runId.current !== currentRun) return
      queue.update(item.id, { status: 'working', message: null, output: null })
      try {
        const blob = await convertImageFile(item.file, {
          format: settings.format,
          quality: settings.quality,
          maxWidth: optionalSize(settings.maxWidth),
          maxHeight: optionalSize(settings.maxHeight),
          allowUpscale: settings.allowUpscale,
        })
        if (runId.current !== currentRun) return
        const filename = replaceExtension(item.name, extensionForImage(settings.format))
        const previewUrl = blob.type.startsWith('image/') && blob.type !== 'image/bmp' ? URL.createObjectURL(blob) : null
        queue.update(item.id, {
          status: 'done',
          message: null,
          detail: sizeChangeText(item.size, blob.size),
          output: { blob, filename, previewUrl },
        })
        outputs.push({ filename, blob })
      } catch (error) {
        if (runId.current !== currentRun) return
        queue.update(item.id, {
          status: 'error',
          message: errorMessage(error, 'This image could not be converted.'),
        })
      }
    }
    if (runId.current === currentRun && shouldAutoDownload() && outputs.length > 0) {
      await saveOutputs(outputs, 'images.zip')
    }
  }, [queue, settings])

  useAutoConvert(
    JSON.stringify({
      ids: queue.items.map((item) => item.id),
      settings,
    }),
    queue.items.length > 0,
    convert,
  )

  const field = compact ? 'select select-sm w-full' : 'select w-full'
  const input = compact ? 'input input-sm w-full' : 'input w-full'

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-6'}`}>
      {compact ? null : (
        <ToolHeader eyebrow="Images" title="Resize and convert pictures." description="Convert, resize, and compress images." />
      )}
      <div className={`grid gap-3 rounded-box border border-base-300 bg-base-100/80 p-3 ${compact ? 'grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-4 p-4'}`}>
        <Field id="image-format" label="Output format">
          <select
            id="image-format"
            className={field}
            value={settings.format}
            onChange={(event) => update({ format: event.target.value as OutputImageFormat })}
          >
            {formats.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="image-quality"
          label={`Quality, ${Math.round(settings.quality * 100)}%`}
          hint={lossless.has(settings.format) ? 'This format ignores the quality slider.' : 'Lower values make a smaller file.'}
        >
          <input
            id="image-quality"
            className="range range-primary"
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={settings.quality}
            disabled={lossless.has(settings.format)}
            onChange={(event) => update({ quality: Number(event.target.value) })}
          />
        </Field>
        <Field id="max-width" label="Max width" hint="Leave blank to keep the original width.">
          <input
            id="max-width"
            className={input}
            inputMode="numeric"
            placeholder="Pixels"
            value={settings.maxWidth}
            onChange={(event) => update({ maxWidth: event.target.value })}
          />
        </Field>
        <Field id="max-height" label="Max height" hint="Leave blank to keep the original height.">
          <input
            id="max-height"
            className={input}
            inputMode="numeric"
            placeholder="Pixels"
            value={settings.maxHeight}
            onChange={(event) => update({ maxHeight: event.target.value })}
          />
        </Field>
        <label className={`flex items-center gap-3 text-sm ${compact ? 'col-span-2' : 'md:col-span-2'}`}>
          <input
            className="checkbox checkbox-primary"
            type="checkbox"
            checked={settings.allowUpscale}
            onChange={(event) => update({ allowUpscale: event.target.checked })}
          />
          Enlarge smaller images up to the max width and height
        </label>
        <div className={compact ? 'col-span-2' : 'md:col-span-2'}>
          <ResetDefaults onReset={reset} />
        </div>
      </div>
      <DropZone
        compact={compact}
        accept={imageAccept}
        title="Drop images here, or browse"
        hint={`Up to ${LIMITS.image.maxFiles} files, ${formatBytes(LIMITS.image.maxFileBytes)} each. PNG, JPG, WebP, GIF, AVIF, BMP, and ICO. GIF files are imported as a single still frame.`}
        onFiles={addFiles}
      />
      <Notice message={queue.notice} />
      <ToolActions
        compact={compact}
        canDownload={finished.length > 0}
        finishedCount={finished.length}
        canClear={queue.items.length > 0 && !busy}
        onDownload={() =>
          void saveOutputs(
            finished.flatMap((item) => (item.output ? [{ filename: item.output.filename, blob: item.output.blob }] : [])),
            'images.zip',
          )
        }
        onClear={queue.clear}
      />
      <FileQueue compact={compact} items={queue.items} onRemove={queue.remove} />
    </div>
  )
}
