// The booth's memory on this device: every pool photo and the state of the frame being made, kept in IndexedDB so a reload, a back swipe or a tab the phone threw away does not lose them. Nothing here leaves the device.
//
// Every write is queued behind the one before it and runs in the background. Callers do not wait for a write before taking the next shot, and a write that fails leaves the photo in memory, where it worked before this file existed.
import type { Frame } from './frames.ts'
import type { Photo } from './photo-pool.ts'
import { FILTERS } from './render-frame.ts'
import { readPhoto, readSession, SESSION_VERSION, type Session, type StoredPhoto } from './session-restore.ts'

const DB_NAME = 'photobooth'
// Raise this, and handle the old stores in `onupgradeneeded`, when the stores themselves change.
const DB_VERSION = 1
const PHOTOS = 'photos'
const SESSION = 'session'
const SESSION_KEY = 'current'

let database: Promise<IDBDatabase> | undefined

// `indexedDB.open` throws at once where storage is blocked, and fires `error` in some private windows. Both end up as a rejected promise.
const open = () =>
  (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(PHOTOS, { keyPath: 'id' })
      request.result.createObjectStore(SESSION)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('IndexedDB is blocked'))
  }))

/** One transaction over both stores. It resolves when the data is committed, and rejects when the browser refuses it, a full disk included. */
async function transact<T>(mode: IDBTransactionMode, work: (photos: IDBObjectStore, session: IDBObjectStore) => T): Promise<T> {
  const tx = (await open()).transaction([PHOTOS, SESSION], mode)
  const result = work(tx.objectStore(PHOTOS), tx.objectStore(SESSION))
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction failed'))
  })
  return result
}

// Writes run one after the other, so a delete can never overtake the write of the photo it deletes.
let queue: Promise<unknown> = Promise.resolve()
function enqueue<T>(write: () => Promise<T>): Promise<T> {
  const done = queue.then(write)
  queue = done.catch(() => {})
  return done
}

// The ids that are stored or on their way to the store, and the position the next new photo gets.
const stored = new Set<string>()
let nextSeq = 0

export type Restored = { photos: Photo[]; session: Session | null; failed: boolean }
let restored: Promise<Restored> | undefined

/** Read back the stored photos, in the order they were taken, and the stored session. Never rejects: when storage cannot be read the booth starts empty and `failed` is true. */
export function restore(frames: Frame[]): Promise<Restored> {
  return (restored ??= (async () => {
    try {
      // `getAll` and `getAllKeys` both come back in key order, so the two lists line up.
      const [photoRequest, keyRequest, sessionRequest] = await transact('readonly', (photos, session) => [photos.getAll(), photos.getAllKeys(), session.get(SESSION_KEY)] as const)
      const records = (photoRequest.result as unknown[]).map(readPhoto)
      const good = records.filter((record): record is StoredPhoto => record !== null).sort((a, b) => a.seq - b.seq)
      // Records this build cannot read are removed, so they do not take up space for ever.
      const unreadable = keyRequest.result.filter((_, index) => records[index] === null)
      if (unreadable.length) enqueue(() => transact('readwrite', (photos) => unreadable.forEach((key) => photos.delete(key)))).catch(() => {})
      good.forEach((photo) => stored.add(photo.id))
      nextSeq = Math.max(0, ...good.map((photo) => photo.seq + 1))
      const session = readSession(sessionRequest.result, { frames, photoIds: stored, filters: Object.keys(FILTERS) })
      const flipped = new Set(session?.flipped)
      const photos = good.map(({ id, data, thumb, width, height }) => {
        // Only the thumbnail gets an object URL now. The full-size bytes are decoded later, and only for photos placed in a frame.
        const thumbBlob = new Blob([thumb], { type: 'image/jpeg' })
        return { id, blob: new Blob([data], { type: 'image/jpeg' }), thumb: thumbBlob, thumbUrl: URL.createObjectURL(thumbBlob), width, height, flipped: flipped.has(id) }
      })
      return { photos, session, failed: false }
    } catch {
      return { photos: [], session: null, failed: true }
    }
  })())
}

let askedToPersist = false

/** Bring the store in line with the pool: write the photos that are new, delete the ones that left. Rejects when a write fails; the pool in memory is not touched either way. */
export function syncPhotos(pool: Photo[]): Promise<unknown> {
  const inPool = new Set(pool.map((photo) => photo.id))
  const added = pool.filter((photo) => !stored.has(photo.id))
  const removed = [...stored].filter((id) => !inPool.has(id))
  if (added.length + removed.length === 0) return Promise.resolve()
  removed.forEach((id) => stored.delete(id))
  const writes = added.map((photo) => {
    stored.add(photo.id)
    const seq = nextSeq++
    return enqueue(async () => {
      const [data, thumb] = await Promise.all([photo.blob.arrayBuffer(), photo.thumb.arrayBuffer()])
      await transact('readwrite', (photos) => photos.put({ id: photo.id, seq, data, thumb, width: photo.width, height: photo.height } satisfies StoredPhoto))
    })
  })
  if (removed.length) writes.push(enqueue(() => transact('readwrite', (photos) => removed.forEach((id) => photos.delete(id)))))
  // Ask the browser not to clear this site's data when the device runs low on space. It may say no, and that is not an error.
  if (added.length && !askedToPersist) {
    askedToPersist = true
    navigator.storage?.persist?.().catch(() => {})
  }
  return Promise.all(writes)
}

export const saveSession = (session: Session) => enqueue(() => transact('readwrite', (_, store) => store.put({ v: SESSION_VERSION, ...session }, SESSION_KEY)))

/** Delete every stored photo and the stored session from this device. */
export function clearStored() {
  stored.clear()
  return enqueue(() =>
    transact('readwrite', (photos, session) => {
      photos.clear()
      session.clear()
    }),
  )
}
