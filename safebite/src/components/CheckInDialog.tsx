// The "How do you feel now?" popup on the Log page: a later check-in on one
// meal, since UC reactions often come hours after eating. Saves the feeling,
// any symptoms and when they started as the entry's followUp.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Timestamp } from 'firebase/firestore'
import { useAuth } from '../context/AuthContext'
import { updateMealLog } from '../lib/db'
import { ONSETS, parseCount, RATINGS } from '../lib/meals'
import type { MealLog, Onset, Symptom } from '../lib/schema'
import Button from './Button'
import SymptomFields from './SymptomFields'

type Entry = MealLog & { id: string }

export default function CheckInDialog({ entry, onClose, onSaved }: {
  entry: Entry
  onClose: () => void
  onSaved: (entry: Entry) => void
}) {
  const { user, profile } = useAuth()
  // UC symptom questions only for UC users (hasUC is missing on older profiles, which were all UC).
  const hasUC = profile?.hasUC !== false
  const ref = useRef<HTMLDialogElement>(null)
  const [score, setScore] = useState<number | null>(entry.followUp?.symptomScore ?? null)
  const [symptoms, setSymptoms] = useState<Symptom[]>(entry.followUp?.symptoms ?? [])
  const [bowelMovements, setBowelMovements] = useState(entry.followUp?.bowelMovements?.toString() ?? '')
  const [onset, setOnset] = useState<Onset | null>(entry.followUp?.onset ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Open the <dialog> as a modal (dimmed backdrop, Esc to close) when it mounts.
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user || score === null) return
    setBusy(true)
    setError('')
    try {
      const { id, ...log } = entry
      const data: MealLog = {
        ...log,
        followUp: {
          at: entry.followUp?.at ?? Timestamp.now(),
          symptomScore: score,
          ...(symptoms.length ? { symptoms } : {}),
          ...(parseCount(bowelMovements) !== undefined ? { bowelMovements: parseCount(bowelMovements) } : {}),
          // Only asked when there were symptoms.
          ...(onset && score > 0 ? { onset } : {}),
        },
      }
      await updateMealLog(user.uid, id, data)
      onSaved({ id, ...data })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this check-in')
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={ref}
      className="dialog log-dialog"
      onClose={onClose}
      // A click on the dialog element itself (not its contents) is a click on the backdrop, so close.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="dialog-body">
        <button type="button" className="close" aria-label="Close" onClick={onClose}>×</button>
        <h2>How do you feel now?</h2>
        <p className="muted">After {entry.mealDescription}, {entry.loggedAt.toDate().toLocaleString(undefined, { weekday: 'short', timeStyle: 'short' })}</p>
        <form className="setup" onSubmit={onSubmit}>
          <fieldset>
            <legend>How do you feel?</legend>
            <div className="choices rating">
              {RATINGS.map((r) => (
                <label key={r.score} className="choice">
                  <input type="radio" name="checkin-rating" checked={score === r.score} onChange={() => setScore(r.score)} required />
                  <span className="rating-symbol" aria-hidden="true">{r.symbol}</span>
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>

          {score !== null && score > 0 && (
            <fieldset>
              <legend>When did symptoms start after eating? <span className="muted">(optional)</span></legend>
              <div className="choices">
                {ONSETS.map((o) => (
                  <label key={o.id} className="choice">
                    <input type="radio" name="checkin-onset" checked={onset === o.id} onChange={() => setOnset(o.id)} />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {hasUC && <SymptomFields symptoms={symptoms} onSymptoms={setSymptoms} bowelMovements={bowelMovements} onBowelMovements={setBowelMovements} />}

          {error && <p className="error">{error}</p>}
          <div className="actions">
            <Button type="submit" variant="primary" disabled={busy || score === null}>{busy ? 'Saving…' : 'Save check-in'}</Button>
            <Button onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </div>
    </dialog>
  )
}
