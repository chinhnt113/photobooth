import { useEffect, useRef, useState, type CSSProperties, type Dispatch, type PointerEvent, type SetStateAction } from 'react'
import type { Frame } from '../lib/frames.ts'
import { loadImage, photoFile, type Photo } from '../lib/photo-pool.ts'
import { exportFrame, FILTERS, renderFrame, type FilterId, type SlotContent } from '../lib/render-frame.ts'
import { saveFiles } from '../lib/save-files.ts'
import { clampZoom, IDENTITY, panBy } from '../lib/slot-transform.ts'
import { Icon } from './icons.tsx'
import { LayoutPicker } from './layout-picker.tsx'
import { PhotoEditBar } from './photo-edit-bar.tsx'
import { SlotTray } from './slot-tray.tsx'

type Props = {
  photos: Photo[]
  frames: Frame[]
  frame: Frame
  slots: SlotContent[]
  filter: FilterId
  onFrame: (frame: Frame) => void
  onSlots: Dispatch<SetStateAction<SlotContent[]>>
  onFilter: (filter: FilterId) => void
  onFlip: (photoId: string) => void
  onOpenPool: () => void
}

const NO_IMAGES: ReadonlyMap<string, HTMLImageElement> = new Map()
const NO_FLIPS: ReadonlySet<string> = new Set()

/** Decoded full-size images, kept only for the photos that sit in a slot. */
function useSlotImages(photos: Photo[], slots: SlotContent[]) {
  const [images, setImages] = useState<ReadonlyMap<string, HTMLImageElement>>(NO_IMAGES)
  const ids = slots.map((slot) => slot.photoId)
  useEffect(() => {
    let cancelled = false
    Promise.all(
      ids.map(async (id) => [id, images.get(id) ?? (await loadImage(photos.find((p) => p.id === id)!.blob))] as const),
    ).then((entries) => !cancelled && setImages(new Map(entries)))
    return () => {
      cancelled = true
    }
    // Reload only when the set of placed photos changes, not on every zoom or pan.
  }, [ids.join()])
  return images
}

function FrameThumb({ frame }: { frame: Frame }) {
  const ref = useRef<HTMLCanvasElement>(null)
  // Fits a box 132 px wide and 96 px tall, so a horizontal strip does not stretch the list.
  const scale = Math.min(96 / frame.height, 132 / frame.width)
  useEffect(() => {
    renderFrame(ref.current!.getContext('2d')!, frame, [], NO_IMAGES, NO_FLIPS, 'none', scale)
  }, [frame, scale])
  return <canvas ref={ref} width={Math.round(frame.width * scale)} height={Math.round(frame.height * scale)} />
}

