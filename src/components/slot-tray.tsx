import { useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from 'react'
import type { Photo } from '../lib/photo-pool.ts'
import type { SlotContent } from '../lib/render-frame.ts'

type Props = {
  photos: Photo[]
  slotCount: number
  /** The whole pick list. The first `slotCount` picks are in the frame, the rest are extras. */
  picks: SlotContent[]
  /** The selected pick, counted from 0. */
  active: number
  onActive: (index: number) => void
  onPicks: Dispatch<SetStateAction<SlotContent[]>>
}

type Drag = { from: number; startX: number; startY: number; dx: number; dy: number }

/** The pick list as thumbnails: one row of tiles for the frame's slots, and under it the extras that the frame has no slot for. Drag a tile onto another to swap the two, which is also how an extra gets into the frame; a tap selects a tile for the edit bar. Tiles are told apart by their number, never by their photo, because one photo can sit in several of them. Pointer events are used because HTML drag and drop does not fire on touch screens. */
export function SlotTray({ photos, slotCount, picks, active, onActive, onPicks }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)

  const start = (index: number) => (e: PointerEvent<HTMLLIElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ from: index, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0 })
  }

  const move = (e: PointerEvent<HTMLLIElement>) => {
    if (drag) setDrag({ ...drag, dx: e.clientX - drag.startX, dy: e.clientY - drag.startY })
  }

  const end = (e: PointerEvent<HTMLLIElement>) => {
    if (!drag) return
    setDrag(null)
    if (e.type === 'pointercancel') return
    // Find the tile under the pointer by geometry: the dragged thumbnail itself sits under the pointer. The tiles of both rows, in order, line up with the pick list.
    const to = [...wrapRef.current!.querySelectorAll('li')].findIndex((item, index) => {
      const box = item.getBoundingClientRect()
      return index !== drag.from && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
    })
    if (to >= 0 && to < picks.length) {
      onPicks((all) => all.map((pick, i) => (i === drag.from ? all[to] : i === to ? all[drag.from] : pick)))
      onActive(to)
    } else if (Math.abs(drag.dx) + Math.abs(drag.dy) < 6) {
      onActive(drag.from)
    }
  }

  const tile = (index: number) => {
    const pick = picks[index]
    const photo = pick && photos.find((p) => p.id === pick.photoId)
    const dragging = drag?.from === index
    // Another copy of the selected photo. It gets a quiet mark, so it is plain that the two tiles are one photo.
    const twin = photo && index !== active && picks[active]?.photoId === pick.photoId
    return (
      <li
        key={index}
        className={[index === active && photo ? 'active' : '', twin ? 'twin' : '', dragging ? 'dragging' : ''].join(' ')}
        style={dragging ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
        onPointerDown={photo ? start(index) : undefined}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        {photo && <img className={photo.flipped ? 'flipped' : undefined} src={photo.thumbUrl} alt="" draggable={false} />}
        <span className="badge">{index + 1}</span>
      </li>
    )
  }

  return (
    <div className="trays" ref={wrapRef}>
      <ol className="tray" aria-label="Slots. Drag a photo onto another to swap them.">
        {Array.from({ length: slotCount }, (_, index) => tile(index))}
      </ol>
      {picks.length > slotCount && (
        <>
          <p className="hint">Extras: picked, but this frame has no slot for them. Drag one onto a slot to swap it in.</p>
          <ol className="tray extras" start={slotCount + 1} aria-label="Extras, not in the frame">
            {picks.slice(slotCount).map((_, index) => tile(slotCount + index))}
          </ol>
        </>
      )}
    </div>
  )
}
