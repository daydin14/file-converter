import { formatBytes } from './limits'

export function sizeChangeText(before: number, after: number): string {
  const start = formatBytes(before)
  const end = formatBytes(after)
  if (before <= 0 || after === before) return `${start} → ${end}`
  const change = Math.round((Math.abs(after - before) / before) * 100)
  if (after < before) return `${start} → ${end} (${change}% smaller)`
  return `${start} → ${end} (${change}% larger)`
}
