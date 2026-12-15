import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addPick, listNumbers, overPickWarning, PICK_LIMIT, positionsOf, removeLastCopy, togglePhoto } from './pick-list.ts'

const pick = (photoId: string, zoom = 1) => ({ photoId, zoom, cx: 0.5, cy: 0.5 })

test('a tap picks a photo once, and a tap on a picked photo takes every copy out', () => {
  const once = togglePhoto([pick('a')], 'b')
  assert.deepEqual(once, [pick('a'), pick('b')])
  assert.deepEqual(togglePhoto([pick('b'), pick('a'), pick('b', 2)], 'b'), [pick('a')])
})

test('a copy goes to the end with a fresh zoom, and the earlier copy keeps its own', () => {
  assert.deepEqual(addPick([pick('a', 3), pick('b')], 'a'), [pick('a', 3), pick('b'), pick('a')])
})

test('removing one copy takes the last one and leaves the others where they were', () => {
  const picks = [pick('a', 3), pick('b'), pick('a', 2), pick('c')]
  assert.deepEqual(removeLastCopy(picks, 'a'), [pick('a', 3), pick('b'), pick('c')])
  assert.deepEqual(removeLastCopy(picks, 'gone'), picks)
})

test('the list stops at the limit', () => {
  const full = Array.from({ length: PICK_LIMIT }, () => pick('a'))
  assert.equal(addPick(full, 'b'), full)
  assert.equal(togglePhoto(full, 'b'), full)
})

test('a photo knows every place it holds', () => {
  assert.deepEqual(positionsOf([pick('a'), pick('b'), pick('a')], 'a'), [0, 2])
  assert.deepEqual(positionsOf([pick('a')], 'b'), [])
})

test('the warning names both numbers, and there is none while everything fits', () => {
  assert.equal(overPickWarning(6, 4), '6 picked, this frame holds 4. The first 4 are used.')
  assert.equal(overPickWarning(3, 1), '3 picked, this frame holds 1. The first one is used.')
  assert.equal(overPickWarning(4, 4), '')
  assert.equal(overPickWarning(2, 4), '')
})

test('slot numbers read as a sentence', () => {
  assert.deepEqual([[1], [1, 3], [1, 3, 5]].map(listNumbers), ['1', '1 and 3', '1, 3 and 5'])
})
