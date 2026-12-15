import type { Photo } from '../lib/photo-pool.ts'
import { listNumbers } from '../lib/pick-list.ts'
import type { SlotContent } from '../lib/render-frame.ts'
import { IDENTITY, MAX_ZOOM, MIN_ZOOM } from '../lib/slot-transform.ts'
import { Icon } from './icons.tsx'

// One press of a zoom button.
const ZOOM_STEP = 1.25

type Props = {
  /** The selected pick, counted from 0, with its photo and transform. Both are missing while the slot is empty. */
  index: number
  photo: Photo | undefined
  content: SlotContent | undefined
  /** False for an extra: a pick the frame has no slot for. It can be flipped, but there is nothing to zoom. */
  inFrame: boolean
  /** The other slots that show the same photo, counted from 1. */
  twins: number[]
  onZoomBy: (ratio: number) => void
  onFlip: () => void
  onReset: () => void
}

/** The controls for the selected photo, right under the frame: which photo it is, flip, reset, and zoom by buttons or slider. Every gesture on the frame has a button here, because a pinch is easy to miss on a strip that is 160 px wide. */
export function PhotoEditBar({ index, photo, content, inFrame, twins, onZoomBy, onFlip, onReset }: Props) {
  const zoom = content?.zoom ?? 1
  const editable = content !== undefined && inFrame
  const untouched = !editable || (zoom === IDENTITY.zoom && content.cx === IDENTITY.cx && content.cy === IDENTITY.cy)
  // The title names the tile by its number in the tray, because two tiles can show the same photo.
  const title = !photo ? 'No photo yet' : inFrame ? `Slot ${index + 1}` : `Extra ${index + 1}`
  const detail = !photo
    ? 'Pick photos in the pool.'
    : [inFrame ? `Zoom ${Math.round(zoom * 100)}%` : 'Not in the frame', photo.flipped && 'flipped', twins.length > 0 && `also in ${twins.length === 1 ? 'slot' : 'slots'} ${listNumbers(twins)}`].filter(Boolean).join(', ')

  return (
    <div className="editbar" role="group" aria-label={photo ? `Edit ${title.toLowerCase()}` : 'Edit photo'}>
      <p className="edit-title">
        {photo && <img className={photo.flipped ? 'flipped' : undefined} src={photo.thumbUrl} alt="" />}
        <span>
          <strong>{title}</strong>
          <small>{detail}</small>
        </span>
      </p>
      <button className="tool" disabled={!photo} aria-pressed={photo?.flipped ?? false} onClick={onFlip}>
        <Icon name="mirror" />
        Flip
      </button>
      <button className="tool" disabled={untouched} onClick={onReset}>
        <Icon name="reset" />
        Reset
      </button>
      <div className="zoom-row">
        <button className="tool" disabled={!editable || zoom <= MIN_ZOOM} onClick={() => onZoomBy(1 / ZOOM_STEP)}>
          <Icon name="zoomOut" />
          Zoom out
        </button>
        <input
          type="range"
          aria-label={`Zoom of slot ${index + 1}`}
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          disabled={!editable}
          value={zoom}
          onChange={(e) => onZoomBy(Number(e.target.value) / zoom)}
        />
        <button className="tool" disabled={!editable || zoom >= MAX_ZOOM} onClick={() => onZoomBy(ZOOM_STEP)}>
          <Icon name="zoomIn" />
          Zoom in
        </button>
      </div>
    </div>
  )
}
