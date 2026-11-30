// "Your food patterns" on the meal log: foods linked to worse or better days
// (lib/insights.ts), and an AI guide grounded in those numbers and the meals
// behind them. Both update by themselves as meals are logged, edited or deleted.
// Always labelled as patterns, not a diagnosis.
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { aiConfigured, explainPatterns, type PatternGuide } from '../lib/ai'
import { allergenLabel } from '../lib/allergens'
import { alsoInBadMeals, eatenTogether, findPatterns, MIN_LOGS, MIN_MEALS, mealsBehind, relatives, sameNames, scoreOf, strengthOf, type Pattern } from '../lib/insights'
import { ratingFor, SYMPTOMS } from '../lib/meals'
import type { MealLog, Onset } from '../lib/schema'
import Button from './Button'
import Chip from './Chip'

const WHEN: Record<Onset, string> = {
  '1h': 'within an hour of eating',
  '4h': '1–4 hours after eating',
  '12h': '4–12 hours after eating',
  'next-day': 'the next day',
}

// Guides already written this visit, by account and request, so going back to the
// log (or undoing an edit) doesn't ask the AI again.
const guides = new Map<string, PatternGuide>()
// Waits this long after the last change before asking, so quick edits make one request.
const SETTLE_MS = 1500

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const feeling = (score: number) => {
  const r = ratingFor(score)
  return <><span aria-hidden="true">{r.symbol}</span> {r.label.toLowerCase()} ({score.toFixed(1)})</>
}

function PatternRow({ p, kind, logs, triggers }: { p: Pattern; kind: 'trigger' | 'safe'; logs: MealLog[]; triggers: Pattern[] }) {
  const related = kind === 'trigger' ? relatives(logs, p.ingredient) : []
  const other = kind === 'trigger' ? alsoInBadMeals(logs, p, triggers) : undefined
  return (
    <li className="pattern">
      <div className="pattern-head">
        <strong>{cap(p.ingredient)}</strong>
        <Chip label={`${strengthOf(p)} · ${p.meals} meals`} />
      </div>
      <p>Meals with it: {feeling(p.withIt)}. Your other meals: {feeling(p.without)}.</p>
      {/* The sentence above carries the numbers; the bars are just a picture of them. */}
      <div className="pattern-bars" aria-hidden="true">
        <span>With</span><span className={`bar bar-${kind}`} style={{ width: `${p.withIt * 10}%` }} />
        <span>Without</span><span className="bar" style={{ width: `${p.without * 10}%` }} />
      </div>
      {kind === 'trigger' && p.onset && <p className="muted">You usually felt worse {WHEN[p.onset]}.</p>}
      {other && <p><strong>Every bad meal with it also had {other}</strong>, so {other} may be the real cause.</p>}
      {related.map((r) => (
        <p key={r.family} className="muted">
          Also {r.family.toLowerCase()} in your log: {r.names.map((n) => `${n.name} (${n.meals} meal${n.meals === 1 ? '' : 's'}, ${n.score.toFixed(1)})`).join(', ')}.
        </p>
      ))}
    </li>
  )
}

