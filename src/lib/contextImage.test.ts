import { describe, expect, it } from 'vitest'
import {
  createPendingImage,
  fetchPendingImage,
  imageNameFromUrl,
  imageTypeFromUrl,
  parsePendingImage,
  pendingImageMaxAgeMs,
} from './contextImage'

function imageResponse(bytes: number, type = 'image/png', status = 200): Response {
  return new Response(new Uint8Array(bytes), { status, headers: { 'content-type': type } })
}

describe('context menu image handoff', () => {
  it('keeps fresh pending images and drops stale or malformed ones', () => {
    const now = 1_000_000
    const pending = createPendingImage('https://example.com/a.png', 'https://example.com/', now)
    expect(parsePendingImage(pending, now + 1000)).toEqual(pending)
    expect(parsePendingImage(pending, now + pendingImageMaxAgeMs + 1)).toBeNull()
    expect(parsePendingImage({ id: 'x', srcUrl: '', createdAt: now }, now)).toBeNull()
    expect(parsePendingImage('nope', now)).toBeNull()
    expect(parsePendingImage(null, now)).toBeNull()
  })

  it('names files from the URL and the real image type', () => {
    expect(imageNameFromUrl('https://cdn.example.com/photos/Sunset%20Beach.jpeg?w=800', 'image/jpeg')).toBe('Sunset Beach.jpg')
    expect(imageNameFromUrl('https://example.com/image', 'image/webp')).toBe('image.webp')
    expect(imageNameFromUrl('https://example.com/pic.png', 'image/webp')).toBe('pic.webp')
    expect(imageNameFromUrl('https://example.com/', 'image/png')).toBe('image.png')
    expect(imageNameFromUrl('data:image/gif;base64,R0lGOD', 'image/gif')).toBe('image.gif')
    expect(imageNameFromUrl('https://example.com/a%3Ab.png', 'image/png')).toBe('a-b.png')
  })

  it('reads the image type from data URLs and file extensions', () => {
    expect(imageTypeFromUrl('data:image/png;base64,AAAA')).toBe('image/png')
    expect(imageTypeFromUrl('https://example.com/x.JPG')).toBe('image/jpeg')
    expect(imageTypeFromUrl('https://example.com/x')).toBe('')
  })

  it('fetches an image into a File', async () => {
    const pending = createPendingImage('https://example.com/cat.png', undefined)
    const file = await fetchPendingImage(pending, async () => imageResponse(64))
    expect(file.name).toBe('cat.png')
    expect(file.type).toBe('image/png')
    expect(file.size).toBe(64)
  })

  it('falls back to the URL extension when the server sends a generic type', async () => {
    const pending = createPendingImage('https://example.com/cat.webp', undefined)
    const file = await fetchPendingImage(pending, async () => imageResponse(10, 'application/octet-stream'))
    expect(file.type).toBe('image/webp')
  })

  it('explains blocked, failed, and non-image fetches', async () => {
    const blocked = createPendingImage('https://example.com/a.png', undefined)
    await expect(
      fetchPendingImage(blocked, async () => {
        throw new TypeError('Failed to fetch')
      }),
    ).rejects.toThrow(/does not let extensions read the image/)
    await expect(fetchPendingImage(blocked, async () => imageResponse(10, 'image/png', 404))).rejects.toThrow(/404/)
    await expect(fetchPendingImage(blocked, async () => imageResponse(10, 'text/html'))).rejects.toThrow(/did not return an image/)
    await expect(fetchPendingImage(blocked, async () => imageResponse(0))).rejects.toThrow(/empty/)
    await expect(fetchPendingImage(createPendingImage('blob:https://example.com/1', undefined))).rejects.toThrow(
      /only exists inside the page/,
    )
    await expect(fetchPendingImage(createPendingImage('chrome://favicon/x', undefined))).rejects.toThrow(/cannot be opened/)
  })

  it('rejects images over the size limit', async () => {
    const pending = createPendingImage('https://example.com/huge.png', undefined)
    await expect(fetchPendingImage(pending, async () => imageResponse(26 * 1024 * 1024))).rejects.toThrow(/limit/)
  })
})
