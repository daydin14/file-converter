import { useCallback, useEffect, useRef, useState } from 'react'
import { DataPreviewView } from '../components/DataPreviewView'
import { DropZone } from '../components/DropZone'
import { Field } from '../components/Field'
import { FileQueue } from '../components/FileQueue'
import { Notice } from '../components/Notice'
import { ResetDefaults, ToolActions } from '../components/ToolActions'
import { ToolHeader } from '../components/ToolHeader'
import { useAutoConvert } from '../hooks/useAutoConvert'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useFileQueue, type QueueItem } from '../hooks/useFileQueue'
import { usePasteFiles } from '../hooks/usePasteFiles'
import { usePanelQueueAdd } from '../extension/usePanelTool'
import { usePersistedSettings } from '../hooks/usePersistedSettings'
import {
  convertData,
  dataAccept,
  dataBlob,
  dataFormats,
  formatFromName,
  inspectDataColumns,
  isAcceptedDataName,
  listXlsxSheets,
  type CsvDelimiter,
  type DataFormat,
  type DataPreview,
} from '../lib/data/convert'
import { errorMessage } from '../lib/errors'
import { replaceExtension } from '../lib/filenames'
import { LIMITS, formatBytes } from '../lib/limits'
import { shouldAutoDownload } from '../lib/autoDownload'
import { saveOutputs } from '../lib/saveOutputs'
import { sizeChangeText } from '../lib/sizeChange'
import { SavedPresets } from '../components/SavedPresets'

const labels: Record<DataFormat, string> = {
  csv: 'CSV',
  json: 'JSON',
  xml: 'XML',
  yaml: 'YAML',
  xlsx: 'XLSX',
}

const dataDefaults = {
  source: 'auto' as 'auto' | DataFormat,
  target: 'json' as DataFormat,
  sheet: '',
  delimiter: 'auto' as CsvDelimiter,
  outputDelimiter: ',' as Exclude<CsvDelimiter, 'auto'>,
  columns: [] as string[],
}

const dataPresetFields = ['source', 'target', 'delimiter', 'outputDelimiter'] as const

function describeDataPreset(value: Partial<typeof dataDefaults>): string {
  const from = value.source && value.source !== 'auto' ? labels[value.source] : 'Auto'
  return `${from} → ${value.target ? labels[value.target] : labels[dataDefaults.target]}`
}

function rejectData(file: File): string | null {
  if (/\.xls$/i.test(file.name) && !file.name.toLowerCase().endsWith('.xlsx')) {
    return `${file.name} is the older Excel format. Save it as .xlsx and try again.`
  }
  if (!isAcceptedDataName(file.name)) {
    return `${file.name || 'That file'} needs a .csv, .json, .xml, .yaml, .yml, or .xlsx name.`
  }
  return null
}

function previewOf(item: QueueItem | undefined): DataPreview | null {
  const meta = item?.meta
  if (!meta || typeof meta !== 'object' || !('kind' in meta)) return null
  return meta as DataPreview
}

const noFiles: File[] = []

