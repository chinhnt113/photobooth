import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IDENTITY, panBy, sourceCrop } from './slot-transform.ts'

// A 1600x1200 photo in the 540x390 slot of the four-slot strip.
const IW = 1600
const IH = 1200
const SW = 540
const SH = 390

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`)

test('identity covers the slot and centres the photo', () => {
  const c = sourceCrop(IW, IH, SW, SH, IDENTITY)
  near(c.w, 1600)
  near(c.h, (1600 * SH) / SW)
  near(c.x, 0)
  near(c.y, (1200 - c.h) / 2)
})

test('the crop keeps the slot aspect ratio at any zoom and pan', () => {
  for (const t of [IDENTITY, { zoom: 2.5, cx: 0.1, cy: 0.9 }, { zoom: 4, cx: 1, cy: 0 }]) {
    const c = sourceCrop(IW, IH, SW, SH, t)
    near(c.w / c.h, SW / SH)
  }
})

test('zoom 2 halves the crop around the same centre', () => {
  const c = sourceCrop(IW, IH, SW, SH, { zoom: 2, cx: 0.5, cy: 0.5 })
  near(c.w, 800)
  near(c.x + c.w / 2, 800)
  near(c.y + c.h / 2, 600)
})

test('zoom is clamped to the range 1 to 4', () => {
  near(sourceCrop(IW, IH, SW, SH, { zoom: 0.2, cx: 0.5, cy: 0.5 }).w, 1600)
  near(sourceCrop(IW, IH, SW, SH, { zoom: 99, cx: 0.5, cy: 0.5 }).w, 400)
})

test('the crop never leaves the photo', () => {
  const c = sourceCrop(IW, IH, SW, SH, { zoom: 2, cx: 5, cy: -5 })
  near(c.x, IW - c.w)
  near(c.y, 0)
})

test('dragging by one slot width moves the crop by its own width', () => {
  const t = { zoom: 4, cx: 0.5, cy: 0.5 }
  const before = sourceCrop(IW, IH, SW, SH, t)
  const after = sourceCrop(IW, IH, SW, SH, panBy(t, 1, 0, IW, IH, SW, SH))
  near(after.x, before.x - before.w)
  near(after.y, before.y)
})

test('a drag past the edge stops at the edge, and the way back responds at once', () => {
  const edge = panBy({ zoom: 2, cx: 0.5, cy: 0.5 }, -50, 0, IW, IH, SW, SH)
  const c = sourceCrop(IW, IH, SW, SH, edge)
  near(c.x, IW - c.w)
  const back = sourceCrop(IW, IH, SW, SH, panBy(edge, 0.25, 0, IW, IH, SW, SH))
  near(back.x, IW - c.w - 0.25 * c.w)
})

test('a portrait photo in a landscape slot is cropped top and bottom', () => {
  const c = sourceCrop(1080, 1920, SW, SH, IDENTITY)
  near(c.w, 1080)
  near(c.x, 0)
  near(c.y, (1920 - c.h) / 2)
})

test('a drag moves a flipped photo with the finger, the same as an unflipped one', () => {
  const t = { zoom: 2, cx: 0.4, cy: 0.5 }
  // Where a point of the photo shows in the slot, as a fraction of the slot width. A flipped photo is drawn mirrored.
  const onScreen = (px: number, c: { x: number; w: number }, flipped: boolean) => (flipped ? 1 - (px - c.x) / c.w : (px - c.x) / c.w)
  const before = sourceCrop(IW, IH, SW, SH, t)
  for (const flipped of [false, true]) {
    const after = sourceCrop(IW, IH, SW, SH, panBy(t, 0.25, 0, IW, IH, SW, SH, flipped))
    near(onScreen(700, after, flipped) - onScreen(700, before, flipped), 0.25)
    near(after.w, before.w)
  }
})
