import { useEffect, useState } from 'react'
import { CaptureView } from './components/capture-view.tsx'
import { ComposeView } from './components/compose-view.tsx'
import { PoolView } from './components/pool-view.tsx'
import { loadFrames, type Frame } from './lib/frames.ts'
import { mirroredBlob, POOL_LIMIT, type Photo } from './lib/photo-pool.ts'
import type { FilterId, SlotContent } from './lib/render-frame.ts'
import { IDENTITY } from './lib/slot-transform.ts'

type Tab = 'shoot' | 'pool' | 'compose'
const TABS: Tab[] = ['shoot', 'pool', 'compose']

export function App() {
  const [frames, setFrames] = useState<Frame[]>([])
  const [frameId, setFrameId] = useState('1x4-white')
  const [tab, setTab] = useState<Tab>('shoot')
  const [photos, setPhotos] = useState<Photo[]>([])
  // The photos picked for the frame, in slot order, each with its zoom and pan.
  const [slots, setSlots] = useState<SlotContent[]>([])
  const [filter, setFilter] = useState<FilterId>('none')

  useEffect(() => {
    loadFrames().then(setFrames)
  }, [])

  const frame = frames.find((f) => f.id === frameId) ?? frames[0]
  if (!frame) return null

  // A functional update, because two quick shutter presses finish encoding in the same tick and must both land in the pool.
  const addPhotos = (added: Photo[]) =>
    setPhotos((pool) => {
      const room = Math.max(0, POOL_LIMIT - pool.length)
      added.slice(room).forEach((photo) => URL.revokeObjectURL(photo.thumbUrl))
      return [...pool, ...added.slice(0, room)]
    })

  const deletePhoto = (id: string) => {
    const photo = photos.find((p) => p.id === id)
    if (photo) URL.revokeObjectURL(photo.thumbUrl)
    setPhotos((pool) => pool.filter((p) => p.id !== id))
    setSlots((all) => all.filter((s) => s.photoId !== id))
  }

  const flipPhoto = (id: string) => {
    const photo = photos.find((p) => p.id === id)
    // Encode the mirrored copy now, so a later save hands it to the share sheet without a wait.
    if (photo && !photo.flipped) void mirroredBlob(photo.blob)
    setPhotos((pool) => pool.map((p) => (p.id === id ? { ...p, flipped: !p.flipped } : p)))
  }

  const togglePick = (id: string) =>
    setSlots((all) => {
      if (all.some((s) => s.photoId === id)) return all.filter((s) => s.photoId !== id)
      return all.length < frame.slots.length ? [...all, { photoId: id, ...IDENTITY }] : all
    })

  const chooseFrame = (next: Frame) => {
    setFrameId(next.id)
    setSlots((all) => all.slice(0, next.slots.length))
  }

  const labels: Record<Tab, string> = { shoot: 'Shoot', pool: 'Pool', compose: 'Compose' }

  return (
    <>
      <header className="top">
        <div className="brand">
          <svg className="mark" viewBox="0 0 24 24" aria-hidden="true">
            <g transform="rotate(8 12 12)">
              <rect x="6.5" y="1.5" width="11" height="21" rx="3" />
              <path d="M9 4.5h6v4H9zM9 10h6v4H9z" />
              <path className="mark-heart" d="M12 20.2c-3-2-3.4-4-2-4.8.9-.5 1.7 0 2 .8.3-.8 1.1-1.3 2-.8 1.4.8 1 2.8-2 4.8z" />
            </g>
          </svg>
          <h1>Photobooth</h1>
        </div>
        <nav className="steps" aria-label="Steps">
          {TABS.map((t, index) => (
            <button key={t} aria-current={tab === t ? 'step' : undefined} onClick={() => setTab(t)}>
              <span className="step-n">{index + 1}</span>
              {labels[t]}
              {t === 'pool' && photos.length > 0 && (
                <span className="count">
                  {photos.length}
                  <span className="sr"> of {POOL_LIMIT} photos</span>
                </span>
              )}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {tab === 'shoot' && <CaptureView photos={photos} onPhotos={addPhotos} onOpenPool={() => setTab('pool')} />}
        {tab === 'pool' && (
          <PoolView
            photos={photos}
            frames={frames}
            frame={frame}
            slots={slots}
            onFrame={chooseFrame}
            onToggle={togglePick}
            onFlip={flipPhoto}
            onDelete={deletePhoto}
            onCompose={() => setTab('compose')}
          />
        )}
        {tab === 'compose' && (
          <ComposeView
            photos={photos}
            frames={frames}
            frame={frame}
            slots={slots}
            filter={filter}
            onFrame={chooseFrame}
            onSlots={setSlots}
            onFilter={setFilter}
            onFlip={flipPhoto}
            onOpenPool={() => setTab('pool')}
          />
        )}
      </main>
    </>
  )
}
