// The pick list: the photos chosen for the frame, in order.
//
// A photo may be in the list more than once, and each copy has its own zoom and position. The list may also be longer than the frame has slots. The frame shows the first picks, one per slot; the rest are extras that wait in the list until they are dragged forward or a layout with more slots is chosen. Nothing here touches the DOM, so the rules can be tested.
import type { SlotContent } from './render-frame.ts'
import { IDENTITY } from './slot-transform.ts'

/** The most picks the list holds. The largest frame has 9 slots, so this leaves room for many extras and copies, and the list still ends somewhere. The screens say so when it is reached. */
export const PICK_LIMIT = 24

/** Add one more copy of a photo at the end of the list, with a fresh zoom and position. */
export const addPick = (picks: SlotContent[], photoId: string): SlotContent[] => (picks.length < PICK_LIMIT ? [...picks, { photoId, ...IDENTITY }] : picks)

export const removeAllCopies = (picks: SlotContent[], photoId: string): SlotContent[] => picks.filter((pick) => pick.photoId !== photoId)

/** Take out the copy that was added last. The earlier copies keep their place, zoom and position. */
export function removeLastCopy(picks: SlotContent[], photoId: string): SlotContent[] {
  const last = picks.map((pick) => pick.photoId).lastIndexOf(photoId)
  return picks.filter((_, index) => index !== last)
}

/** A tap on a pool photo: pick it once, or take every copy of it out. */
export const togglePhoto = (picks: SlotContent[], photoId: string): SlotContent[] =>
  picks.some((pick) => pick.photoId === photoId) ? removeAllCopies(picks, photoId) : addPick(picks, photoId)

/** Every place a photo holds in the list, counted from 0. */
export const positionsOf = (picks: SlotContent[], photoId: string): number[] => picks.flatMap((pick, index) => (pick.photoId === photoId ? [index] : []))

/** The words shown when more is picked than the frame holds, or an empty string when everything fits. */
export function overPickWarning(picked: number, holds: number): string {
  if (picked <= holds) return ''
  return `${picked} picked, this frame holds ${holds}. ${holds === 1 ? 'The first one is used' : `The first ${holds} are used`}.`
}

/** "1", "1 and 3", "1, 3 and 5": a few slot numbers in a sentence. */
export function listNumbers(numbers: number[]): string {
  if (numbers.length < 2) return numbers.join('')
  return `${numbers.slice(0, -1).join(', ')} and ${numbers[numbers.length - 1]}`
}
