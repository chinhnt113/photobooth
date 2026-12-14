import { useEffect, useState } from 'react'
import { CaptureView } from './components/capture-view.tsx'
import { ComposeView } from './components/compose-view.tsx'
import { PoolView } from './components/pool-view.tsx'
import { loadFrames, type Frame } from './lib/frames.ts'
import { POOL_LIMIT, type Photo } from './lib/photo-pool.ts'
import type { FilterId, SlotContent } from './lib/render-frame.ts'
import { IDENTITY } from './lib/slot-transform.ts'

type Tab = 'shoot' | 'pool' | 'compose'
const TABS: Tab[] = ['shoot', 'pool', 'compose']

export function App() {
  const [frames, setFrames] = useState<Frame[]>([])
  const [frameId, setFrameId] = useState('strip4-white')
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

  const togglePick = (id: string) =>
    setSlots((all) => {
      if (all.some((s) => s.photoId === id)) return all.filter((s) => s.photoId !== id)
      return all.length < frame.slots.length ? [...all, { photoId: id, ...IDENTITY }] : all
    })

  const chooseFrame = (next: Frame) => {
    setFrameId(next.id)
    setSlots((all) => all.slice(0, next.slots.length))
  }

  const labels: Record<Tab, string> = {
    shoot: 'Shoot',
    pool: `Pool ${photos.length}/${POOL_LIMIT}`,
    compose: 'Compose',
  }

  return (
    <>
      <header className="top">
        <h1>Photobooth</h1>
        <nav>
          {TABS.map((t) => (
            <button key={t} className="tab" aria-current={tab === t ? 'page' : undefined} onClick={() => setTab(t)}>
              {labels[t]}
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
            onOpenPool={() => setTab('pool')}
          />
        )}
      </main>
    </>
  )
}
