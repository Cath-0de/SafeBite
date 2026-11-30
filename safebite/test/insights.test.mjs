// Trigger-food patterns from the meal log (lib/insights.ts).
// Run from safebite/: node --experimental-strip-types --test "test/*.mjs"
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alsoInBadMeals, eatenTogether, findPatterns, mealsBehind, sameNames, strengthOf } from '../src/lib/insights.ts'

const log = (ingredients, symptomScore, later) => ({
  mealDescription: ingredients.join(' + '),
  ingredients,
  symptomScore,
  ...(later !== undefined && { followUp: { symptomScore: later, onset: '4h' } }),
})

test('too few meals with ingredients shows no patterns', () => {
  const r = findPatterns([log(['milk'], 9), log(['milk'], 9), log(['rice'], 0), { mealDescription: 'x', symptomScore: 5 }])
  assert.deepEqual(r, { triggers: [], safe: [], counted: 3 })
})

test('an ingredient in worse meals is a trigger, one in better meals is safe', () => {
  const logs = [
    log(['milk', 'bread'], 8),
    log(['milk', 'rice'], 9),
    log(['milk'], 2, 7), // the later check-in was worse, and that's what counts
    log(['rice', 'chicken'], 1),
    log(['rice', 'chicken'], 0),
    log(['chicken', 'bread'], 2),
  ]
  const { triggers, safe, counted } = findPatterns(logs)
  assert.equal(counted, 6)
  assert.deepEqual(triggers.map((p) => p.ingredient), ['milk'])
  assert.equal(triggers[0].withIt, 8)
  assert.equal(triggers[0].without, 1)
  assert.deepEqual(safe.map((p) => p.ingredient), ['chicken', 'rice'])
  // bread is in only 2 meals, too few to count
  assert.ok(![...triggers, ...safe].some((p) => p.ingredient === 'bread'))
  assert.deepEqual(mealsBehind(logs, triggers).map((l) => l.symptomScore), [9, 8, 2])
})

test('an ingredient in every meal has nothing to compare against', () => {
  const logs = [9, 0, 9, 0, 9].map((s) => log(['salt', s ? 'milk' : 'rice'], s))
  assert.ok(!findPatterns(logs).triggers.some((p) => p.ingredient === 'salt'))
})

test('when symptoms start comes from check-ins that were worse, and foods eaten together are flagged', () => {
  const logs = [
    log(['kale', 'almonds'], 3, 8),
    log(['kale', 'almonds'], 3, 8),
    log(['kale'], 5),
    log(['almonds'], 8, 3), // the check-in was better, so it says nothing about when
    log(['rice'], 0),
    log(['rice'], 0),
    log(['rice'], 0),
  ]
  const { triggers } = findPatterns(logs)
  const kale = triggers.find((p) => p.ingredient === 'kale')
  assert.equal(kale.onset, '4h')
  assert.equal(strengthOf(kale), 'Early sign')
  assert.deepEqual(eatenTogether(logs, triggers), [{ foods: ['almonds', 'kale'], meals: 2 }])
})

test('a food whose bad meals all had another trigger points at that one', () => {
  const logs = [
    log(['chickpeas', 'tahini'], 8),
    log(['chickpeas', 'sesame seeds'], 8),
    log(['bagel', 'sesame seeds'], 8),
    log(['sushi', 'sesame seeds'], 8),
    log(['chickpeas', 'potatoes'], 0),
    log(['rice'], 0),
    log(['rice'], 0),
  ]
  const { triggers } = findPatterns(logs)
  const chickpeas = triggers.find((p) => p.ingredient === 'chickpeas')
  assert.equal(alsoInBadMeals(logs, chickpeas, triggers), 'sesame seeds')
  assert.equal(alsoInBadMeals(logs, triggers.find((p) => p.ingredient === 'sesame seeds'), triggers), undefined)
})

test('typed variations of a food count as one', () => {
  const logs = sameNames([log(['eggs', 'yoghurt'], 8), log(['egg', 'tomatoes'], 8), log(['yogurt', 'hummus'], 0), log(['tomato'], 0)])
  assert.deepEqual(logs.map((l) => l.ingredients), [['egg', 'yogurt'], ['egg', 'tomato'], ['yogurt', 'hummus'], ['tomato']])
})
