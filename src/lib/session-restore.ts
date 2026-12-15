// What may come back from a stored session. These checks are pure and know nothing about IndexedDB, so a test can feed them broken records.
//
// Stored data outlives the code that wrote it: frames get renamed, a newer build changes a shape, a write is cut short. Anything that does not read cleanly is dropped, never thrown, so a bad record can cost one photo but not the whole booth.
import { PICK_LIMIT } from './pick-list.ts'
import type { SlotContent } from './render-frame.ts'
import { clampZoom, IDENTITY } from './slot-transform.ts'

/** Raise this when the shape of the stored session changes. A session written by another version is ignored. */
export const SESSION_VERSION = 1

export const TABS = ['shoot', 'pool', 'compose'] as const
export type Tab = (typeof TABS)[number]

// A photo is stored as raw bytes, not as a Blob: older iOS Safari versions lose Blobs written to IndexedDB. Both are JPEG. The small thumbnail is stored too, so a restore shows the pool without decoding a single full-size photo.
export type StoredPhoto = { id: string; seq: number; data: ArrayBuffer; thumb: ArrayBuffer; width: number; height: number }

// `slots` is the pick list: it may name a photo more than once and may be longer than the frame has slots. The name is older than both and stays, so a session stored before they were allowed still loads.
export type Session = { frameId: string; slots: SlotContent[]; filter: string; tab: Tab; flipped: string[] }

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isSize = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0
const fraction = (value: unknown, fallback: number) => (typeof value === 'number' && value >= 0 && value <= 1 ? value : fallback)

// Every JPEG starts with these two bytes. A record that does not is not a photo this app wrote.
const isJpeg = (value: unknown): value is ArrayBuffer => {
  if (!(value instanceof ArrayBuffer) || value.byteLength < 4) return false
  const head = new Uint8Array(value, 0, 2)
  return head[0] === 0xff && head[1] === 0xd8
}

/** A stored photo record, or null when it cannot be used. */
export function readPhoto(raw: unknown): StoredPhoto | null {
  if (!isObject(raw)) return null
  const { id, seq, data, thumb, width, height } = raw
  if (typeof id !== 'string' || typeof seq !== 'number' || !isJpeg(data) || !isJpeg(thumb) || !isSize(width) || !isSize(height)) return null
  return { id, seq, data, thumb, width, height }
}

type Known = { frames: { id: string; slots: unknown[] }[]; photoIds: ReadonlySet<string>; filters: readonly string[] }

/** A stored session checked against what exists now, or null when there is none to restore. A frame that no longer exists becomes the first frame; photos that are gone leave the pick list. Repeated photos and picks beyond the frame's slots are kept as they were. */
export function readSession(raw: unknown, { frames, photoIds, filters }: Known): Session | null {
  if (!isObject(raw) || raw.v !== SESSION_VERSION) return null
  const frame = frames.find((f) => f.id === raw.frameId) ?? frames[0]
  const slots: SlotContent[] = []
  for (const slot of Array.isArray(raw.slots) ? raw.slots : []) {
    if (!isObject(slot) || typeof slot.photoId !== 'string' || !photoIds.has(slot.photoId)) continue
    slots.push({
      photoId: slot.photoId,
      zoom: typeof slot.zoom === 'number' && Number.isFinite(slot.zoom) ? clampZoom(slot.zoom) : IDENTITY.zoom,
      cx: fraction(slot.cx, IDENTITY.cx),
      cy: fraction(slot.cy, IDENTITY.cy),
    })
  }
  return {
    frameId: frame.id,
    slots: slots.slice(0, PICK_LIMIT),
    filter: filters.includes(raw.filter as string) ? (raw.filter as string) : 'none',
    tab: TABS.includes(raw.tab as Tab) ? (raw.tab as Tab) : 'shoot',
    flipped: (Array.isArray(raw.flipped) ? raw.flipped : []).filter((id): id is string => typeof id === 'string' && photoIds.has(id)),
  }
}
