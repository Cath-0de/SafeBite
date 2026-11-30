// The meal & symptom log (route "/log"): past entries first (newest first,
// filterable by meal type), each with Edit and Delete, and a button that opens
// the "Log a meal" popup. Recent meals offer a later "How do you feel now?"
// check-in (CheckInDialog), since UC reactions often come hours after eating.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { addMealLog, deleteMealLog, getMealLogs } from '../lib/db'
import { demoLogs, isDemo } from '../lib/demoLogs'
import type { MealLog, MealType } from '../lib/schema'
import Button from '../components/Button'
import Card from '../components/Card'
import CheckInDialog from '../components/CheckInDialog'
import FoodPatterns from '../components/FoodPatterns'
import LogMealDialog from '../components/LogMealDialog'
import { MEAL_TYPES, ONSETS, ratingFor, SYMPTOMS } from '../lib/meals'
import type { Symptom } from '../lib/schema'

const FILTERS: { id: MealType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  ...MEAL_TYPES.map((t) => ({ id: t.id, label: t.id === 'snack' ? 'Snacks' : t.label })),
]

type Entry = MealLog & { id: string }

const symptomList = (s?: Symptom[]) => s?.map((id) => SYMPTOMS.find((x) => x.id === id)?.label.toLowerCase()).join(', ')
// The check-in is offered from an hour after the meal until 3 days after.
const HOUR = 60 * 60 * 1000
const canCheckIn = (l: Entry) => {
  const age = Date.now() - l.loggedAt.toMillis()
  return !l.followUp && age >= HOUR && age <= 72 * HOUR
}

