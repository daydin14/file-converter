import { useRef, useState } from 'react'
import { FiDownload } from 'react-icons/fi'
import { DropZone } from '../components/DropZone'
import { Field } from '../components/Field'
import { FileQueue } from '../components/FileQueue'
import { Notice } from '../components/Notice'
import { useFileQueue } from '../hooks/useFileQueue'
import {
  convertData,
  dataAccept,
  dataBlob,
  dataFormats,
  formatFromName,
  isAcceptedDataName,
  type DataFormat,
  type DataPreview,
} from '../lib/data/convert'
import { errorMessage } from '../lib/errors'
import { replaceExtension } from '../lib/filenames'
import { saveOutputs } from '../lib/saveOutputs'

const labels: Record<DataFormat, string> = {
  csv: 'CSV',
  json: 'JSON',
  xml: 'XML',
  yaml: 'YAML',
  xlsx: 'XLSX',
}

function rejectData(file: File): string | null {
  if (!isAcceptedDataName(file.name)) return `${file.name || 'That file'} needs a .csv, .json, .xml, .yaml, .yml, or .xlsx name.`
  return null
}

function previewOf(meta: unknown): DataPreview | null {
  if (!meta || typeof meta !== 'object' || !('kind' in meta)) return null
  return meta as DataPreview
}

export function DataTool() {
  const queue = useFileQueue('data')
  const lock = useRef(false)
  const [target, setTarget] = useState<DataFormat>('json')
  const busy = queue.items.some((item) => item.status === 'working')
  const finished = queue.items.filter((item) => item.output)
  const preview = previewOf(finished.at(-1)?.meta)

  async function convert() {
    if (lock.current || queue.items.length === 0) return
    lock.current = true
    try {
      for (const item of queue.items.filter((entry) => entry.status !== 'working')) {
        queue.update(item.id, { status: 'working', message: null, output: null, meta: null })
        try {
          const from = formatFromName(item.name)
          if (!from) throw new Error('The file name does not say what this is.')
          const result = await convertData(new Uint8Array(await item.file.arrayBuffer()), from, target)
          queue.update(item.id, {
            status: 'done',
            message: null,
            meta: result.preview,
            output: {
              blob: dataBlob(result.bytes, result.mime),
              filename: replaceExtension(item.name, result.extension),
              previewUrl: null,
            },
          })
        } catch (error) {
          queue.update(item.id, { status: 'error', message: errorMessage(error, 'This file could not be converted.') })
        }
      }
    } finally {
      lock.current = false
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Field id="panel-data-target" label="Convert to" hint="The source format comes from the file name.">
        <select
          id="panel-data-target"
          className="select select-sm w-full"
          value={target}
          onChange={(event) => setTarget(event.target.value as DataFormat)}
        >
          {dataFormats.map((format) => (
            <option key={format} value={format}>
              {labels[format]}
            </option>
          ))}
        </select>
      </Field>

      <DropZone
        compact
        accept={dataAccept}
        title="Drop data files, or browse"
        hint="CSV, JSON, XML, YAML, XLSX"
        onFiles={(files) => queue.addFiles(files, rejectData)}
      />
      <Notice message={queue.notice} />
      <FileQueue compact items={queue.items} onRemove={queue.remove} />

      {preview ? <Preview preview={preview} /> : null}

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
              'converted-data.zip',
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

function Preview({ preview }: { preview: DataPreview }) {
  if (preview.kind === 'table' && preview.columns && preview.rows) {
    const columns = preview.columns.slice(0, 4)
    const rows = preview.rows.slice(0, 4)
    return (
      <div className="overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table className="table table-xs">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {columns.map((column, columnIndex) => (
                  <td key={column}>{row[columnIndex]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <pre className="max-h-32 overflow-auto rounded-box border border-base-300 bg-base-100 p-2 text-xs whitespace-pre-wrap">
      {(preview.text ?? '').slice(0, 600)}
    </pre>
  )
}
