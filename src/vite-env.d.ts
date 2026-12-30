/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_EXTENSION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  interface HeifImage {
    get_width(): number
    get_height(): number
    display(
      target: { data: Uint8ClampedArray; width: number; height: number },
      callback: (result: { data: Uint8ClampedArray; width: number; height: number } | null) => void,
    ): void
  }

  interface HeifDecoder {
    decode(buffer: Uint8Array): HeifImage[]
  }

  interface LibHeif {
    HeifDecoder: new () => HeifDecoder
  }

  const factory: () => Promise<LibHeif> | LibHeif
  export default factory
}
