import { useRef } from 'react'
import type { Frame } from '../lib/frames.ts'
import { photoFile, type Photo } from '../lib/photo-pool.ts'
import { listNumbers, overPickWarning, PICK_LIMIT, positionsOf } from '../lib/pick-list.ts'
import type { SlotContent } from '../lib/render-frame.ts'
import { saveFiles } from '../lib/save-files.ts'
import { Icon, Mascot } from './icons.tsx'
import { LayoutPicker } from './layout-picker.tsx'

type Props = {
  photos: Photo[]
  frames: Frame[]
  frame: Frame
  picks: SlotContent[]
  onFrame: (frame: Frame) => void
  /** A tap on the photo: pick it once, or take every copy of it out. */
  onToggle: (photoId: string) => void
  /** Put the photo in the pick list one more time. */
  onAddCopy: (photoId: string) => void
  /** Take the last copy of the photo out of the pick list. */
  onRemoveCopy: (photoId: string) => void
  onFlip: (photoId: string) => void
  onDelete: (photoId: string) => void
  /** Deletes every photo and the frame being made, from the screen and from the device. */
  onStartOver: () => void
  onCompose: () => void
}

// A second tap on the same card this soon after the first is a slip of the finger, not a decision. Phones call two taps a double tap when they are about 300 ms apart or less.
const SLIP_MS = 400
// A card shows this many places as numbers and sums up the rest, so the numbers never reach the copy buttons on a 320 px phone. The button's label still names every place.
const PLACES_SHOWN = 6

export function PoolView({ photos, frames, frame, picks, onFrame, onToggle, onAddCopy, onRemoveCopy, onFlip, onDelete, onStartOver, onCompose }: Props) {
  const confirm = useRef<HTMLDialogElement>(null)
  const needed = frame.slots.length
  const full = picks.length >= PICK_LIMIT
  const over = overPickWarning(picks.length, needed)
  // Each picked photo once, however many copies of it are in the list.
  const pickedPhotos = [...new Set(picks.map((pick) => pick.photoId))].map((id) => photos.find((p) => p.id === id)!)

  // Picking a photo puts its copy buttons where the finger just was. A double tap would otherwise pick the photo and add a copy, or pick it and unpick it, in one slip. So after a tap on a card, that card ignores taps for a moment. Other cards answer at once, so picking four photos in a row stays fast.
  const lastTap = useRef({ id: '', at: 0 })
  const tap = (id: string, act: () => void) => () => {
    const now = performance.now()
    if (lastTap.current.id === id && now - lastTap.current.at < SLIP_MS) return
    lastTap.current = { id, at: now }
    act()
  }

  return (
    <section className="pool">
      <div className="pool-head">
        <h2 className="title">{needed === 1 ? 'Pick 1 photo' : `Pick ${needed} photos`}</h2>
        {photos.length > 0 && (
          <button className="start-over" aria-label="Start over" title="Start over" onClick={() => confirm.current?.showModal()}>
            <Icon name="trash" />
            <span>Start over</span>
          </button>
        )}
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
          // Every place this photo holds in the pick list. Places past the frame's slots are extras.
          const places = positionsOf(picks, photo.id)
          const copies = places.length
          const inFrame = copies > 0 && places[0] < needed
          const name = `photo ${index + 1}`
          return (
            <li key={photo.id} className={inFrame ? 'picked' : copies ? 'picked spare' : undefined}>
              <div className="photo">
                <button
                  className="thumb"
                  aria-pressed={copies > 0}
                  aria-label={copies ? `Photo ${index + 1}, picked as number ${listNumbers(places.map((place) => place + 1))}. Tap to unpick.` : `Photo ${index + 1}`}
                  disabled={copies === 0 && full}
                  onClick={tap(photo.id, () => onToggle(photo.id))}
                >
                  <img className={photo.flipped ? 'flipped' : undefined} src={photo.thumbUrl} alt="" />
                </button>
                {copies > 0 && (
                  <>
                    <span className="places" aria-hidden="true">
                      {places.slice(0, PLACES_SHOWN).map((place) => (
                        <b key={place} className={place < needed ? 'badge' : 'badge spare'}>
                          {place + 1}
                        </b>
                      ))}
                      {copies > PLACES_SHOWN && <b className="badge spare">+{copies - PLACES_SHOWN}</b>}
                    </span>
                    {/* The copy buttons sit apart from the tap that picks: adding a copy is its own press, and so is taking one copy back. A tap on the photo itself takes all of them out. */}
                    <div className="copies" role="group" aria-label={`Copies of ${name}`}>
                      {copies > 1 && (
                        <button aria-label={`Use ${name} one time less`} title="One copy less" onClick={tap(photo.id, () => onRemoveCopy(photo.id))}>
                          <Icon name="minus" />
                        </button>
                      )}
                      {copies > 1 && <span className="times">{copies}×</span>}
                      <button className={copies === 1 ? 'worded' : undefined} aria-label={`Use ${name} again`} title="Use again" disabled={full} onClick={tap(photo.id, () => onAddCopy(photo.id))}>
                        <Icon name="plus" />
                        {copies === 1 && 'Use again'}
                      </button>
                    </div>
                  </>
                )}
              </div>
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

      {/* The photos now outlive the tab, so emptying the booth is a choice the user makes, and one that asks first. */}
      <dialog ref={confirm} className="confirm" aria-labelledby="start-over-title">
        <Mascot />
        <h2 id="start-over-title">Start over?</h2>
        <p>
          This deletes {photos.length === 1 ? 'the photo' : `all ${photos.length} photos`} in the pool and the frame you were making from this device. Photos you already saved stay where you saved them.
        </p>
        <form method="dialog">
          <button>Keep them</button>
          <button className="primary" onClick={onStartOver}>
            Delete everything
          </button>
        </form>
      </dialog>

      <div className="actionbar">
        {/* More picked than the frame holds is allowed. This says what happens to the rest; it does not block the next step. */}
        {over && (
          <p className="over" role="status">
            {over}
          </p>
        )}
        <div className="pips" aria-hidden="true">
          {frame.slots.map((_, index) => (
            <i key={index} className={index < picks.length ? 'on' : undefined} />
          ))}
        </div>
        <p className="status" role="status">
          <strong>{over ? `${picks.length} picked` : `${picks.length} of ${needed} picked`}</strong>
          <span>
            {full
              ? `${PICK_LIMIT} picks is the most.`
              : over
                ? `${picks.length - needed} extra.`
                : picks.length === needed
                  ? 'Tap a photo to unpick it.'
                  : `Pick ${needed - picks.length} more.`}
          </span>
        </p>
        <button disabled={picks.length === 0} aria-label="Save picked photos" title="Save picked photos" onClick={async () => saveFiles(await Promise.all(pickedPhotos.map(photoFile)))}>
          <Icon name="download" />
          <span className="wide">Save picked</span>
        </button>
        <button className="primary" disabled={picks.length < needed} onClick={onCompose}>
          Compose
          <Icon name="arrow" />
        </button>
      </div>
    </section>
  )
}
