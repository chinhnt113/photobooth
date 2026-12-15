// Where the photos sit in a frame. A frame file either lists its slot rectangles or describes a grid, and the grid form also names the layout.
import type { Rect } from './slot-transform.ts'

export type Grid = {
  cols: number
  rows: number
  /** Space around the block of photos: top, right, bottom, left. */
  margin: [number, number, number, number]
  /** Space between photos, or [between columns, between rows]. */
  gap: number | [number, number]
}

export type SlotSource = { layout: string; slots: Rect[] } | { grid: Grid }

/** The slot rectangles of a grid, row by row from the top left. */
export function gridSlots(width: number, height: number, { cols, rows, margin: [top, right, bottom, left], gap }: Grid): Rect[] {
  const [gapX, gapY] = typeof gap === 'number' ? [gap, gap] : gap
  const w = (width - left - right - gapX * (cols - 1)) / cols
  const h = (height - top - bottom - gapY * (rows - 1)) / rows
  return Array.from({ length: cols * rows }, (_, i) => ({ x: left + (i % cols) * (w + gapX), y: top + Math.floor(i / cols) * (h + gapY), w, h }))
}

/** The layout id and the slots of a frame file. A layout id reads "columns x rows", so 1x4 is the vertical strip of four. */
export function frameSlots(file: { width: number; height: number } & SlotSource): { layout: string; slots: Rect[] } {
  if ('grid' in file) return { layout: `${file.grid.cols}x${file.grid.rows}`, slots: gridSlots(file.width, file.height, file.grid) }
  return { layout: file.layout, slots: file.slots }
}
