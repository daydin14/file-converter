export function filesFromClipboard(data: DataTransfer | null): File[] {
  if (!data) return []
  const files = [...data.files]
  if (files.length > 0) return files.map(withFileName)

  const fromItems: File[] = []
  for (const item of data.items) {
    if (item.kind !== 'file') continue
    const file = item.getAsFile()
    if (file) fromItems.push(withFileName(file))
  }
  return fromItems
}

function withFileName(file: File): File {
  if (file.name && file.name !== 'image.png') return file
  const extension = extensionForType(file.type)
  if (!extension) return file
  return new File([file], `pasted-file.${extension}`, { type: file.type, lastModified: file.lastModified })
}

function extensionForType(type: string): string | null {
  if (type === 'image/png') return 'png'
  if (type === 'image/jpeg') return 'jpg'
  if (type === 'image/webp') return 'webp'
  if (type === 'image/gif') return 'gif'
  if (type === 'application/pdf') return 'pdf'
  return null
}
