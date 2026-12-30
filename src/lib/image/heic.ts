import { ConversionError } from '../errors'

export interface HeifImageHandle {
  get_width(): number
  get_height(): number
  display(
    target: { data: Uint8ClampedArray; width: number; height: number },
    callback: (result: { data: Uint8ClampedArray; width: number; height: number } | null) => void,
  ): void
}

export interface HeifDecoderLike {
  decode(buffer: Uint8Array): HeifImageHandle[]
}

export type HeifDecoderFactory = () => Promise<HeifDecoderLike>

let decoderFactory: HeifDecoderFactory | null = null

export function setHeifDecoderFactory(factory: HeifDecoderFactory | null): void {
  decoderFactory = factory
}

export function isHeicHeader(header: Uint8Array): boolean {
  if (header.length < 12) return false
  const brand = String.fromCharCode(header[8] ?? 0, header[9] ?? 0, header[10] ?? 0, header[11] ?? 0)
  return brand === 'heic' || brand === 'heif' || brand === 'mif1' || brand === 'msf1' || brand === 'heix'
}

export function isHeicName(name: string, type = ''): boolean {
  return /\.(heic|heif)$/i.test(name) || type === 'image/heic' || type === 'image/heif'
}

async function loadDecoder(): Promise<HeifDecoderLike> {
  if (decoderFactory) return decoderFactory()
  const imported = await import('libheif-js/libheif-wasm/libheif-bundle.mjs')
  const libheif = await imported.default()
  return new libheif.HeifDecoder()
}

export async function decodeHeic(bytes: Uint8Array): Promise<{ width: number; height: number; rgba: Uint8ClampedArray }> {
  let decoder: HeifDecoderLike
  try {
    decoder = await loadDecoder()
  } catch {
    throw new ConversionError('The HEIC decoder could not start. Export a JPG or PNG and try again.')
  }

  let images: HeifImageHandle[]
  try {
    images = decoder.decode(bytes)
  } catch {
    throw new ConversionError('This HEIC photo could not be decoded. Export a JPG or PNG and try again.')
  }

  const image = images[0]
  if (!image) {
    throw new ConversionError('This HEIC photo could not be decoded. Export a JPG or PNG and try again.')
  }

  const width = image.get_width()
  const height = image.get_height()
  if (width < 1 || height < 1) {
    throw new ConversionError('This HEIC photo has no visible pixels.')
  }

  const target = { data: new Uint8ClampedArray(width * height * 4), width, height }
  const displayed = await new Promise<{ data: Uint8ClampedArray; width: number; height: number } | null>((resolve) => {
    image.display(target, (result) => resolve(result))
  })
  if (!displayed) {
    throw new ConversionError('This HEIC photo could not be decoded. Export a JPG or PNG and try again.')
  }
  return { width: displayed.width, height: displayed.height, rgba: displayed.data }
}
