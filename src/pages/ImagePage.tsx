import { useCallback, useEffect, useRef, useState } from 'react'
import { CompareSlider } from '../components/CompareSlider'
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
import { usePanelQueueAdd } from '../extension/usePanelTool'
import { usePersistedSettings } from '../hooks/usePersistedSettings'
import { errorMessage } from '../lib/errors'
import { replaceExtension } from '../lib/filenames'
import {
  browserSupportsAvifEncode,
  convertImageFile,
  extensionForImage,
  imageAccept,
  isAcceptedImageName,
  isLossyImageFormat,
  type OutputImageFormat,
} from '../lib/image/convert'
import { exifHint } from '../lib/image/exif'
import { presetById, sizePresets } from '../lib/image/presets'
import { imageDefaults } from '../lib/toolDefaults'
import { parseTargetBytes } from '../lib/image/targetSize'
import { LIMITS, formatBytes } from '../lib/limits'
import { shouldAutoDownload } from '../lib/autoDownload'
import { saveOutputs } from '../lib/saveOutputs'
import { sizeChangeText } from '../lib/sizeChange'
import { SavedPresets } from '../components/SavedPresets'

const outputFormats: { value: OutputImageFormat; label: string }[] = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPG' },
  { value: 'webp', label: 'WebP' },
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
  if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    return `${file.name} is an SVG. Export a PNG from your editor and try again.`
  }
  if (!isAcceptedImageName(file.name, file.type)) {
    return `${file.name || 'That file'} is not a supported image.`
  }
  return null
}

const presetFields = [
  'format',
  'quality',
  'preset',
  'maxWidth',
  'maxHeight',
  'allowUpscale',
  'cropSquare',
  'removeExif',
  'targetSize',
  'targetUnit',
] as const

function describeImagePreset(value: Partial<typeof imageDefaults>): string {
  const format = outputFormats.find((item) => item.value === value.format)?.label ?? 'Image'
  const parts = [format]
  if (value.format && !lossless.has(value.format) && typeof value.quality === 'number') parts.push(`${Math.round(value.quality * 100)}%`)
  if (value.maxWidth || value.maxHeight) parts.push(`${value.maxWidth || 'any'}×${value.maxHeight || 'any'}`)
  if (value.targetSize) parts.push(`under ${value.targetSize} ${value.targetUnit ?? 'KB'}`)
  return parts.join(' · ')
}

const noFiles: File[] = []

