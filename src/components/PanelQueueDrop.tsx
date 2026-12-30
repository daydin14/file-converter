import { useState, type ReactNode } from 'react'
import { FiPlus } from 'react-icons/fi'

export function PanelQueueDrop({
  accept,
  multiple,
  hint,
  onFiles,
  children,
}: {
  accept: string
  multiple: boolean
  hint: string
  onFiles: (files: File[]) => void
  children: ReactNode
}) {
  const [active, setActive] = useState(false)

  return (
    <div
      className={`flex flex-col gap-2 rounded-box border border-dashed p-2 ${
        active ? 'border-primary bg-primary/10' : 'border-base-300'
      }`}
      onDragEnter={(event) => {
        event.preventDefault()
        setActive(true)
      }}
      onDragOver={(event) => {
        event.preventDefault()
        setActive(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActive(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setActive(false)
        if (event.dataTransfer.files.length > 0) onFiles([...event.dataTransfer.files])
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-base-content/70">{active ? 'Drop to add' : hint}</p>
        <label className="btn btn-sm">
          <FiPlus aria-hidden="true" className="size-4" />
          Add files
          <input
            className="sr-only"
            type="file"
            accept={accept}
            multiple={multiple}
            onChange={(event) => {
              if (event.target.files && event.target.files.length > 0) onFiles([...event.target.files])
              event.target.value = ''
            }}
          />
        </label>
      </div>
      {children}
    </div>
  )
}
