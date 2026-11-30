// The UC symptom questions, shared by the "Log a meal" popup and the later
// check-in: which symptoms, and how many bowel movements today.
import { SYMPTOMS } from '../lib/meals'
import type { Symptom } from '../lib/schema'

export default function SymptomFields({ symptoms, onSymptoms, bowelMovements, onBowelMovements }: {
  symptoms: Symptom[]
  onSymptoms: (symptoms: Symptom[]) => void
  bowelMovements: string // the box's text, so it can be blank
  onBowelMovements: (text: string) => void
}) {
  return (
    <>
      <fieldset>
        <legend>Any symptoms? <span className="muted">(optional)</span></legend>
        <div className="choices">
          {SYMPTOMS.map((s) => (
            <label key={s.id} className="choice">
              <input
                type="checkbox"
                checked={symptoms.includes(s.id)}
                onChange={() => onSymptoms(symptoms.includes(s.id) ? symptoms.filter((x) => x !== s.id) : [...symptoms, s.id])}
              />
              {s.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span className="field-label">Bowel movements today so far <span className="muted">(optional)</span></span>
        <input type="number" inputMode="numeric" min={0} max={30} value={bowelMovements} onChange={(e) => onBowelMovements(e.target.value)} />
      </label>
    </>
  )
}
