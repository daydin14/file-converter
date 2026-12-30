import { describe, expect, it } from 'vitest'
import { centerCropRect, presetById, sizePresets } from './presets'

describe('size presets', () => {
  it('fills the requested max width and height', () => {
    expect(presetById('web')).toMatchObject({ maxWidth: '1920', maxHeight: '', cropSquare: false })
    expect(presetById('email')).toMatchObject({ maxWidth: '1280', cropSquare: false })
    expect(presetById('profile')).toMatchObject({ maxWidth: '400', maxHeight: '400', cropSquare: true })
    expect(presetById('instagram-post')).toMatchObject({ maxWidth: '1080', maxHeight: '1080', cropSquare: true })
    expect(presetById('instagram-story')).toMatchObject({ maxWidth: '1080', maxHeight: '1920', cropSquare: false })
    expect(presetById('thumbnail')).toMatchObject({ maxWidth: '320', cropSquare: false })
    expect(presetById('original')).toMatchObject({ maxWidth: '', maxHeight: '', cropSquare: false })
    expect(sizePresets).toHaveLength(7)
  })

  it('center-crops to the shorter side', () => {
    expect(centerCropRect(800, 400)).toEqual({ x: 200, y: 0, size: 400 })
    expect(centerCropRect(300, 500)).toEqual({ x: 0, y: 100, size: 300 })
  })
})
