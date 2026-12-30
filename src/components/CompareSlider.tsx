import { useId, useState } from 'react'

export function CompareSlider({
  beforeUrl,
  afterUrl,
  afterLabel = 'Converted',
}: {
  beforeUrl: string
  afterUrl: string
  afterLabel?: string
}) {
  const labelId = useId()
  const [position, setPosition] = useState(50)

  function move(next: number) {
    setPosition(Math.min(100, Math.max(0, Math.round(next))))
  }

  return (
    <div className="flex flex-col gap-2">
      <p id={labelId} className="text-sm font-semibold">
        Compare original and converted
      </p>
      <div
        className="relative overflow-hidden rounded-box border border-base-300 bg-base-200"
        onPointerDown={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          move(((event.clientX - box.left) / box.width) * 100)
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
          const box = event.currentTarget.getBoundingClientRect()
          move(((event.clientX - box.left) / box.width) * 100)
        }}
      >
        <img src={afterUrl} alt={afterLabel} className="block h-auto w-full" />
        <img
          src={beforeUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-contain"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-primary"
          style={{ left: `${position}%` }}
          aria-hidden="true"
        />
      </div>
      <label className="flex flex-col gap-1 text-sm" htmlFor={`${labelId}-range`}>
        <span className="sr-only">Comparison position</span>
        <input
          id={`${labelId}-range`}
          className="range range-primary"
          type="range"
          min={0}
          max={100}
          value={position}
          aria-labelledby={labelId}
          aria-valuetext={`${position}% original, ${100 - position}% converted`}
          onChange={(event) => move(Number(event.target.value))}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
              event.preventDefault()
              move(position - 2)
            }
            if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
              event.preventDefault()
              move(position + 2)
            }
            if (event.key === 'Home') {
              event.preventDefault()
              move(0)
            }
            if (event.key === 'End') {
              event.preventDefault()
              move(100)
            }
          }}
        />
      </label>
      <p className="text-xs text-base-content/70">
        Drag the slider, or use the arrow keys. Left shows more of the original. Right shows more of the converted image.
      </p>
    </div>
  )
}
