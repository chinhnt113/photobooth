import { useEffect, useState } from 'react'
import { CaptureView } from './components/capture-view.tsx'
import { ComposeView } from './components/compose-view.tsx'
import { PoolView } from './components/pool-view.tsx'
import { loadFrames, type Frame } from './lib/frames.ts'
import { mirroredBlob, POOL_LIMIT, type Photo } from './lib/photo-pool.ts'
import type { FilterId, SlotContent } from './lib/render-frame.ts'
import { TABS, type Tab } from './lib/session-restore.ts'
import { clearStored, restore, saveSession, syncPhotos } from './lib/session-store.ts'
import { IDENTITY } from './lib/slot-transform.ts'

const FIRST_FRAME = '1x4-white'
const isTab = (value: unknown): value is Tab => TABS.includes(value as Tab)

export function App() {
  const [frames, setFrames] = useState<Frame[]>([])
  const [frameId, setFrameId] = useState(FIRST_FRAME)
  const [tab, setTab] = useState<Tab>('shoot')
  const [photos, setPhotos] = useState<Photo[]>([])
  // The photos picked for the frame, in slot order, each with its zoom and pan.
  const [slots, setSlots] = useState<SlotContent[]>([])
  const [filter, setFilter] = useState<FilterId>('none')
  // False when this device cannot keep the photos. `warned` hides the notice once it has been read.
  const [storageWorks, setStorageWorks] = useState(true)
  const [warned, setWarned] = useState(false)
  const storageFailed = () => setStorageWorks(false)

  // Start-up: load the frames, then bring back the photos and the frame being made, if this device kept them.
  useEffect(() => {
    loadFrames().then(async (loaded) => {
      const { photos: kept, session, failed } = await restore(loaded)
      setPhotos(kept)
      if (session) {
        setFrameId(session.frameId)
        setSlots(session.slots)
        setFilter(session.filter as FilterId)
      }
      // The browser history holds one entry per screen up to the open one, so Back walks Compose, Pool, Shoot and only then leaves the site. A reload keeps those entries and their state. A fresh visit has none, so they are made here for the restored screen.
      const open = isTab(history.state?.tab) ? history.state.tab : (session?.tab ?? 'shoot')
      if (!isTab(history.state?.tab)) {
        history.replaceState({ tab: TABS[0] }, '')
        TABS.slice(1, TABS.indexOf(open) + 1).forEach((t) => history.pushState({ tab: t }, ''))
      }
      setTab(open)
      setStorageWorks(!failed)
      setFrames(loaded)
    })
    const onPop = (event: PopStateEvent) => setTab(isTab(event.state?.tab) ? event.state.tab : 'shoot')
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  const ready = frames.length > 0

  // Keep the stored photos in line with the pool. This runs after the screen has updated, so the shutter never waits for the disk.
  useEffect(() => {
    if (ready) syncPhotos(photos).catch(storageFailed)
  }, [ready, photos])

  // Store the rest of the session a moment after the last change, so a drag or a pinch is one write, and at once when the page is hidden, which is the last moment a phone gives before it may throw the tab away.
  useEffect(() => {
    if (!ready) return
    const save = () => {
      clearTimeout(timer)
      saveSession({ frameId, slots, filter, tab, flipped: photos.filter((p) => p.flipped).map((p) => p.id) }).catch(storageFailed)
    }
    const timer = setTimeout(save, 300)
    const onHide = () => document.visibilityState === 'hidden' && save()
    document.addEventListener('visibilitychange', onHide)
    addEventListener('pagehide', save)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onHide)
      removeEventListener('pagehide', save)
    }
  }, [ready, frameId, slots, filter, tab, photos])

  const frame = frames.find((f) => f.id === frameId) ?? frames[0]
  if (!frame) return null

  /** Open a screen. Going forward adds history entries; going back uses the ones that are there, and the `popstate` listener switches the screen. */
  const go = (next: Tab) => {
    const from = TABS.indexOf(tab)
    const to = TABS.indexOf(next)
    if (to < from) return history.go(to - from)
    TABS.slice(from + 1, to + 1).forEach((t) => history.pushState({ tab: t }, ''))
    setTab(next)
  }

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

  const startOver = () => {
    photos.forEach((photo) => URL.revokeObjectURL(photo.thumbUrl))
    setPhotos([])
    setSlots([])
    setFilter('none')
    setFrameId(FIRST_FRAME)
    clearStored().catch(storageFailed)
    go('shoot')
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
            <button key={t} aria-current={tab === t ? 'step' : undefined} onClick={() => go(t)}>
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
        {!storageWorks && !warned && (
          <p className="callout notice" role="status">
            <span>This browser is not keeping your photos, so a reload or closing the tab will lose them. Save the ones you want before you leave.</span>
            <button onClick={() => setWarned(true)}>Got it</button>
          </p>
        )}
        {tab === 'shoot' && <CaptureView photos={photos} onPhotos={addPhotos} onOpenPool={() => go('pool')} />}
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
            onStartOver={startOver}
            onCompose={() => go('compose')}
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
            onOpenPool={() => go('pool')}
          />
        )}
      </main>
    </>
  )
}
