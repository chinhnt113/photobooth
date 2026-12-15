import { useEffect, useRef } from 'react'
import type { Frame } from '../lib/frames.ts'

type Props = { frames: Frame[]; frame: Frame; onFrame: (frame: Frame) => void }

/** One chip per layout found in the frames folder: a small drawing of its slots over its "columns x rows" name. On a phone the row scrolls sideways. Picking a layout switches to its first frame. */
export function LayoutPicker({ frames, frame, onFrame }: Props) {
  const rowRef = useRef<HTMLDivElement>(null)
  // `frames` is sorted by layout, so the first frame of each layout gives the chips in picker order.
  const firsts = frames.filter((f, i) => frames.findIndex((other) => other.layout === f.layout) === i)

  // Keep the chosen chip in sight. Only the row scrolls: scrollIntoView would also move the page.
  useEffect(() => {
    const row = rowRef.current!
    const chip = row.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2
  }, [frame.layout])

  return (
    <div className="segmented layouts" role="group" aria-label="Layout" ref={rowRef}>
      {firsts.map((first) => {
        const [cols, rows] = first.layout.split('x')
        return (
          <button
            key={first.layout}
            aria-pressed={frame.layout === first.layout}
            aria-label={rows ? `${cols} across, ${rows} down` : first.layout}
            onClick={() => frame.layout !== first.layout && onFrame(first)}
          >
            <svg viewBox={`0 0 ${first.width} ${first.height}`} aria-hidden="true">
              <rect width={first.width} height={first.height} rx={first.width / 30} />
              {first.slots.map((slot, i) => (
                <rect key={i} className="slot" x={slot.x} y={slot.y} width={slot.w} height={slot.h} />
              ))}
            </svg>
            {first.layout}
          </button>
        )
      })}
    </div>
  )
}
