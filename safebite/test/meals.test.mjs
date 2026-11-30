// The meal log's bowel movement box: only whole numbers 0-30 are stored (firestore.rules checks the same).
// Run from safebite/: node --experimental-strip-types --test "test/*.mjs"
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseCount } from '../src/lib/meals.ts'

test('bowel movement counts outside 0-30 or not whole are left out', () => {
  assert.equal(parseCount('3'), 3)
  assert.equal(parseCount('0'), 0)
  for (const bad of ['', ' ', '-1', '31', '2.5', 'abc']) assert.equal(parseCount(bad), undefined, bad)
})
