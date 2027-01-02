import { createPendingImage, fetchPendingImage } from '../lib/contextImage'
import { downloadBlob } from '../lib/download'
import { errorMessage } from '../lib/errors'
import { replaceExtension } from '../lib/filenames'
import { convertImageFile, extensionForImage } from '../lib/image/convert'
import { formatBytes } from '../lib/limits'
import { quickConvertOptions } from '../lib/quickConvert'
import { sizeChangeText } from '../lib/sizeChange'
import { buildTableGrid, gridToCsv, gridToXlsx } from '../lib/tableGrid'
import { isOffscreenRequest, type OffscreenRequest, type OffscreenResponse } from './offscreenMessages'

async function handle(request: OffscreenRequest): Promise<OffscreenResponse> {
  if (request.type === 'quick-convert') {
    const file = await fetchPendingImage(createPendingImage(request.srcUrl, undefined))
    const options = quickConvertOptions(request.action, file.type)
    const { blob } = await convertImageFile(file, options)
    if (request.action === 'compress' && blob.size >= file.size) {
      return { ok: true, message: `${file.name} is already compact (${formatBytes(file.size)}), so nothing was saved.` }
    }
    const suffix = request.action === 'compress' ? '-compressed' : ''
    const filename = replaceExtension(file.name, extensionForImage(options.format)).replace(/(\.[a-z0-9]+)$/i, `${suffix}$1`)
    downloadBlob(blob, filename)
    return { ok: true, message: `Saved ${filename} · ${sizeChangeText(file.size, blob.size)}` }
  }
  const grid = buildTableGrid(request.rows)
  if (grid.length === 0) return { ok: false, message: 'That table is empty, so there is nothing to save.' }
  const columns = grid[0]?.length ?? 0
  const label = `${grid.length} ${grid.length === 1 ? 'row' : 'rows'} × ${columns} ${columns === 1 ? 'column' : 'columns'}`
  if (request.format === 'csv') {
    const filename = `${request.stem}.csv`
    downloadBlob(new Blob(['\ufeff', gridToCsv(grid)], { type: 'text/csv;charset=utf-8' }), filename)
    return { ok: true, message: `Saved ${filename} (${label}).` }
  }
  const bytes = await gridToXlsx(grid)
  const filename = `${request.stem}.xlsx`
  downloadBlob(
    new Blob([bytes.slice().buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    filename,
  )
  return { ok: true, message: `Saved ${filename} (${label}).` }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!isOffscreenRequest(message)) return
  handle(message)
    .then(sendResponse)
    .catch((error: unknown) => sendResponse({ ok: false, message: errorMessage(error, 'That did not work. Try again.') }))
  return true
})
