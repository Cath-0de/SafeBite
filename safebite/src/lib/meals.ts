// The answer choices for the meal log (Log.tsx, LogMealDialog.tsx).
import type { MealType, Onset, Symptom } from './schema'

export const MEAL_TYPES: { id: MealType; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snack' },
]

// UC symptoms to tick (the ones UC flare scores like the Mayo score track).
export const SYMPTOMS: { id: Symptom; label: string }[] = [
  { id: 'urgency', label: 'Urgency' },
  { id: 'cramping', label: 'Cramping or pain' },
  { id: 'bloating', label: 'Bloating or gas' },
  { id: 'diarrhea', label: 'Diarrhea' },
  { id: 'blood', label: 'Blood in stool' },
]

// When symptoms started after the meal, asked at the later check-in.
export const ONSETS: { id: Onset; label: string }[] = [
  { id: '1h', label: 'Within an hour' },
  { id: '4h', label: '1–4 hours' },
  { id: '12h', label: '4–12 hours' },
  { id: 'next-day', label: 'Next day' },
]

// The feelings to pick from. `score` is what's stored as symptomScore (0 = no symptoms, 10 = worst).
export const RATINGS = [
  { score: 0, symbol: '😊', label: 'Great' },
  { score: 3, symbol: '🙂', label: 'Fine' },
  { score: 5, symbol: '😐', label: 'Meh' },
  { score: 8, symbol: '😣', label: 'Unwell' },
  { score: 10, symbol: '😫', label: 'Awful' },
]

// The rating closest to a score (stored scores, or averages of them).
export const ratingFor = (score: number) =>
  RATINGS.reduce((best, r) => (Math.abs(r.score - score) < Math.abs(best.score - score) ? r : best))

// Turns the ingredients box ("Chicken, rice" plus new lines) into the stored
// list: lowercase, trimmed, no blanks or repeats, within firestore.rules' limits.
export function parseIngredients(text: string): string[] {
  const names = text.split(/[,;\n]/).map((s) => s.trim().toLowerCase().slice(0, 100)).filter(Boolean)
  return [...new Set(names)].slice(0, 100)
}

// A count box's text (bowel movements) as a stored count: blank (or not a whole number in range) is left out.
export function parseCount(text: string): number | undefined {
  const n = Number(text)
  return text.trim() && Number.isInteger(n) && n >= 0 && n <= 30 ? n : undefined
}