export default function Log() {
  const { user, profile, loading } = useAuth()
  // Past entries, tagged with whose they are so another account's never show.
  const [loaded, setLoaded] = useState<{ uid: string; entries: Entry[] } | null>(null)
  const logs = user && loaded?.uid === user.uid ? loaded.entries : null
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<MealType | 'all'>('all')
  // The open popup: a new entry ({}), an entry being edited, or none (null).
  const [dialog, setDialog] = useState<{ entry?: Entry } | null>(null)
  // The entry whose later check-in popup is open.
  const [checkIn, setCheckIn] = useState<Entry | null>(null)
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!user) return
    let cancelled = false
    getMealLogs(user.uid)
      .then((entries) => {
        if (!cancelled) setLoaded({ uid: user.uid, entries })
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load your log')
      })
    return () => {
      cancelled = true
    }
  }, [user])

  // Update the list in place instead of reloading it: an edited entry keeps its
  // spot (its time doesn't change), a new one goes on top.
  function onSaved(entry: Entry) {
    if (!user) return
    const editing = Boolean(dialog?.entry)
    setLoaded((l) => {
      const entries = l?.uid === user.uid ? l.entries : []
      return { uid: user.uid, entries: editing ? entries.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...entries] }
    })
    setDialog(null)
    setStatus(editing ? 'Changes saved.' : 'Meal logged.')
  }

  function onCheckedIn(entry: Entry) {
    setLoaded((l) => l && { ...l, entries: l.entries.map((e) => (e.id === entry.id ? entry : e)) })
    setCheckIn(null)
    setStatus('Check-in saved.')
  }

  async function onDelete(entry: Entry) {
    if (!user || !window.confirm(`Delete "${entry.mealDescription}" from your log?`)) return
    setError('')
    try {
      await deleteMealLog(user.uid, entry.id)
      setLoaded((l) => l && { ...l, entries: l.entries.filter((e) => e.id !== entry.id) })
      setStatus('Meal deleted.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete this meal')
    }
  }

  // Dev builds only: fill the log with made-up meals to try the food patterns, and clear them again.
  async function onDemo(add: boolean) {
    if (!user) return
    setError('')
    try {
      if (add) await Promise.all(demoLogs(profile).map((l) => addMealLog(user.uid, l)))
      else await Promise.all((logs ?? []).filter(isDemo).map((l) => deleteMealLog(user.uid, l.id)))
      setLoaded({ uid: user.uid, entries: await getMealLogs(user.uid) })
      setStatus(add ? 'Demo meals added.' : 'Demo meals removed.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the demo meals')
    }
  }

  if (loading) return <p className="muted">Loading…</p>
  if (!user) {
    return (
      <>
        <h1>Meal log</h1>
        <div className="panel">
          <p>Sign in to log your meals and how you felt afterwards.</p>
        </div>
      </>
    )
  }

  const shown = logs?.filter((l) => filter === 'all' || l.mealType === filter) ?? []
  const filterLabel = FILTERS.find((f) => f.id === filter)?.label.toLowerCase()

  return (
    <>
      <div className="title-row">
        <h1>Meal log</h1>
        <Button variant="primary" onClick={() => { setStatus(''); setDialog({}) }}>+ Log a meal</Button>
      </div>
      <p className="muted" role="status">{status}</p>
      {import.meta.env.DEV && (
        <div className="actions">
          <Button onClick={() => onDemo(true)}>Add demo meals</Button>
          <Button variant="ghost" onClick={() => onDemo(false)}>Remove demo meals</Button>
        </div>
      )}

      <fieldset className="filters">
        <legend className="visually-hidden">Show</legend>
        <div className="choices">
          {FILTERS.map((f) => (
            <label key={f.id} className="choice">
              <input type="radio" name="log-filter" checked={filter === f.id} onChange={() => setFilter(f.id)} />
              {f.label}
            </label>
          ))}
        </div>
      </fieldset>

      {error && <p className="error">{error}</p>}
      {logs && <FoodPatterns logs={logs} />}
      {logs === null ? (
        !error && <p className="muted">Loading your log…</p>
      ) : shown.length === 0 ? (
        <p className="muted">{filter === 'all' ? 'Nothing logged yet.' : `No ${filterLabel} logged yet.`}</p>
      ) : (
        <ul className="log-list">
          {shown.map((l) => {
            const r = ratingFor(l.symptomScore)
            const type = MEAL_TYPES.find((t) => t.id === l.mealType)?.label
            const later = l.followUp && ratingFor(l.followUp.symptomScore)
            const onset = ONSETS.find((o) => o.id === l.followUp?.onset)?.label.toLowerCase()
            return (
              <li key={l.id}>
                <Card className="log-card">
                  {l.recipeThumbnail && <img src={l.recipeThumbnail} alt="" loading="lazy" />}
                  <div className="log-body">
                    <div className="log-head">
                      <strong>{l.mealDescription}</strong>
                      <span><span aria-hidden="true">{r.symbol}</span> {r.label}</span>
                    </div>
                    <p className="muted">
                      {type && `${type} · `}
                      {l.loggedAt.toDate().toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                    {(l.symptoms || l.bowelMovements !== undefined) && (
                      <p className="muted">
                        {l.symptoms && `Symptoms: ${symptomList(l.symptoms)}`}
                        {l.symptoms && l.bowelMovements !== undefined && ' · '}
                        {l.bowelMovements !== undefined && `${l.bowelMovements} bowel movements`}
                      </p>
                    )}
                    {later && l.followUp && (
                      <p>
                        Later: <span aria-hidden="true">{later.symbol}</span> {later.label}
                        {onset && `, started ${onset}`}
                        {l.followUp.symptoms && ` · ${symptomList(l.followUp.symptoms)}`}
                        {l.followUp.bowelMovements !== undefined && ` · ${l.followUp.bowelMovements} bowel movements`}
                      </p>
                    )}
                    {l.ingredients && <p className="muted">Ingredients: {l.ingredients.join(', ')}</p>}
                    {l.notes && <p>{l.notes}</p>}
                    <div className="log-actions">
                      {canCheckIn(l) && (
                        <Button onClick={() => { setStatus(''); setCheckIn(l) }} aria-label={`How do you feel now after ${l.mealDescription}?`}>How do you feel now?</Button>
                      )}
                      {l.followUp && (
                        <Button variant="ghost" onClick={() => { setStatus(''); setCheckIn(l) }} aria-label={`Edit check-in for ${l.mealDescription}`}>Edit check-in</Button>
                      )}
                      {l.recipeId && <Link to={`/recipes/${l.recipeId}`}>View recipe</Link>}
                      <Button variant="ghost" onClick={() => { setStatus(''); setDialog({ entry: l }) }} aria-label={`Edit ${l.mealDescription}`}>Edit</Button>
                      <Button variant="ghost" onClick={() => onDelete(l)} aria-label={`Delete ${l.mealDescription}`}>Delete</Button>
                    </div>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      {dialog && <LogMealDialog entry={dialog.entry} onClose={() => setDialog(null)} onSaved={onSaved} />}
      {checkIn && <CheckInDialog entry={checkIn} onClose={() => setCheckIn(null)} onSaved={onCheckedIn} />}
    </>
  )
}
