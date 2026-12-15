// Zoom and pan of one photo inside one slot.
//
// A transform is resolution independent and is stored in the photo's own coordinates, flipped or not: `zoom` is a multiple of the "cover" fit, and `cx`/`cy` are the centre of the visible area as a fraction of the photo. The preview and the print-size export both call `sourceCrop` with the same transform, which is why the saved PNG matches the screen.

export type SlotTransform = { zoom: number; cx: number; cy: number }
export type Rect = { x: number; y: number; w: number; h: number }

export const MIN_ZOOM = 1
export const MAX_ZOOM = 4
export const IDENTITY: SlotTransform = { zoom: 1, cx: 0.5, cy: 0.5 }

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

export const clampZoom = (zoom: number) => clamp(zoom, MIN_ZOOM, MAX_ZOOM)

/** The rectangle of the photo, in photo pixels, that fills a slot of `sw` x `sh`. It always has the slot's aspect ratio and never leaves the photo. */
export function sourceCrop(iw: number, ih: number, sw: number, sh: number, t: SlotTransform): Rect {
  const scale = Math.max(sw / iw, sh / ih) * clampZoom(t.zoom)
  const w = sw / scale
  const h = sh / scale
  return {
    x: clamp(t.cx * iw - w / 2, 0, iw - w),
    y: clamp(t.cy * ih - h / 2, 0, ih - h),
    w,
    h,
  }
}

/** Drag the photo by a fraction of the slot size: `fx = 1` moves it one slot width to the right. A flipped photo is drawn mirrored, so the same drag moves the crop the other way across the stored picture. */
export function panBy(t: SlotTransform, fx: number, fy: number, iw: number, ih: number, sw: number, sh: number, flipped = false): SlotTransform {
  // Start from the clamped crop so a drag away from an edge responds at once.
  const c = sourceCrop(iw, ih, sw, sh, t)
  const x = clamp(c.x - (flipped ? -fx : fx) * c.w, 0, iw - c.w)
  const y = clamp(c.y - fy * c.h, 0, ih - c.h)
  return { zoom: clampZoom(t.zoom), cx: (x + c.w / 2) / iw, cy: (y + c.h / 2) / ih }
}
