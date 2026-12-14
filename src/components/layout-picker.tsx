import { layoutLabel, type Frame } from '../lib/frames.ts'

type Props = { frames: Frame[]; frame: Frame; onFrame: (frame: Frame) => void }

/** One button per layout found in the frames folder. Picking a layout switches to its first frame. */
export function LayoutPicker({ frames, frame, onFrame }: Props) {
  const layouts = [...new Set(frames.map((f) => f.layout))]
  return (
    <div className="segmented" role="group" aria-label="Layout">
      {layouts.map((layout) => (
        <button
          key={layout}
          aria-pressed={frame.layout === layout}
          onClick={() => frame.layout !== layout && onFrame(frames.find((f) => f.layout === layout)!)}
        >
          {layoutLabel(layout)}
        </button>
      ))}
    </div>
  )
}
