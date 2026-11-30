// Trigger-food patterns from the user's own meal log (shown on Log.tsx).
// For each ingredient: the average symptom score of meals with it vs. meals
// without it. A big gap over enough meals suggests a trigger; it's a pattern in
// their diary, not a diagnosis. The AI only explains these numbers (lib/ai.ts explainPatterns).
import { ALLERGENS, allergensIn } from './allergens.ts'
import { SPELLINGS } from './allergyBank.ts'
import type { MealLog, Onset } from './schema'

const firstSpelling = new Map(SPELLINGS.flatMap((all) => all.map((word) => [word, all[0]] as const)))

// The log with each ingredient under one name, so typed variations count as one
// food: spellings ("yoghurt" → "yogurt") and plurals when the singular is also
// logged ("eggs" → "egg"). Run the log through this before everything below.
export function sameNames(logs: MealLog[]): MealLog[] {
  const spelled = (n: string) => firstSpelling.get(n) ?? n
  const all = new Set(logs.flatMap((l) => l.ingredients ?? []).map(spelled))
  const one = (n: string) => {
    const s = spelled(n)
    return [s.slice(0, -2), s.slice(0, -1)].find((x) => s.endsWith('s') && x.length > 2 && all.has(x)) ?? s
  }
  return logs.map((l) => (l.ingredients ? { ...l, ingredients: [...new Set(l.ingredients.map(one))] } : l))
}

// Fewer meals than this per ingredient (or in the whole log) is too little to call a pattern.
export const MIN_MEALS = 3
export const MIN_LOGS = 5
// Gaps smaller than this (on the 0-10 scale) are treated as noise.
const MIN_GAP = 1

export interface Pattern {
  ingredient: string
  meals: number // logged meals containing it
  withIt: number // their average symptom score, 0-10
  without: number // average of the other meals
  onset?: Onset // when symptoms most often got worse after meals with it, from the later check-ins
}

// How the meal went: the worse of the score when logged and the later check-in, since UC reactions can be delayed.
export const scoreOf = (l: MealLog) => Math.max(l.symptomScore, l.followUp?.symptomScore ?? 0)

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
const mostCommon = <T,>(xs: T[]) => xs.slice().sort((a, b) => xs.filter((x) => x === b).length - xs.filter((x) => x === a).length)[0]

// How much to trust a pattern, by how many meals it rests on.
export const strengthOf = (p: Pattern) => (p.meals >= 8 ? 'Strong pattern' : p.meals >= 5 ? 'Likely pattern' : 'Early sign')

// Ingredients linked to worse (triggers) and better (safe) meals, strongest first.
// Only meals with ingredients count. Empty lists until there are MIN_LOGS of them.
export function findPatterns(logs: MealLog[]): { triggers: Pattern[]; safe: Pattern[]; counted: number } {
  const usable = logs.filter((l) => l.ingredients?.length)
  if (usable.length < MIN_LOGS) return { triggers: [], safe: [], counted: usable.length }
  const scores = new Map<string, number[]>()
  const onsets = new Map<string, Onset[]>()
  for (const l of usable) {
    // Only check-ins that were worse than when logged say when the reaction started.
    const onset = l.followUp && l.followUp.symptomScore > l.symptomScore ? l.followUp.onset : undefined
    for (const name of new Set(l.ingredients)) {
      scores.set(name, [...(scores.get(name) ?? []), scoreOf(l)])
      if (onset) onsets.set(name, [...(onsets.get(name) ?? []), onset])
    }
  }
  const total = usable.reduce((sum, l) => sum + scoreOf(l), 0)
  const patterns: Pattern[] = []
  for (const [ingredient, s] of scores) {
    // Needs meals without it too, or there's nothing to compare against.
    if (s.length < MIN_MEALS || s.length === usable.length) continue
    const sum = s.reduce((a, b) => a + b, 0)
    patterns.push({ ingredient, meals: s.length, withIt: average(s), without: (total - sum) / (usable.length - s.length), onset: mostCommon(onsets.get(ingredient) ?? []) })
  }
  const gap = (p: Pattern) => p.withIt - p.without
  return {
    triggers: patterns.filter((p) => gap(p) >= MIN_GAP).sort((a, b) => gap(b) - gap(a)).slice(0, 5),
    safe: patterns.filter((p) => gap(p) <= -MIN_GAP).sort((a, b) => gap(a) - gap(b)).slice(0, 5),
    counted: usable.length,
  }
}