export function ImagePage({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  useDocumentTitle(compact ? "Dave's File Converter" : 'Images · File Converter')
  const queue = useFileQueue('image')
  const runId = useRef(0)
  const loadedPending = useRef(false)
  const { settings, update, reset } = usePersistedSettings('images', imageDefaults)
  const [formats, setFormats] = useState(outputFormats)
  const [compareId, setCompareId] = useState<string | null>(null)
  const [beforeUrl, setBeforeUrl] = useState<string | null>(null)
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)
  const compareItem = queue.items.find((item) => item.id === compareId && item.output?.previewUrl)

  useEffect(() => {
    void browserSupportsAvifEncode().then((supported) => {
      if (supported) return
      setFormats((current) => current.filter((item) => item.value !== 'avif'))
      if (settings.format === 'avif') update({ format: 'jpeg' })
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
  const panelAdd = usePanelQueueAdd(addFiles, 'images', undefined, compact)
  usePasteFiles(addFiles, !panelAdd)

  const convert = useCallback(async () => {
    if (queue.items.length === 0) return
    const currentRun = ++runId.current
    const snapshot = queue.items
    const outputs: { filename: string; blob: Blob }[] = []
    for (const item of snapshot) {
      if (runId.current !== currentRun) return
      queue.update(item.id, { status: 'working', message: null, output: null, progress: null })
      try {
        const result = await convertImageFile(item.file, {
          format: settings.format,
          quality: settings.quality,
          maxWidth: optionalSize(settings.maxWidth),
          maxHeight: optionalSize(settings.maxHeight),
          allowUpscale: settings.allowUpscale,
          cropSquare: settings.cropSquare,
          removeExif: settings.removeExif,
          targetBytes: isLossyImageFormat(settings.format) ? parseTargetBytes(settings.targetSize, settings.targetUnit) : null,
        })
        if (runId.current !== currentRun) return
        const blob = result.blob
        const filename = replaceExtension(item.name, extensionForImage(settings.format))
        const previewUrl = blob.type.startsWith('image/') && blob.type !== 'image/bmp' ? URL.createObjectURL(blob) : null
        const change = sizeChangeText(item.size, blob.size)
        queue.update(item.id, {
          status: 'done',
          message: result.note,
          detail: result.note ? `${change} · ${formatBytes(blob.size)}` : change,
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
        <Field id="size-preset" label="Size preset" hint="Presets fill the max width and height. Square presets also turn on center crop.">
          <select
            id="size-preset"
            className={field}
            value={settings.preset}
            onChange={(event) => {
              const preset = presetById(event.target.value)
              update({
                preset: preset.id,
                maxWidth: preset.maxWidth,
                maxHeight: preset.maxHeight,
                cropSquare: preset.cropSquare,
              })
            }}
          >
            {settings.preset === 'custom' ? <option value="custom">Custom</option> : null}
            {sizePresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="max-width" label="Max width" hint="Leave blank to keep the original width.">
          <input
            id="max-width"
            className={input}
            inputMode="numeric"
            placeholder="Pixels"
            value={settings.maxWidth}
            onChange={(event) => update({ maxWidth: event.target.value, preset: 'custom' })}
          />
        </Field>
        <Field id="max-height" label="Max height" hint="Leave blank to keep the original height.">
          <input
            id="max-height"
            className={input}
            inputMode="numeric"
            placeholder="Pixels"
            value={settings.maxHeight}
            onChange={(event) => update({ maxHeight: event.target.value, preset: 'custom' })}
          />
        </Field>
        <Field
          id="target-size"
          label="Target size"
          hint={
            isLossyImageFormat(settings.format)
              ? 'Optional. JPG, WebP, and AVIF search for a quality, then shrink, to land under this size.'
              : 'Target size applies to JPG, WebP, and AVIF.'
          }
        >
          <div className="flex gap-2">
            <input
              id="target-size"
              className={input}
              inputMode="decimal"
              placeholder="Optional"
              value={settings.targetSize}
              disabled={!isLossyImageFormat(settings.format)}
              onChange={(event) => update({ targetSize: event.target.value })}
            />
            <select
              id="target-unit"
              className={compact ? 'select select-sm' : 'select'}
              aria-label="Target size unit"
              value={settings.targetUnit}
              disabled={!isLossyImageFormat(settings.format)}
              onChange={(event) => update({ targetUnit: event.target.value as 'KB' | 'MB' })}
            >
              <option value="KB">KB</option>
              <option value="MB">MB</option>
            </select>
          </div>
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
        <label className={`flex items-center gap-3 text-sm ${compact ? 'col-span-2' : 'md:col-span-2'}`}>
          <input
            className="checkbox checkbox-primary"
            type="checkbox"
            checked={settings.cropSquare}
            onChange={(event) => update({ cropSquare: event.target.checked, preset: 'custom' })}
          />
          Center-crop to a square
        </label>
        <label className={`flex items-start gap-3 text-sm ${compact ? 'col-span-2' : 'md:col-span-2'}`}>
          <input
            className="checkbox checkbox-primary mt-0.5"
            type="checkbox"
            checked={settings.removeExif}
            onChange={(event) => update({ removeExif: event.target.checked })}
          />
          <span>
            Remove location and camera info (EXIF)
            <span className="mt-1 block text-xs leading-5 text-base-content/70">
              {settings.removeExif
                ? exifHint(true, false, settings.format === 'jpeg')
                : settings.format === 'jpeg'
                  ? 'Off: a JPEG saved as JPEG keeps location and camera info. Other photos are saved without it, because this converter redraws the picture.'
                  : exifHint(false, false, false)}
            </span>
          </span>
        </label>
        <div className={compact ? 'col-span-2' : 'md:col-span-2'}>
          <ResetDefaults onReset={reset} />
        </div>
      </div>
      <SavedPresets
        tool="images"
        compact={compact}
        defaults={imageDefaults}
        fields={presetFields}
        settings={settings}
        onApply={(patch) => {
          if (patch.format === 'avif' && !formats.some((item) => item.value === 'avif')) {
            update({ ...patch, format: 'jpeg' })
            return
          }
          update(patch)
        }}
        describe={describeImagePreset}
      />
      {compact ? null : (
        <DropZone
          compact={compact}
          accept={imageAccept}
          title="Drop images here, or browse"
          hint={`Up to ${LIMITS.image.maxFiles} files, ${formatBytes(LIMITS.image.maxFileBytes)} each. PNG, JPG, WebP, GIF, AVIF, HEIC, HEIF, BMP, and ICO. HEIC and HEIF are input only. GIF files are imported as a single still frame.`}
          onFiles={addFiles}
        />
      )}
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
      <FileQueue
        compact={compact}
        panelAdd={panelAdd}
        items={queue.items}
        onRemove={queue.remove}
        onCompare={(id) => {
          const item = queue.items.find((entry) => entry.id === id)
          if (!item?.output?.previewUrl) return
          setCompareId(id)
          const heic = /\.(heic|heif)$/i.test(item.name) || item.file.type === 'image/heic' || item.file.type === 'image/heif'
          if (item.sourceUrl && !heic) {
            setBeforeUrl(item.sourceUrl)
            return
          }
          void convertImageFile(item.file, {
            format: 'png',
            quality: 1,
            maxWidth: 1200,
            maxHeight: 1200,
            allowUpscale: false,
          })
            .then((preview) => setBeforeUrl(URL.createObjectURL(preview.blob)))
            .catch(() => setBeforeUrl(null))
        }}
      />
      {compareItem?.output?.previewUrl && beforeUrl ? (
        <CompareSlider beforeUrl={beforeUrl} afterUrl={compareItem.output.previewUrl} />
      ) : null}
    </div>
  )
}
