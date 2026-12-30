import { DataPage } from '../pages/DataPage'

export function DataTool({ files = [] }: { files?: File[] }) {
  return <DataPage compact initialFiles={files} />
}
