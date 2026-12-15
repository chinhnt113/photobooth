import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { frameSlots, gridSlots } from './frame-slots.ts'

const dir = new URL('../frames/', import.meta.url)
const frames = readdirSync(dir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => {
    const file = JSON.parse(readFileSync(new URL(name, dir), 'utf8'))
    return { id: name.replace('.json', ''), file, ...frameSlots(file) }
  })

test('a grid turns into slot rectangles row by row, with separate column and row gaps', () => {
  const slots = gridSlots(1200, 1800, { cols: 2, rows: 4, margin: [30, 30, 150, 30], gap: [60, 20] })
  assert.equal(slots.length, 8)
  assert.deepEqual(slots[0], { x: 30, y: 30, w: 540, h: 390 })
  assert.deepEqual(slots[1], { x: 630, y: 30, w: 540, h: 390 })
  assert.deepEqual(slots[2], { x: 30, y: 440, w: 540, h: 390 })
  assert.deepEqual(slots[7], { x: 630, y: 1260, w: 540, h: 390 })
})

test('every frame has whole-pixel slots inside its canvas that do not overlap', () => {
  for (const { id, file, layout, slots } of frames) {
    const [cols, rows] = layout.split('x').map(Number)
    assert.equal(slots.length, cols * rows, `${id}: layout ${layout} needs ${cols * rows} slots`)
    // The long edge stays where iOS Safari can still export the canvas.
    assert.ok(Math.max(file.width, file.height) <= 2400, `${id}: canvas too large`)
    slots.forEach((a, i) => {
      assert.ok([a.x, a.y, a.w, a.h].every(Number.isInteger), `${id}: slot ${i + 1} is not on whole pixels`)
      assert.ok(a.w > 0 && a.h > 0 && a.x >= 0 && a.y >= 0 && a.x + a.w <= file.width && a.y + a.h <= file.height, `${id}: slot ${i + 1} leaves the canvas`)
      for (const b of slots.slice(i + 1)) {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
        assert.ok(apart, `${id}: slot ${i + 1} overlaps another slot`)
      }
    })
  }
})

test('every overlay exists, has the size of its frame and takes its windows from the loader', () => {
  for (const { id, file } of frames) {
    if (!file.overlay) continue
    assert.ok(existsSync(new URL(file.overlay, dir)), `${id}: ${file.overlay} is missing`)
    if (!file.overlay.endsWith('.svg')) continue
    const svg = readFileSync(new URL(file.overlay, dir), 'utf8')
    assert.match(svg, new RegExp(`<svg[^>]* width="${file.width}" height="${file.height}" viewBox="0 0 ${file.width} ${file.height}"`), `${id}: overlay size differs from the frame`)
    // The loader adds the mask named "windows" from the slots. An overlay with its own copy could drift away from them.
    assert.doesNotMatch(svg, /<mask/, `${id}: overlay brings its own mask`)
  }
})

test('every layout offers at least three frames', () => {
  const count = new Map<string, number>()
  for (const { layout } of frames) count.set(layout, (count.get(layout) ?? 0) + 1)
  for (const [layout, n] of count) assert.ok(n >= 3, `layout ${layout} has only ${n} frames`)
  assert.ok(count.size >= 11)
})