export function ComposeView({ photos, frames, frame, slots, filter, onFrame, onSlots, onFilter, onFlip, onOpenPool }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ slot: -1, pinchDistance: 0 })
  const [selected, setActive] = useState(0)
  const [, setCanvasWidth] = useState(0)
  const images = useSlotImages(photos, slots)
  // The slot the edit bar works on. A layout with fewer slots can leave the selection past the last photo.
  const active = selected < slots.length ? selected : 0
  const flipped = new Set(photos.filter((p) => p.flipped).map((p) => p.id))

  const missing = frame.slots.length - slots.length
  const complete = missing === 0 && slots.every((slot) => images.has(slot.photoId))

  // Redraw after every render. The preview uses the same routine as the export, at screen scale.
  useEffect(() => {
    const canvas = canvasRef.current!
    canvas.width = Math.min(frame.width, Math.round(canvas.clientWidth * devicePixelRatio))
    const scale = canvas.width / frame.width
    canvas.height = Math.round(frame.height * scale)
    renderFrame(canvas.getContext('2d')!, frame, slots, images, flipped, filter, scale)
  })

  useEffect(() => {
    const canvas = canvasRef.current!
    const observer = new ResizeObserver(() => setCanvasWidth(canvas.clientWidth))
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  const slotAt = (clientX: number, clientY: number) => {
    const box = canvasRef.current!.getBoundingClientRect()
    const x = ((clientX - box.left) / box.width) * frame.width
    const y = ((clientY - box.top) / box.height) * frame.height
    return frame.slots.findIndex((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)
  }

  // Both edits use functional updates, so no pointer event is lost between two renders.
  const zoomBy = (index: number, ratio: number) =>
    onSlots((all) => all.map((s, i) => (i === index ? { ...s, zoom: clampZoom(s.zoom * ratio) } : s)))

  const pan = (index: number, fx: number, fy: number) => {
    const image = images.get(slots[index]?.photoId)
    const { w, h } = frame.slots[index]
    if (image) onSlots((all) => all.map((s, i) => (i === index ? { ...s, ...panBy(s, fx, fy, image.naturalWidth, image.naturalHeight, w, h, flipped.has(s.photoId)) } : s)))
  }

  // The gesture handlers sit on the band around the frame, not on the canvas. A strip is about 160 px wide on a phone, so a second finger often lands beside it and still has to count for a pinch.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    gesture.current.pinchDistance = 0
    const hit = slotAt(e.clientX, e.clientY)
    if (pointers.current.size === 1) {
      gesture.current.slot = hit
      if (hit >= 0) setActive(hit)
    } else if (gesture.current.slot < 0) {
      // The first finger missed the photos: pinch the one under the second finger, else the selected one.
      gesture.current.slot = hit >= 0 ? hit : active
      if (hit >= 0) setActive(hit)
    }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(e.pointerId)
    const index = gesture.current.slot
    if (!previous || index < 0) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) {
      // One finger or the mouse: pan. Convert the screen distance to a fraction of the slot.
      const perPixel = frame.width / canvasRef.current!.getBoundingClientRect().width
      const { w, h } = frame.slots[index]
      pan(index, ((e.clientX - previous.x) * perPixel) / w, ((e.clientY - previous.y) * perPixel) / h)
    } else if (pointers.current.size === 2) {
      // Two fingers: zoom by the change in distance between them.
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (gesture.current.pinchDistance) zoomBy(index, distance / gesture.current.pinchDistance)
      gesture.current.pinchDistance = distance
    }
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId)
    gesture.current.pinchDistance = 0
  }

  // React registers wheel listeners as passive, so this one is attached by hand to stop the page from scrolling.
  useEffect(() => {
    const canvas = canvasRef.current!
    const onWheel = (e: WheelEvent) => {
      const index = slotAt(e.clientX, e.clientY)
      if (index < 0) return
      e.preventDefault()
      setActive(index)
      zoomBy(index, Math.exp(-e.deltaY * 0.002))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  })

  const saveFrame = async () => {
    const blob = await exportFrame(frame, slots, images, flipped, filter)
    await saveFiles([new File([blob], `photobooth-${frame.id}-${Date.now()}.png`, { type: 'image/png' })])
  }
  const savePhotos = async () => saveFiles(await Promise.all(slots.map((slot, i) => photoFile(photos.find((p) => p.id === slot.photoId)!, i))))

  const activeSlot = frame.slots[Math.min(active, frame.slots.length - 1)]
  const activeContent = slots[active]
  const activePhoto = activeContent && photos.find((p) => p.id === activeContent.photoId)
  const percent = (value: number, total: number) => `${(value / total) * 100}%`

  return (
    <section className="compose">
      <div className="viewer">
        <div className="stage-wrap" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
          <div className="stage-fit" style={{ '--ratio': frame.width / frame.height } as CSSProperties}>
            <div className="stage">
              <canvas ref={canvasRef} aria-label="Frame preview. Tap a photo to select it, drag to move it, pinch or scroll to zoom." />
              {activeContent && (
                <div
                  className="active-slot"
                  style={{
                    left: percent(activeSlot.x, frame.width),
                    top: percent(activeSlot.y, frame.height),
                    width: percent(activeSlot.w, frame.width),
                    height: percent(activeSlot.h, frame.height),
                  }}
                />
              )}
            </div>
          </div>
        </div>

        <PhotoEditBar
          index={active}
          photo={activePhoto}
          content={activeContent}
          onZoomBy={(ratio) => zoomBy(active, ratio)}
          onFlip={() => activePhoto && onFlip(activePhoto.id)}
          onReset={() => onSlots((all) => all.map((s, i) => (i === active ? { ...s, ...IDENTITY } : s)))}
        />
      </div>

      <div className="side">
        <div className="controls">
          {missing > 0 && (
            <p className="callout">
              <span>
                This frame needs {frame.slots.length} photos. Pick {missing} more in the pool.
              </span>
              <button onClick={onOpenPool}>Open pool</button>
            </p>
          )}

          <div className="group">
            <h2>Photos</h2>
            <SlotTray photos={photos} slotCount={frame.slots.length} slots={slots} active={active} onActive={setActive} onSlots={onSlots} />
            <p className="hint">Tap a photo here or on the frame to edit it. Drag one thumbnail onto another to swap them.</p>
          </div>

          <div className="group">
            <h2>Layout</h2>
            <LayoutPicker frames={frames} frame={frame} onFrame={onFrame} />
          </div>

          <div className="group">
            <h2>Frame</h2>
            <div className="frame-list">
              {frames
                .filter((f) => f.layout === frame.layout)
                .map((f) => (
                  <button key={f.id} aria-pressed={f.id === frame.id} onClick={() => onFrame(f)}>
                    <FrameThumb frame={f} />
                    {f.name}
                  </button>
                ))}
            </div>
          </div>

          <div className="group">
            <h2>Filter</h2>
            <div className="segmented" role="group" aria-label="Filter">
              {(Object.keys(FILTERS) as FilterId[]).map((id) => (
                <button key={id} aria-pressed={filter === id} onClick={() => onFilter(id)}>
                  {FILTERS[id].label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="actionbar">
          <button disabled={slots.length === 0} aria-label="Save photos" title="Save photos" onClick={savePhotos}>
            <Icon name="download" />
            <span className="wide">Save photos</span>
          </button>
          <button className="primary" disabled={!complete} onClick={saveFrame}>
            Save frame as PNG
          </button>
        </div>
      </div>
    </section>
  )
}
