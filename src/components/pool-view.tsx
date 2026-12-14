import type { Frame } from '../lib/frames.ts'
import { photoFile, type Photo } from '../lib/photo-pool.ts'
import type { SlotContent } from '../lib/render-frame.ts'
import { saveFiles } from '../lib/save-files.ts'
import { LayoutPicker } from './layout-picker.tsx'

type Props = {
  photos: Photo[]
  frames: Frame[]
  frame: Frame
  slots: SlotContent[]
  onFrame: (frame: Frame) => void
  onToggle: (photoId: string) => void
  onDelete: (photoId: string) => void
  onCompose: () => void
}

export function PoolView({ photos, frames, frame, slots, onFrame, onToggle, onDelete, onCompose }: Props) {
  const needed = frame.slots.length
  const picked = slots.map((slot) => photos.find((p) => p.id === slot.photoId)!)
  const ready = picked.length === needed

  return (
    <section className="pool">
      <div className="row">
        <LayoutPicker frames={frames} frame={frame} onFrame={onFrame} />
      </div>
      <div className="row">
        <p className="status">
          {ready
            ? `${needed} of ${needed} picked. Tap a photo to unpick it.`
            : `Pick ${needed - picked.length} more: ${picked.length} of ${needed} picked.`}
        </p>
        <button disabled={picked.length === 0} onClick={() => saveFiles(picked.map(photoFile))}>
          Save picked photos
        </button>
        <button className="primary" disabled={!ready} onClick={onCompose}>
          Compose
        </button>
      </div>

      {photos.length === 0 && <p className="hint">The pool is empty. Shoot or upload photos first.</p>}
      <ul className="grid">
        {photos.map((photo, index) => {
          const order = slots.findIndex((slot) => slot.photoId === photo.id)
          return (
            <li key={photo.id} className={order >= 0 ? 'picked' : undefined}>
              <button
                className="thumb"
                aria-pressed={order >= 0}
                aria-label={`Photo ${index + 1}`}
                disabled={order < 0 && ready}
                onClick={() => onToggle(photo.id)}
              >
                <img src={photo.thumbUrl} alt="" />
                {order >= 0 && <span className="badge">{order + 1}</span>}
              </button>
              <button className="corner save" aria-label={`Save photo ${index + 1}`} title="Save" onClick={() => saveFiles([photoFile(photo, index)])}>
                ↓
              </button>
              <button className="corner delete" aria-label={`Delete photo ${index + 1}`} title="Delete" onClick={() => onDelete(photo.id)}>
                ×
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