// The logged meals behind the top triggers, for the AI to explain them from (the
// "retrieval" step): each one's worst meals, plus up to 2 with it that went fine,
// since those are clues it isn't the cause ("chickpea curry was fine, hummus wasn't").
export function mealsBehind(logs: MealLog[], triggers: Pattern[], perTrigger = 3): MealLog[] {
  const picked = new Set<MealLog>()
  for (const t of triggers.slice(0, 3)) {
    const withIt = logs.filter((l) => l.ingredients?.includes(t.ingredient)).sort((a, b) => scoreOf(b) - scoreOf(a))
    withIt.slice(0, perTrigger).forEach((l) => picked.add(l))
    withIt.filter((l) => scoreOf(l) <= 3).slice(-2).forEach((l) => picked.add(l))
  }
  return [...picked]
}

// Pairs of these ingredients eaten together in at least 2 meals: either one could
// be behind the other's numbers, so the user should test them separately.
export function eatenTogether(logs: MealLog[], patterns: Pattern[]): { foods: [string, string]; meals: number }[] {
  const out: { foods: [string, string]; meals: number }[] = []
  patterns.forEach((a, i) => patterns.slice(i + 1).forEach((b) => {
    const meals = logs.filter((l) => l.ingredients?.includes(a.ingredient) && l.ingredients.includes(b.ingredient)).length
    if (meals >= 2) out.push({ foods: [a.ingredient, b.ingredient], meals })
  }))
  return out.sort((a, b) => b.meals - a.meals).slice(0, 5)
}

// Every allergy family in SafeBite's bank, to spot other names for the same thing ("tahini" for sesame).
const EVERY_ALLERGY = { allergens: ALLERGENS.map((a) => a.id) }

// Other ingredients in the log from the same allergy family as this one, with how
// those meals went, so "sesame seeds" also points at "tahini" and "sesame oil".
// shortcut: families come from word matching, so a few are loose ("coconut milk" counts as dairy).
export function relatives(logs: MealLog[], ingredient: string): { family: string; names: { name: string; meals: number; score: number }[] }[] {
  const logged = [...new Set(logs.flatMap((l) => l.ingredients ?? []))].filter((n) => n !== ingredient)
  return allergensIn(EVERY_ALLERGY, [ingredient]).flatMap((family) => {
    const names = logged.filter((n) => allergensIn(EVERY_ALLERGY, [n]).includes(family)).slice(0, 4).map((name) => {
      const s = logs.filter((l) => l.ingredients?.includes(name)).map(scoreOf)
      return { name, meals: s.length, score: average(s) }
    })
    return names.length ? [{ family, names }] : []
  }).slice(0, 2)
}

// Another trigger that was in every bad meal (scored 5+) with this food, under any of
// its logged names: then that one may be the real cause ("every bad meal with
// chickpeas also had sesame"). Needs at least 2 bad meals; undefined otherwise.
export function alsoInBadMeals(logs: MealLog[], p: Pattern, triggers: Pattern[]): string | undefined {
  const bad = logs.filter((l) => l.ingredients?.includes(p.ingredient) && scoreOf(l) >= 5)
  if (bad.length < 2) return undefined
  return triggers.find((t) => {
    if (t === p) return false
    const names = [t.ingredient, ...relatives(logs, t.ingredient).flatMap((r) => r.names.map((n) => n.name))]
    return !names.includes(p.ingredient) && bad.every((l) => names.some((n) => l.ingredients?.includes(n)))
  })?.ingredient
}