export function DataPage({ compact = false, initialFiles = noFiles }: { compact?: boolean; initialFiles?: File[] }) {
  useDocumentTitle(compact ? "Dave's File Converter" : 'Data · File Converter')
  const queue = useFileQueue('data')
  const runId = useRef(0)
  const loadedPending = useRef(false)
  const { settings, update, reset } = usePersistedSettings('data', dataDefaults)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)
  const selected = queue.items.find((item) => item.id === selectedId) ?? finished.at(-1)
  const preview = previewOf(selected)
  const [sheets, setSheets] = useState<string[]>([])
  const [availableColumns, setAvailableColumns] = useState<string[]>([])

  useEffect(() => {
    if (loadedPending.current) return
    loadedPending.current = true
    if (initialFiles.length > 0) queue.addFiles(initialFiles, rejectData)
  }, [initialFiles, queue])

  const addFiles = useCallback(
    (files: File[] | FileList) => {
      queue.addFiles(files, rejectData)
    },
    [queue],
  )
  const panelAdd = usePanelQueueAdd(addFiles, 'data', undefined, compact)
  usePasteFiles(addFiles, !panelAdd)

  useEffect(() => {
    const item = queue.items[0]
    let cancelled = false
    void (async () => {
      if (!item) {
        if (!cancelled) {
          setSheets([])
          setAvailableColumns([])
        }
        return
      }
      try {
        const bytes = new Uint8Array(await item.file.arrayBuffer())
        const from = settings.source === 'auto' ? formatFromName(item.name) : settings.source
        if (!from) return
        const nextSheets = from === 'xlsx' ? await listXlsxSheets(bytes) : []
        const columns = await inspectDataColumns(bytes, from, {
          sheet: settings.sheet || nextSheets[0],
          delimiter: settings.delimiter,
        })
        if (cancelled) return
        setSheets(nextSheets)
        setAvailableColumns(columns)
      } catch {
        if (!cancelled) {
          setSheets([])
          setAvailableColumns([])
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [queue.items, settings.source, settings.sheet, settings.delimiter])

  const convert = useCallback(async () => {
    if (queue.items.length === 0) return
    const currentRun = ++runId.current
    const outputs: { filename: string; blob: Blob }[] = []
    for (const item of queue.items) {
      if (runId.current !== currentRun) return
      queue.update(item.id, { status: 'working', message: null, output: null, meta: null, progress: null })
      try {
        const from = settings.source === 'auto' ? formatFromName(item.name) : settings.source
        if (!from) throw new Error('Choose a source format. The file name does not say what this is.')
        const result = await convertData(new Uint8Array(await item.file.arrayBuffer()), from, settings.target, {
          sheet: settings.sheet || undefined,
          delimiter: settings.delimiter,
          outputDelimiter: settings.outputDelimiter,
          columns: settings.columns.length > 0 ? settings.columns : undefined,
        })
        if (runId.current !== currentRun) return
        queue.update(item.id, {
          status: 'done',
          message: null,
          detail: `${labels[from]} → ${labels[settings.target]} · ${sizeChangeText(item.size, result.bytes.length)}`,
          meta: result.preview,
          output: {
            blob: dataBlob(result.bytes, result.mime),
            filename: replaceExtension(item.name, result.extension),
            previewUrl: null,
          },
        })
        setSelectedId(item.id)
        outputs.push({
          filename: replaceExtension(item.name, result.extension),
          blob: dataBlob(result.bytes, result.mime),
        })
      } catch (error) {
        if (runId.current !== currentRun) return
        queue.update(item.id, {
          status: 'error',
          message: errorMessage(error, 'This file could not be converted.'),
        })
      }
    }
    if (runId.current === currentRun && shouldAutoDownload() && outputs.length > 0) {
      await saveOutputs(outputs, 'data.zip')
    }
  }, [queue, settings])

  useAutoConvert(
    JSON.stringify({ ids: queue.items.map((item) => item.id), settings }),
    queue.items.length > 0,
    convert,
  )

  return (
    <div className={`flex flex-col ${compact ? 'gap-3' : 'gap-6'}`}>
      {compact ? null : (
        <ToolHeader
          eyebrow="Data"
          title="Move rows between formats."
          description="CSV, JSON, XML, YAML, and XLSX. The first row of a spreadsheet or CSV is treated as the header. Preview the result before you download it."
        />
      )}
      <div className={`grid gap-3 rounded-box border border-base-300 bg-base-100/80 p-3 ${compact ? '' : 'sm:grid-cols-2 p-4'}`}>
        {compact ? null : (
          <Field id="data-source" label="Source format" hint="Auto uses the file extension.">
            <select
              id="data-source"
              className="select w-full"
              value={settings.source}
              onChange={(event) => update({ source: event.target.value as 'auto' | DataFormat })}
            >
              <option value="auto">Auto</option>
              {dataFormats.map((format) => (
                <option key={format} value={format}>
                  {labels[format]}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field id="data-target" label="Convert to">
          <select
            id="data-target"
            className={compact ? 'select select-sm w-full' : 'select w-full'}
            value={settings.target}
            onChange={(event) => update({ target: event.target.value as DataFormat })}
          >
            {dataFormats.map((format) => (
              <option key={format} value={format}>
                {labels[format]}
              </option>
            ))}
          </select>
        </Field>
        {sheets.length > 1 ? (
          <Field id="data-sheet" label="Sheet" hint="This workbook has more than one sheet.">
            <select
              id="data-sheet"
              className={compact ? 'select select-sm w-full' : 'select w-full'}
              value={settings.sheet || sheets[0]}
              onChange={(event) => update({ sheet: event.target.value, columns: [] })}
            >
              {sheets.map((sheet) => (
                <option key={sheet} value={sheet}>
                  {sheet}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field id="data-delimiter" label="CSV input delimiter" hint="Auto-detect looks at the first row.">
          <select
            id="data-delimiter"
            className={compact ? 'select select-sm w-full' : 'select w-full'}
            value={settings.delimiter}
            onChange={(event) => update({ delimiter: event.target.value as CsvDelimiter })}
          >
            <option value="auto">Auto-detect</option>
            <option value=",">Comma</option>
            <option value=";">Semicolon</option>
            <option value={'\t'}>Tab</option>
            <option value="|">Pipe</option>
          </select>
        </Field>
        {settings.target === 'csv' ? (
          <Field id="data-output-delimiter" label="CSV output delimiter">
            <select
              id="data-output-delimiter"
              className={compact ? 'select select-sm w-full' : 'select w-full'}
              value={settings.outputDelimiter}
              onChange={(event) => update({ outputDelimiter: event.target.value as Exclude<CsvDelimiter, 'auto'> })}
            >
              <option value=",">Comma</option>
              <option value=";">Semicolon</option>
              <option value={'\t'}>Tab</option>
              <option value="|">Pipe</option>
            </select>
          </Field>
        ) : null}
        {availableColumns.length > 0 ? (
          <fieldset className={compact ? '' : 'sm:col-span-2'}>
            <legend className="text-sm font-semibold">Columns to keep</legend>
            <p className="mt-1 text-xs text-base-content/70">Leave every column unchecked to keep all of them. The preview uses the converted file.</p>
            <div className="mt-2 flex flex-wrap gap-3">
              {availableColumns.map((column) => {
                const checked = settings.columns.includes(column)
                return (
                  <label key={column} className="flex items-center gap-2 text-sm">
                    <input
                      className="checkbox checkbox-primary checkbox-sm"
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        update({
                          columns: checked ? settings.columns.filter((item) => item !== column) : [...settings.columns, column],
                        })
                      }
                    />
                    {column}
                  </label>
                )
              })}
            </div>
          </fieldset>
        ) : null}
        <ResetDefaults onReset={reset} />
      </div>
      <SavedPresets
        tool="data"
        compact={compact}
        defaults={dataDefaults}
        fields={dataPresetFields}
        settings={settings}
        onApply={update}
        describe={describeDataPreset}
      />
      {compact ? null : (
        <DropZone
          compact={compact}
          accept={dataAccept}
          title="Drop data files here, or browse"
          hint={`Up to ${LIMITS.data.maxFiles} files, ${formatBytes(LIMITS.data.maxFileBytes)} each.`}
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
            'data.zip',
          )
        }
        onClear={queue.clear}
      />
      <div className={compact ? 'flex flex-col gap-3' : 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,1fr)]'}>
        <FileQueue
          compact={compact}
          panelAdd={panelAdd}
          items={queue.items}
          onRemove={queue.remove}
          onSelect={setSelectedId}
          selectedId={selected?.id ?? null}
        />
        <section aria-label="Preview" className="rounded-box border border-base-300 bg-base-100 p-3">
          <h2 className={`font-display ${compact ? 'text-lg' : 'text-2xl'}`}>Preview</h2>
          <p className="mt-1 mb-3 text-sm text-base-content/70">
            {selected?.output ? selected.output.filename : 'Converted files show the first rows or the text here.'}
          </p>
          {preview ? <DataPreviewView preview={preview} /> : <p className="text-sm text-base-content/70">Nothing to preview yet.</p>}
        </section>
      </div>
    </div>
  )
}
