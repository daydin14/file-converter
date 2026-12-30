export interface QualitySearchResult {
  quality: number
  bytes: number
  reached: boolean
}

export function parseTargetBytes(value: string, unit: 'KB' | 'MB'): number | null {
  const amount = Number(value)
  if (!value.trim() || !Number.isFinite(amount) || amount <= 0) return null
  const factor = unit === 'MB' ? 1024 * 1024 : 1024
  return Math.max(1, Math.round(amount * factor))
}

export async function searchQuality(
  targetBytes: number,
  encode: (quality: number) => Promise<number>,
  minQuality = 0.1,
  maxQuality = 1,
): Promise<QualitySearchResult> {
  const lowSize = await encode(minQuality)
  if (lowSize > targetBytes) {
    return { quality: minQuality, bytes: lowSize, reached: false }
  }

  const highSize = await encode(maxQuality)
  if (highSize <= targetBytes) {
    return { quality: maxQuality, bytes: highSize, reached: true }
  }

  let low = minQuality
  let high = maxQuality
  let bestQuality = minQuality
  let bestBytes = lowSize

  for (let step = 0; step < 8; step += 1) {
    const quality = Math.round(((low + high) / 2) * 100) / 100
    if (quality <= low || quality >= high) break
    const bytes = await encode(quality)
    if (bytes <= targetBytes) {
      bestQuality = quality
      bestBytes = bytes
      low = quality
    } else {
      high = quality
    }
  }

  return { quality: bestQuality, bytes: bestBytes, reached: bestBytes <= targetBytes }
}

export function nextScale(currentBytes: number, targetBytes: number): number {
  if (currentBytes <= 0 || targetBytes <= 0) return 0.85
  const ratio = Math.sqrt(targetBytes / currentBytes)
  return Math.min(0.92, Math.max(0.5, ratio * 0.98))
}
