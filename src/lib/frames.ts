// Frames are data. Every JSON file in src/frames is one frame: the canvas size at print resolution, where the photos sit, a background drawn by code and an optional overlay image drawn on top of the photos.
import { frameSlots, type SlotSource } from './frame-slots.ts'
import type { Rect } from './slot-transform.ts'

export type Background =
  | { type: 'color'; color: string }
  | { type: 'gradient'; colors: string[] }
  | { type: 'checker' | 'stripes' | 'gingham' | 'dots'; colors: [string, string]; size: number }

type FrameBase = {
  name: string
  width: number
  height: number
  background: Background
  /** Corner radius of every photo, in print pixels. */
  radius?: number
}

/** `overlay` is the file name of an SVG or PNG next to the JSON, the same size as the canvas. */
type FrameFile = FrameBase & SlotSource & { overlay?: string }

export type Frame = FrameBase & { id: string; layout: string; slots: Rect[]; overlayImage?: HTMLImageElement }

// The order of the layout picker: vertical strips, grids, then horizontal strips. A layout that is not listed goes last.
const LAYOUT_ORDER = ['1x1', '1x2', '1x3', '1x4', '2x2', '2x3', '2x4', '3x2', '3x3', '3x1', '4x1']
const layoutRank = (layout: string) => LAYOUT_ORDER.indexOf(layout) + 1 || LAYOUT_ORDER.length + 1

const files = import.meta.glob<FrameFile>('../frames/*.json', { eager: true, import: 'default' })
const svgs = import.meta.glob<string>('../frames/*.svg', { eager: true, import: 'default', query: '?raw' })
const pngs = import.meta.glob<string>('../frames/*.png', { eager: true, import: 'default', query: '?url' })

const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1)

// motifs.svg holds the stickers and text styles that several overlays share. An SVG drawn as an image cannot load another file, so its <defs> block is copied into every overlay.
const motifs = svgs['../frames/motifs.svg']
const sharedDefs = motifs.slice(motifs.indexOf('<defs>') + 6, motifs.indexOf('</defs>'))

/** The overlay as an image URL. An SVG gets the shared motifs and a mask named "windows" that is transparent over the slots, so artwork drawn with mask="url(#windows)" cannot cover a photo. */
function overlayUrl(frame: Frame, file: string) {
  const svg = svgs[`../frames/${file}`]
  if (!svg) return pngs[`../frames/${file}`]
  const windows = frame.slots.map((s) => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${frame.radius ?? 0}"/>`).join('')
  const defs = `<defs>${sharedDefs}<mask id="windows"><rect width="${frame.width}" height="${frame.height}" fill="#fff"/>${windows}</mask></defs>`
  return 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/<svg[^>]*>/, (open) => open + defs))
}

/** Load every frame and decode its overlay up front, so composing and exporting keep working after the network goes away. */
export async function loadFrames(): Promise<Frame[]> {
  const frames = await Promise.all(
    Object.entries(files).map(async ([path, file]): Promise<Frame> => {
      const frame: Frame = { ...file, ...frameSlots(file), id: baseName(path).replace('.json', '') }
      if (file.overlay) {
        const url = overlayUrl(frame, file.overlay)
        if (!url) throw new Error(`Frame ${frame.id}: overlay ${file.overlay} is not in src/frames`)
        const image = new Image()
        image.src = url
        await image.decode()
        frame.overlayImage = image
      }
      return frame
    }),
  )
  return frames.sort((a, b) => layoutRank(a.layout) - layoutRank(b.layout) || a.id.localeCompare(b.id))
}

export function drawBackground(ctx: CanvasRenderingContext2D, frame: Frame) {
  const { width: w, height: h, background: bg } = frame
  if (bg.type === 'color') {
    ctx.fillStyle = bg.color
    ctx.fillRect(0, 0, w, h)
  } else if (bg.type === 'gingham') {
    // Woven check: bands of the second colour both ways at half strength, so they read darker where they cross.
    ctx.fillStyle = bg.colors[0]
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = bg.colors[1]
    ctx.globalAlpha = 0.5
    for (let x = 0; x < w; x += bg.size * 2) ctx.fillRect(x, 0, bg.size, h)
    for (let y = 0; y < h; y += bg.size * 2) ctx.fillRect(0, y, w, bg.size)
    ctx.globalAlpha = 1
  } else if (bg.type === 'dots') {
    // Polka dots, every other row shifted by half a step.
    ctx.fillStyle = bg.colors[0]
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = bg.colors[1]
    ctx.beginPath()
    for (let row = 0; row * bg.size < h + bg.size; row++) {
      for (let x = row % 2 ? bg.size / 2 : 0; x < w + bg.size; x += bg.size) {
        ctx.moveTo(x, row * bg.size)
        ctx.arc(x, row * bg.size, bg.size / 5, 0, Math.PI * 2)
      }
    }
    ctx.fill()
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
