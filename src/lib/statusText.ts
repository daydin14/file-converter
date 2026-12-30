export interface StatusItem {
  status: 'ready' | 'working' | 'done' | 'error'
}

export function queueStatusText(items: StatusItem[]): string {
  if (items.length === 0) return 'No files yet.'

  const working = items.filter((item) => item.status === 'working').length
  const done = items.filter((item) => item.status === 'done').length
  const failed = items.filter((item) => item.status === 'error').length
  const parts: string[] = []

  if (working > 0) {
    const current = Math.min(items.length, done + failed + 1)
    parts.push(`Converting ${current} of ${items.length}…`)
  } else if (done === 1) {
    parts.push('1 file ready')
  } else if (done > 1) {
    parts.push(`${done} files ready`)
  } else if (failed === 0) {
    parts.push(items.length === 1 ? '1 file ready' : `${items.length} files ready`)
  }

  if (failed === 1) parts.push("1 file couldn't be converted")
  else if (failed > 1) parts.push(`${failed} files couldn't be converted`)

  return parts.join('. ')
}
