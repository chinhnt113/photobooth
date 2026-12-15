import type { Photo } from '../lib/photo-pool.ts'
import type { SlotContent } from '../lib/render-frame.ts'
import { IDENTITY, MAX_ZOOM, MIN_ZOOM } from '../lib/slot-transform.ts'
import { Icon } from './icons.tsx'

// One press of a zoom button.
const ZOOM_STEP = 1.25

type Props = {
  /** The selected slot, counted from 0, with its photo and transform. Both are missing while the slot is empty. */
  index: number
  photo: Photo | undefined
  content: SlotContent | undefined
  onZoomBy: (ratio: number) => void
  onFlip: () => void
  onReset: () => void
}

/** The controls for the selected photo, right under the frame: which photo it is, flip, reset, and zoom by buttons or slider. Every gesture on the frame has a button here, because a pinch is easy to miss on a strip that is 160 px wide. */
export function PhotoEditBar({ index, photo, content, onZoomBy, onFlip, onReset }: Props) {
  const zoom = content?.zoom ?? 1
  const untouched = !content || (zoom === IDENTITY.zoom && content.cx === IDENTITY.cx && content.cy === IDENTITY.cy)

  return (
    <div className="editbar" role="group" aria-label={photo ? `Edit photo ${index + 1}` : 'Edit photo'}>
      <p className="edit-title">
        {photo && <img className={photo.flipped ? 'flipped' : undefined} src={photo.thumbUrl} alt="" />}
        <span>
          <strong>{photo ? `Photo ${index + 1}` : 'No photo yet'}</strong>
          <small>{photo ? `Zoom ${Math.round(zoom * 100)}%${photo.flipped ? ', flipped' : ''}` : 'Pick photos in the pool.'}</small>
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
        <button className="tool" disabled={!content || zoom <= MIN_ZOOM} onClick={() => onZoomBy(1 / ZOOM_STEP)}>
          <Icon name="zoomOut" />
          Zoom out
        </button>
        <input
          type="range"
          aria-label={`Zoom of photo ${index + 1}`}
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          disabled={!content}
          value={zoom}
          onChange={(e) => onZoomBy(Number(e.target.value) / zoom)}
        />
        <button className="tool" disabled={!content || zoom >= MAX_ZOOM} onClick={() => onZoomBy(ZOOM_STEP)}>
          <Icon name="zoomIn" />
          Zoom in
        </button>
      </div>
    </div>
  )
}
