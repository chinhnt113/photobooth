// Frames are data. Every JSON file in src/frames is one frame: the canvas size at print resolution, the slot rectangles, a background drawn by code and an optional overlay image with transparent windows over the slots.
import type { Rect } from './slot-transform.ts'

export type Background =
  | { type: 'color'; color: string }
  | { type: 'gradient'; colors: string[] }
  | { type: 'checker'; colors: [string, string]; size: number }
  | { type: 'stripes'; colors: [string, string]; size: number }

type FrameFile = {
  name: string
  layout: string
  width: number
  height: number
  background: Background
  slots: Rect[]
  /** File name of an SVG or PNG next to the JSON, the same size as the canvas. */
  overlay?: string
}

export type Frame = FrameFile & { id: string; overlayImage?: HTMLImageElement }

const LAYOUT_LABELS: Record<string, string> = {
  'strip-3': 'Strip of 3',
  'strip-4': 'Strip of 4',
  'grid-2x2': 'Grid 2x2',
  single: 'Single',
}
export const layoutLabel = (layout: string) => LAYOUT_LABELS[layout] ?? layout

const files = import.meta.glob<FrameFile>('../frames/*.json', { eager: true, import: 'default' })
const overlays = import.meta.glob<string>('../frames/*.{svg,png}', { eager: true, import: 'default', query: '?url' })

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1)

/** Load every frame and decode its overlay up front, so composing and exporting keep working after the network goes away. */
export async function loadFrames(): Promise<Frame[]> {
  const frames = await Promise.all(
    Object.entries(files).map(async ([path, file]): Promise<Frame> => {
      const frame: Frame = { ...file, id: baseName(path).replace('.json', '') }
      if (file.overlay) {
        const url = overlays[`../frames/${file.overlay}`]
        if (!url) throw new Error(`Frame ${frame.id}: overlay ${file.overlay} is not in src/frames`)
        const image = new Image()
        image.src = url
        await image.decode()
        frame.overlayImage = image
      }
      return frame
    }),
  )
  const order = Object.keys(LAYOUT_LABELS)
  return frames.sort((a, b) => order.indexOf(a.layout) - order.indexOf(b.layout) || a.id.localeCompare(b.id))
}

export function drawBackground(ctx: CanvasRenderingContext2D, frame: Frame) {
  const { width: w, height: h, background: bg } = frame
  if (bg.type === 'color') {
    ctx.fillStyle = bg.color
    ctx.fillRect(0, 0, w, h)
  } else if (bg.type === 'gradient') {
    const gradient = ctx.createLinearGradient(0, 0, w, h)
    bg.colors.forEach((color, i) => gradient.addColorStop(i / (bg.colors.length - 1), color))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
  } else if (bg.type === 'checker') {
    for (let y = 0; y * bg.size < h; y++) {
      for (let x = 0; x * bg.size < w; x++) {
        ctx.fillStyle = bg.colors[(x + y) % 2]
        ctx.fillRect(x * bg.size, y * bg.size, bg.size, bg.size)
      }
    }
  } else {
    // Diagonal stripes: draw vertical bands on a canvas rotated by 45 degrees, wide enough to cover every corner.
    const reach = w + h
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    ctx.clip()
    ctx.rotate(Math.PI / 4)
    for (let i = 0; i * bg.size < reach * 2; i++) {
      ctx.fillStyle = bg.colors[i % 2]
      ctx.fillRect(i * bg.size - reach / 2, -reach, bg.size, reach * 2)
    }
    ctx.restore()
  }
}