export default function FoodPatterns({ logs: logged }: { logs: MealLog[] }) {
  const { user, profile } = useAuth()
  const logs = useMemo(() => sameNames(logged), [logged])
  // hasUC is missing on older profiles, which were all UC users.
  const hasUC = profile?.hasUC !== false
  const flare = hasUC && profile?.currentState === 'flare'
  // The allergies already on their profile, which the guide shouldn't treat as new.
  const allergies = (profile?.allergens ?? []).filter((id) => !id.startsWith('flare-')).map(allergenLabel)
  const { triggers, safe, counted } = findPatterns(logs)
  const together = eatenTogether(logs, triggers)

  // What the AI is sent: the patterns, the facts found about them, and the meals behind them.
  // Any change to these (a new meal, an edit, a check-in) means a new guide.
  const request = JSON.stringify({
    patterns: [
      ...triggers.map((p) => ({ ...p, kind: 'trigger' as const, alsoHad: alsoInBadMeals(logs, p, triggers), related: relatives(logs, p.ingredient).flatMap((r) => r.names.map((n) => ({ ...n, family: r.family }))) })),
      ...safe.map((p) => ({ ...p, kind: 'safe' as const })),
    ],
    together,
    meals: mealsBehind(logs, triggers).map((l) => ({
      meal: l.mealDescription,
      score: scoreOf(l),
      symptoms: [...new Set([...(l.symptoms ?? []), ...(l.followUp?.symptoms ?? [])])].map((id) => SYMPTOMS.find((s) => s.id === id)?.label ?? id),
      ingredients: l.ingredients ?? [],
      note: l.notes ?? '',
    })),
    flare,
    hasUC,
    allergies,
  })
  const account = `${user?.uid}|`
  const cacheKey = account + request
  const wanted = Boolean(aiConfigured && user && triggers.length)
  // The latest answer, possibly for an older request: it stays up, marked as
  // updating, until the guide for the current log arrives.
  const [result, setResult] = useState<{ key: string; guide?: PatternGuide; error: string } | null>(null)
  // Bumped by "Try again" to re-run the request after an error.
  const [attempt, setAttempt] = useState(0)
  const guide = guides.get(cacheKey) ?? (result?.key === cacheKey ? result.guide : undefined)
  const error = result?.key === cacheKey ? result.error : ''
  const shown = guide ?? (result?.key.startsWith(account) ? result.guide : undefined)
  const updating = wanted && !guide && !error

  useEffect(() => {
    if (!wanted || guides.has(cacheKey)) return
    let cancelled = false
    const timer = setTimeout(() => {
      explainPatterns(JSON.parse(request))
        .then((g) => {
          guides.set(cacheKey, g)
          if (!cancelled) setResult({ key: cacheKey, guide: g, error: '' })
        })
        .catch((err) => {
          if (!cancelled) setResult((r) => ({ key: cacheKey, guide: r?.guide, error: err instanceof Error ? err.message : 'Could not write your guide' }))
        })
    }, SETTLE_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [wanted, cacheKey, request, attempt])

  return (
    <section className="panel patterns">
      <h2 className="section-title">Your food patterns</h2>
      {counted < MIN_LOGS ? (
        <p className="muted">Log {MIN_LOGS - counted} more meal{MIN_LOGS - counted === 1 ? '' : 's'} with ingredients to see which foods go with your worse and better days.</p>
      ) : !triggers.length && !safe.length ? (
        <p className="muted">No clear patterns yet. A food needs to be in at least {MIN_MEALS} meals, and those meals need to feel quite different from the rest.</p>
      ) : (
        <>
          <p className="muted">
            From the {counted} meals you logged with ingredients. For each food, SafeBite compares how you felt after meals with it to your other meals
            (0 = great, 10 = awful). These are patterns in your log, not a diagnosis.
          </p>
          <details>
            <summary>How this works</summary>
            <ol>
              <li><strong>Find:</strong> it reads your logged meals and how you felt, using your later check-in when that was worse.</li>
              <li><strong>Compare:</strong> it works out each food's average against your other meals, counting foods in at least {MIN_MEALS} meals.</li>
              <li><strong>Explain:</strong> your guide is written by an AI that's sent only these results and the meals behind them. It updates whenever you log or edit a meal.</li>
            </ol>
          </details>

          {triggers.length > 0 && (
            <>
              <h3>{hasUC ? 'Might be upsetting your gut' : 'Might be causing reactions'}</h3>
              <ul className="pattern-list">{triggers.map((p) => <PatternRow key={p.ingredient} p={p} kind="trigger" logs={logs} triggers={triggers} />)}</ul>
            </>
          )}
          {together.map((t) => (
            <p key={t.foods.join()} className="muted">
              {cap(t.foods[0])} and {t.foods[1]} were in the same meal {t.meals} times, so either one could be the cause.{' '}
              {/* Eating a possible allergen again to find out isn't safe. */}
              {hasUC ? 'Try them on different days to tell.' : 'Ask your doctor or an allergist how to find out which.'}
            </p>
          ))}
          {safe.length > 0 && (
            <>
              <h3>Go with your better days</h3>
              <ul className="pattern-list">{safe.map((p) => <PatternRow key={p.ingredient} p={p} kind="safe" logs={logs} triggers={triggers} />)}</ul>
            </>
          )}

          {aiConfigured && triggers.length > 0 && (
            <div className="guide">
              <h3>Your guide</h3>
              {updating && (
                <p className="muted" role="status">
                  {shown ? 'Updating your guide with your latest meals…' : `Writing a short plan from these patterns${flare ? ' and your flare-up' : ''}…`}
                </p>
              )}
              {error && (
                <div className="actions">
                  <p className="error">{shown ? `Couldn't update your guide: ${error}` : error}</p>
                  <Button onClick={() => { setResult(null); setAttempt((a) => a + 1) }}>Try again</Button>
                </div>
              )}
              {shown && (
                <div className={updating ? 'stale' : undefined}>
                  <Chip label="Written by AI · could be wrong" tone="check" />
                  {shown.summary && <p>{shown.summary}</p>}
                  {shown.watch.length > 0 && (
                    <>
                      <h4>Foods to watch</h4>
                      <ul className="guide-list">
                        {shown.watch.map((w) => (
                          <li key={w.ingredient}>
                            <strong>{cap(w.ingredient)}.</strong> {w.why}
                            {w.try && <><br /><em>Try:</em> {w.try}</>}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  {shown.safe && (
                    <>
                      <h4>Your safe base</h4>
                      <p>{shown.safe}</p>
                    </>
                  )}
                  {shown.plan.length > 0 && (
                    <>
                      <h4>This week</h4>
                      <ol>{shown.plan.map((s) => <li key={s}>{s}</li>)}</ol>
                    </>
                  )}
                  <p className="muted">
                    Keep logging so the patterns get more reliable.{' '}
                    {hasUC
                      ? "Check big diet changes with your doctor or dietitian, and don't change your medication because of this."
                      : 'Ask your doctor or an allergist about any new reaction before eating that food again. If you ever have trouble breathing or swelling of the face or throat, call emergency services.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}
