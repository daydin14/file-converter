import { ImagePage } from '../pages/ImagePage'

export function ImageTool({ files = [] }: { files?: File[] }) {
  return <ImagePage compact initialFiles={files} />
}
