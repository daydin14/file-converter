import type { OutputImageFormat } from './image/convert'
import type { SizePresetId } from './image/presets'
import type { PdfPageSize } from './pdf/documents'

export const imageDefaults = {
  format: 'jpeg' as OutputImageFormat,
  quality: 0.85,
  maxWidth: '',
  maxHeight: '',
  allowUpscale: false,
  preset: 'original' as SizePresetId | 'custom',
  cropSquare: false,
  removeExif: false,
  targetSize: '',
  targetUnit: 'KB' as 'KB' | 'MB',
}

export const imagesToPdfDefaults = {
  pageSize: 'letter' as PdfPageSize,
  encoding: 'png' as 'png' | 'jpg',
}
