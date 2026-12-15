import { useRef, useState, type Dispatch, type PointerEvent, type SetStateAction } from 'react'
import type { Photo } from '../lib/photo-pool.ts'
import type { SlotContent } from '../lib/render-frame.ts'

type Props = {
  photos: Photo[]
  slotCount: number
  slots: SlotContent[]
  active: number
  onActive: (index: number) => void
  onSlots: Dispatch<SetStateAction<SlotContent[]>>
}

type Drag = { from: number; startX: number; startY: number; dx: number; dy: number }

/** The slots as a row of thumbnails. Drag one onto another to swap the two photos; a tap selects the slot for the edit bar. Pointer events are used because HTML drag and drop does not fire on touch screens. */
export function SlotTray({ photos, slotCount, slots, active, onActive, onSlots }: Props) {
  const listRef = useRef<HTMLOListElement>(null)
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
    // Find the slot under the pointer by geometry: the dragged thumbnail itself sits under the pointer.
    const to = [...listRef.current!.children].findIndex((item, index) => {
      const box = item.getBoundingClientRect()
      return index !== drag.from && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
    })
    if (to >= 0 && to < slots.length) {
      onSlots((all) => all.map((slot, i) => (i === drag.from ? all[to] : i === to ? all[drag.from] : slot)))
      onActive(to)
    } else if (Math.abs(drag.dx) + Math.abs(drag.dy) < 6) {
      onActive(drag.from)
    }
  }

  return (
    <ol className="tray" ref={listRef} aria-label="Slots. Drag a photo onto another slot to swap them.">
      {Array.from({ length: slotCount }, (_, index) => {
        const content = slots[index]
        const photo = content && photos.find((p) => p.id === content.photoId)
        const dragging = drag?.from === index
        return (
          <li
            key={index}
            className={[index === active && photo ? 'active' : '', dragging ? 'dragging' : ''].join(' ')}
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
      })}
    </ol>
  )
}
