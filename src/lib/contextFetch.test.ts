import { describe, expect, it } from 'vitest'
import { fetchPendingFile, fileNameFromUrl } from './contextFetch'
import { createPendingImage, createPendingNotice, parsePendingImage, parsePendingNotice } from './contextImage'

function response(bytes: number, type: string, status = 200): Response {
  return new Response(new Uint8Array(bytes), { status, headers: { 'content-type': type } })
}

const filePending = (url: string) => createPendingImage(url, undefined, Date.now(), 'file')

describe('linked file handoff', () => {
  it('keeps the kind when parsing and defaults old entries to images', () => {
    const now = 5_000
    expect(parsePendingImage(createPendingImage('https://e.com/a.pdf', undefined, now, 'file'), now)?.kind).toBe('file')
    expect(parsePendingImage({ id: 'a', srcUrl: 'https://e.com/a.png', createdAt: now }, now)?.kind).toBe('image')
  })

  it('parses fresh notices only', () => {
    const notice = createPendingNotice('Hello', 1000)
    expect(parsePendingNotice(notice, 2000)).toEqual(notice)
    expect(parsePendingNotice(notice, 1000 + 3 * 60 * 1000)).toBeNull()
    expect(parsePendingNotice({ id: 'x', message: ' ', createdAt: 1000 }, 1000)).toBeNull()
  })

  it('names linked files from the URL, then the content type', () => {
    expect(fileNameFromUrl('https://e.com/files/Q1%20report.pdf?dl=1', 'application/octet-stream')).toBe('Q1 report.pdf')
    expect(fileNameFromUrl('https://e.com/export?id=4', 'text/csv; charset=utf-8')).toBe('export.csv')
    expect(fileNameFromUrl('https://e.com/download', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe(
      'download.xlsx',
    )
    expect(fileNameFromUrl('https://e.com/', 'image/png')).toBe('file.png')
  })

  it('fetches PDFs, data files, and images', async () => {
    const pdf = await fetchPendingFile(filePending('https://e.com/a.pdf'), async () => response(100, 'application/pdf'))
    expect(pdf.name).toBe('a.pdf')
    expect(pdf.type).toBe('application/pdf')
    const csv = await fetchPendingFile(filePending('https://e.com/data.csv'), async () => response(10, 'application/octet-stream'))
    expect(csv.name).toBe('data.csv')
    expect(csv.type).toBe('')
    const image = await fetchPendingFile(filePending('https://e.com/p.webp'), async () => response(10, 'image/webp'))
    expect(image.name).toBe('p.webp')
  })

  it('explains unsupported, old Excel, HTML, blocked, and oversized files', async () => {
    await expect(fetchPendingFile(filePending('https://e.com/old.xls'), async () => response(10, 'application/vnd.ms-excel'))).rejects.toThrow(
      /older Excel/,
    )
    await expect(fetchPendingFile(filePending('https://e.com/a.pdf'), async () => response(10, 'text/html'))).rejects.toThrow(/web page/)
    await expect(fetchPendingFile(filePending('https://e.com/a.zip'), async () => response(10, 'application/zip'))).rejects.toThrow(
      /isn't a supported/,
    )
    await expect(
      fetchPendingFile(filePending('https://e.com/a.pdf'), async () => {
        throw new TypeError('Failed to fetch')
      }),
    ).rejects.toThrow(/does not let extensions read the file/)
    await expect(
      fetchPendingFile(filePending('file:///C:/a.pdf'), async () => {
        throw new TypeError('Failed to fetch')
      }),
    ).rejects.toThrow(/Allow access to file URLs/)
    await expect(fetchPendingFile(filePending('https://e.com/big.csv'), async () => response(9 * 1024 * 1024, 'text/csv'))).rejects.toThrow(
      /limit/,
    )
    await expect(fetchPendingFile(filePending('https://e.com/a.pdf'), async () => response(10, 'application/pdf', 403))).rejects.toThrow(
      /403/,
    )
  })

  it('uses the image checks for image handoffs', async () => {
    const pending = createPendingImage('https://e.com/a.png', undefined)
    await expect(fetchPendingFile(pending, async () => response(10, 'text/html'))).rejects.toThrow(/did not return an image/)
  })
})
