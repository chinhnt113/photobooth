import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readPhoto, readSession, SESSION_VERSION } from './session-restore.ts'

const jpeg = (size = 8) => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8])
  return bytes.buffer
}
const photo = { id: 'a', seq: 1, data: jpeg(), thumb: jpeg(), width: 1600, height: 1200 }
const known = {
  frames: [
    { id: '1x1-first', slots: [0] },
    { id: '2x2-daisy', slots: [0, 0, 0, 0] },
  ],
  photoIds: new Set(['a', 'b', 'c']),
  filters: ['none', 'bw'],
}
const session = { v: SESSION_VERSION, frameId: '2x2-daisy', slots: [{ photoId: 'a', zoom: 2, cx: 0.3, cy: 0.6 }], filter: 'bw', tab: 'compose', flipped: ['a'] }

test('a stored photo that reads cleanly comes back as it was', () => {
  assert.deepEqual(readPhoto(photo), photo)
})

test('an unreadable photo record is dropped, not thrown', () => {
  for (const broken of [null, 'text', {}, { ...photo, id: 7 }, { ...photo, data: new ArrayBuffer(8) }, { ...photo, data: new Blob() }, { ...photo, thumb: undefined }, { ...photo, width: 0 }, { ...photo, height: NaN }, { ...photo, seq: '1' }]) {
    assert.equal(readPhoto(broken), null)
  }
})

test('a session of this version is restored whole', () => {
  const { v, ...expected } = session
  assert.deepEqual(readSession(session, known), expected)
})

test('no session, or one from another version, restores nothing', () => {
  for (const raw of [undefined, null, 'text', {}, { ...session, v: SESSION_VERSION + 1 }]) assert.equal(readSession(raw, known), null)
})

test('a frame that no longer exists falls back to the first frame and keeps only the photos that fit it', () => {
  const restored = readSession({ ...session, frameId: 'strip4-white', slots: [{ photoId: 'a' }, { photoId: 'b' }] }, known)!
  assert.equal(restored.frameId, '1x1-first')
  assert.deepEqual(restored.slots, [{ photoId: 'a', zoom: 1, cx: 0.5, cy: 0.5 }])
})

test('slots lose deleted photos, repeats and broken numbers, and the rest keep their order', () => {
  const slots = [{ photoId: 'gone' }, { photoId: 'b', zoom: 99, cx: 'left', cy: 2 }, { photoId: 'b' }, null, { photoId: 'c', zoom: 1.5, cx: 0, cy: 1 }]
  assert.deepEqual(readSession({ ...session, slots, flipped: ['gone', 'c', 3] }, known), {
    frameId: '2x2-daisy',
    slots: [
      { photoId: 'b', zoom: 4, cx: 0.5, cy: 0.5 },
      { photoId: 'c', zoom: 1.5, cx: 0, cy: 1 },
    ],
    filter: 'bw',
    tab: 'compose',
    flipped: ['c'],
  })
})

test('an unknown filter or screen becomes the default one', () => {
  const restored = readSession({ ...session, filter: 'sepia', tab: 'print', slots: 'none' }, known)!
  assert.deepEqual([restored.filter, restored.tab, restored.slots], ['none', 'shoot', []])
})
