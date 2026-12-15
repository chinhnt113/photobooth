// One drawing routine for the on-screen preview and the print-size export. Only `scale` differs between the two, so the saved PNG shows the same crops as the preview.
import { drawBackground, type Frame } from './frames.ts'
import { sourceCrop, type SlotTransform } from './slot-transform.ts'

export type SlotContent = { photoId: string } & SlotTransform

// Each filter is a 3x4 colour matrix: one row per output channel, [r, g, b, offset].
// `ctx.filter` would be shorter, but Safari does not ship it, so the pixels are transformed by hand.
const SEPIA_MIX = 0.6
const mix = (sepia: number, identity: number) => (sepia * SEPIA_MIX + identity * (1 - SEPIA_MIX)) * 0.92
export const FILTERS = {
  none: { label: 'None', matrix: null },
  bw: {
    label: 'Black and white',
    matrix: [0.299, 0.587, 0.114, 0, 0.299, 0.587, 0.114, 0, 0.299, 0.587, 0.114, 0],
  },
  warm: { label: 'Warm', matrix: [1.1, 0, 0, 4, 0, 1.02, 0, 0, 0, 0, 0.86, 0] },
  vintage: {
    label: 'Vintage',
    matrix: [
      mix(0.393, 1), mix(0.769, 0), mix(0.189, 0), 16,
      mix(0.349, 0), mix(0.686, 1), mix(0.168, 0), 14,
      mix(0.272, 0), mix(0.534, 0), mix(0.131, 1), 10,
    ],
  },
} satisfies Record<string, { label: string; matrix: number[] | null }>
export type FilterId = keyof typeof FILTERS

function applyMatrix(pixels: Uint8ClampedArray, m: number[]) {
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i]
    const g = pixels[i + 1]
    const b = pixels[i + 2]
    pixels[i] = m[0] * r + m[1] * g + m[2] * b + m[3]
    pixels[i + 1] = m[4] * r + m[5] * g + m[6] * b + m[7]
    pixels[i + 2] = m[8] * r + m[9] * g + m[10] * b + m[11]
  }
}

/** Draw the frame onto `ctx` at `scale` times its print size. Slots without a photo get a grey placeholder. Photos whose id is in `flipped` are drawn mirrored left to right. */
export function renderFrame(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  contents: (SlotContent | undefined)[],
  images: ReadonlyMap<string, HTMLImageElement>,
  flipped: ReadonlySet<string>,
  filter: FilterId,
  scale: number,
) {
  ctx.save()
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  drawBackground(ctx, frame)
  const matrix = FILTERS[filter].matrix
  frame.slots.forEach((slot, i) => {
    const content = contents[i]
    const image = content && images.get(content.photoId)
    if (!content || !image) {
      ctx.fillStyle = '#c9c7d1'
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h)
      return
    }
    const crop = sourceCrop(image.naturalWidth, image.naturalHeight, slot.w, slot.h, content)
    ctx.save()
    if (flipped.has(content.photoId)) {
      // Mirror about the slot's vertical centre line. The crop is the same part of the photo either way, which is why a flip keeps the zoom and the position.
      ctx.translate(2 * slot.x + slot.w, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, slot.x, slot.y, slot.w, slot.h)
    ctx.restore()
    if (matrix) {
      // getImageData works in device pixels and ignores the scale set above.
      const x = Math.round(slot.x * scale)
      const y = Math.round(slot.y * scale)
      const pixels = ctx.getImageData(x, y, Math.round(slot.w * scale), Math.round(slot.h * scale))
      applyMatrix(pixels.data, matrix)
      ctx.putImageData(pixels, x, y)
    }
  })
  if (frame.radius) {
    // Rounded photo corners: paint the background again over the corner of every slot. Clipping the photo instead would let a filter recolour the background in those corners.
    ctx.save()
    ctx.beginPath()
    for (const slot of frame.slots) {
      ctx.rect(slot.x, slot.y, slot.w, slot.h)
      ctx.roundRect(slot.x, slot.y, slot.w, slot.h, frame.radius)
    }
    ctx.clip('evenodd')
    drawBackground(ctx, frame)
    ctx.restore()
  }
  if (frame.overlayImage) ctx.drawImage(frame.overlayImage, 0, 0, frame.width, frame.height)
  ctx.restore()
}

/** The whole frame as a PNG at print resolution. */
export function exportFrame(
  frame: Frame,
  contents: SlotContent[],
  images: ReadonlyMap<string, HTMLImageElement>,
  flipped: ReadonlySet<string>,
  filter: FilterId,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = frame.width
  canvas.height = frame.height
  renderFrame(canvas.getContext('2d')!, frame, contents, images, flipped, filter, 1)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'),
  )
}
