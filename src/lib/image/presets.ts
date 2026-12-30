export type SizePresetId =
  | 'original'
  | 'web'
  | 'email'
  | 'profile'
  | 'instagram-post'
  | 'instagram-story'
  | 'thumbnail'

export interface SizePreset {
  id: SizePresetId
  label: string
  maxWidth: string
  maxHeight: string
  cropSquare: boolean
}

export const sizePresets: SizePreset[] = [
  { id: 'original', label: 'Original', maxWidth: '', maxHeight: '', cropSquare: false },
  { id: 'web', label: 'Web (1920 px)', maxWidth: '1920', maxHeight: '', cropSquare: false },
  { id: 'email', label: 'Email (1280 px)', maxWidth: '1280', maxHeight: '', cropSquare: false },
  { id: 'profile', label: 'Profile picture (400×400)', maxWidth: '400', maxHeight: '400', cropSquare: true },
  { id: 'instagram-post', label: 'Instagram post (1080×1080)', maxWidth: '1080', maxHeight: '1080', cropSquare: true },
  { id: 'instagram-story', label: 'Instagram story (1080×1920)', maxWidth: '1080', maxHeight: '1920', cropSquare: false },
  { id: 'thumbnail', label: 'Thumbnail (320 px)', maxWidth: '320', maxHeight: '', cropSquare: false },
]

export function presetById(id: string): SizePreset {
  return sizePresets.find((preset) => preset.id === id) ?? sizePresets[0]!
}

export function centerCropRect(width: number, height: number): { x: number; y: number; size: number } {
  const size = Math.max(1, Math.min(Math.round(width), Math.round(height)))
  return {
    x: Math.max(0, Math.floor((width - size) / 2)),
    y: Math.max(0, Math.floor((height - size) / 2)),
    size,
  }
}
