import type { Frame } from '../lib/frames.ts'
import { photoFile, type Photo } from '../lib/photo-pool.ts'
import type { SlotContent } from '../lib/render-frame.ts'
import { saveFiles } from '../lib/save-files.ts'
import { Icon, Mascot } from './icons.tsx'
import { LayoutPicker } from './layout-picker.tsx'

type Props = {
  photos: Photo[]
  frames: Frame[]
  frame: Frame
  slots: SlotContent[]
  onFrame: (frame: Frame) => void
  onToggle: (photoId: string) => void
  onFlip: (photoId: string) => void
  onDelete: (photoId: string) => void
  onCompose: () => void
}

export function PoolView({ photos, frames, frame, slots, onFrame, onToggle, onFlip, onDelete, onCompose }: Props) {
  const needed = frame.slots.length
  const picked = slots.map((slot) => photos.find((p) => p.id === slot.photoId)!)
  const ready = picked.length === needed

  return (
    <section className="pool">
      <div className="pool-head">
        <h2 className="title">{needed === 1 ? 'Pick 1 photo' : `Pick ${needed} photos`}</h2>
        <LayoutPicker frames={frames} frame={frame} onFrame={onFrame} />
      </div>

      {photos.length === 0 && (
        <p className="empty">
          <Mascot />
          The pool is empty. Shoot or upload photos first.
        </p>
      )}
      <ul className="sheet">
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
                <img className={photo.flipped ? 'flipped' : undefined} src={photo.thumbUrl} alt="" />
                {order >= 0 && <span className="badge">{order + 1}</span>}
              </button>
              <div className="rebate">
                <span className="frame-no" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <button aria-label={`Flip photo ${index + 1}`} aria-pressed={photo.flipped} title="Flip" onClick={() => onFlip(photo.id)}>
                  <Icon name="mirror" />
                </button>
                <button aria-label={`Save photo ${index + 1}`} title="Save" onClick={async () => saveFiles([await photoFile(photo, index)])}>
                  <Icon name="download" />
                </button>
                <button aria-label={`Delete photo ${index + 1}`} title="Delete" onClick={() => onDelete(photo.id)}>
                  <Icon name="close" />
                </button>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="actionbar">
        <div className="pips" aria-hidden="true">
          {frame.slots.map((_, index) => (
            <i key={index} className={index < picked.length ? 'on' : undefined} />
          ))}
        </div>
        <p className="status" role="status">
          <strong>
            {picked.length} of {needed} picked
          </strong>
          <span>{ready ? 'Tap a photo to unpick it.' : `Pick ${needed - picked.length} more.`}</span>
        </p>
        <button disabled={picked.length === 0} aria-label="Save picked photos" title="Save picked photos" onClick={async () => saveFiles(await Promise.all(picked.map(photoFile)))}>
          <Icon name="download" />
          <span className="wide">Save picked</span>
        </button>
        <button className="primary" disabled={!ready} onClick={onCompose}>
          Compose
          <Icon name="arrow" />
        </button>
      </div>
    </section>
  )
}
