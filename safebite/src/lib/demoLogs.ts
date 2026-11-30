// Three weeks of made-up meals for trying the food patterns (lib/insights.ts):
// someone with UC in remission who eats common UC triggers (dairy, chili, raw
// high-fiber kale and almonds, coffee) and slides into a short flare around day 14.
// White rice, oats, banana, salmon, eggs and chicken are their safe foods. Butter and
// sourdough show up next to triggers, so the AI has mix-ups to point out.
// ALLERGY_MEALS are for someone with food allergies and no UC (see there).
// Only the "Add demo meals" button on Log.tsx (dev builds only) uses these.
// Scores are the rating faces' values (lib/meals.ts RATINGS): 0, 3, 5, 8, 10.
import { Timestamp } from 'firebase/firestore'
import { allergensIn, type Allergies } from './allergens.ts'
import type { MealLog, MealType, Onset, Symptom } from './schema'

interface Demo {
  day: number // days ago
  type: MealType
  meal: string
  ingredients: string[]
  score: number
  bm?: number // bowel movements that day so far
  symptoms?: Symptom[]
  later?: [score: number, onset: Onset, symptoms?: Symptom[]]
  note?: string // what happened, in their words; 'Demo meal' if missing
}

const OATS = ['oats', 'banana']
const RICE_BOWL = ['salmon', 'white rice', 'carrots']
const SOUP = ['chicken', 'white rice', 'carrots', 'broth']

export const DEMO_MEALS: Demo[] = [
  { day: 21, type: 'breakfast', meal: 'Oatmeal with banana', ingredients: OATS, score: 0, bm: 1 },
  { day: 21, type: 'dinner', meal: 'Baked salmon, white rice and steamed carrots', ingredients: RICE_BOWL, score: 0 },
  { day: 20, type: 'breakfast', meal: 'Coffee and a croissant', ingredients: ['coffee', 'butter', 'flour'], score: 3, bm: 2, symptoms: ['urgency'], later: [8, '1h', ['urgency', 'diarrhea']] },
  { day: 20, type: 'lunch', meal: 'Chicken and rice soup', ingredients: SOUP, score: 0 },
  { day: 19, type: 'dinner', meal: 'Kale salad with almonds', ingredients: ['kale', 'almonds', 'olive oil', 'lemon'], score: 5, bm: 3, symptoms: ['bloating'], later: [8, '4h', ['bloating', 'cramping']] },
  { day: 18, type: 'breakfast', meal: 'Scrambled eggs on sourdough', ingredients: ['eggs', 'sourdough', 'butter'], score: 0, bm: 1 },
  { day: 18, type: 'dinner', meal: 'Spicy chicken curry with rice', ingredients: ['chicken', 'chili', 'onion', 'white rice', 'coconut milk'], score: 5, symptoms: ['cramping'], later: [8, '4h', ['cramping', 'diarrhea']] },
  { day: 17, type: 'breakfast', meal: 'Oatmeal with banana', ingredients: OATS, score: 3, bm: 3 },
  { day: 17, type: 'lunch', meal: 'Mac and cheese', ingredients: ['pasta', 'cheese', 'milk', 'butter'], score: 5, bm: 4, symptoms: ['bloating'], later: [8, '4h', ['bloating', 'diarrhea']] },
  { day: 16, type: 'breakfast', meal: 'Coffee and toast', ingredients: ['coffee', 'sourdough'], score: 5, bm: 3, symptoms: ['urgency'], later: [8, '1h', ['urgency', 'cramping']] },
  { day: 16, type: 'dinner', meal: 'Grilled salmon with mashed potatoes', ingredients: ['salmon', 'potatoes', 'butter'], score: 0 },
  { day: 15, type: 'snack', meal: 'Trail mix', ingredients: ['almonds', 'raisins', 'sunflower seeds'], score: 3, symptoms: ['bloating'], later: [8, '4h', ['bloating', 'cramping']] },
  { day: 15, type: 'lunch', meal: 'Turkey sandwich on sourdough', ingredients: ['turkey', 'sourdough', 'lettuce'], score: 0, bm: 2 },
  { day: 14, type: 'dinner', meal: 'Pepperoni pizza', ingredients: ['flour', 'cheese', 'tomato', 'pepperoni'], score: 5, symptoms: ['cramping'], later: [8, '12h', ['cramping', 'diarrhea']] },
  // The flare: more bowel movements and worse days, even on safe foods.
  { day: 13, type: 'breakfast', meal: 'Banana and applesauce', ingredients: ['banana', 'applesauce'], score: 3, bm: 5, symptoms: ['urgency', 'diarrhea'] },
  { day: 13, type: 'dinner', meal: 'Chicken and white rice', ingredients: ['chicken', 'white rice'], score: 3, bm: 6 },
  { day: 12, type: 'snack', meal: 'Buttered popcorn', ingredients: ['popcorn', 'butter'], score: 8, bm: 6, symptoms: ['cramping', 'bloating', 'diarrhea'] },
  { day: 11, type: 'breakfast', meal: 'Oatmeal with banana', ingredients: OATS, score: 3, bm: 5, symptoms: ['urgency'] },
  { day: 11, type: 'dinner', meal: 'Baked salmon, white rice and steamed carrots', ingredients: RICE_BOWL, score: 3, bm: 4 },
  { day: 10, type: 'lunch', meal: 'Chicken and rice soup', ingredients: SOUP, score: 0, bm: 3 },
  { day: 9, type: 'dinner', meal: 'Beef and bean chili', ingredients: ['beef', 'beans', 'chili', 'onion', 'tomato'], score: 8, bm: 6, symptoms: ['diarrhea', 'urgency', 'blood'], later: [10, 'next-day', ['diarrhea', 'blood']] },
  // Back on safe foods, recovering.
  { day: 8, type: 'breakfast', meal: 'Scrambled eggs on sourdough', ingredients: ['eggs', 'sourdough', 'butter'], score: 3, bm: 5 },
  { day: 7, type: 'lunch', meal: 'Chicken and white rice', ingredients: ['chicken', 'white rice'], score: 0, bm: 3 },
  { day: 6, type: 'breakfast', meal: 'Latte', ingredients: ['coffee', 'milk'], score: 5, bm: 4, symptoms: ['urgency'], later: [8, '1h', ['urgency', 'diarrhea']] },
  { day: 6, type: 'dinner', meal: 'Spicy black bean tacos', ingredients: ['tortilla', 'black beans', 'chili', 'salsa'], score: 5, bm: 4, symptoms: ['cramping'], later: [8, '4h', ['cramping', 'urgency']] },
  { day: 5, type: 'dinner', meal: 'Baked salmon, white rice and steamed carrots', ingredients: RICE_BOWL, score: 0, bm: 2 },
  { day: 4, type: 'lunch', meal: 'Kale and quinoa bowl with almonds', ingredients: ['kale', 'quinoa', 'almonds', 'lemon'], score: 5, bm: 3, symptoms: ['bloating'], later: [8, '4h', ['bloating', 'cramping']] },
  { day: 3, type: 'breakfast', meal: 'Oatmeal with banana', ingredients: OATS, score: 0, bm: 2 },
  { day: 2, type: 'dinner', meal: 'Cheese quesadilla with sour cream', ingredients: ['tortilla', 'cheese', 'sour cream'], score: 5, bm: 2, symptoms: ['bloating'], later: [8, '4h', ['bloating', 'diarrhea']] },
  { day: 1, type: 'lunch', meal: 'Chicken and rice soup', ingredients: SOUP, score: 0, bm: 1 },
  { day: 1, type: 'dinner', meal: 'Kale and garlic stir-fry', ingredients: ['kale', 'garlic', 'olive oil'], score: 5, bm: 2, symptoms: ['bloating'], later: [8, '4h', ['bloating', 'cramping']] },
]

// Someone with food allergies (whatever their profile lists) who reacts to sesame
// without knowing it: itchy mouth and hives after hummus, sushi, bagels and falafel.
// Sesame shows up as tahini, sesame oil and sesame seeds, and chickpeas sit next to
// it in hummus and falafel (but are fine in curry and salad). Kiwi gives a milder
// itchy mouth. Meals with the user's own allergies are left out when they're added.
const CHICKEN_PLATE = ['chicken', 'white rice', 'broccoli', 'olive oil']
const OATMEAL = ['oats', 'apple', 'cinnamon']
const FINE = 'Felt fine'

export const ALLERGY_MEALS: Demo[] = [
  { day: 20, type: 'breakfast', meal: 'Oatmeal with apple', ingredients: OATMEAL, score: 0, note: FINE },
  { day: 20, type: 'lunch', meal: 'Hummus and veggie wrap', ingredients: ['chickpeas', 'tahini', 'tortilla', 'cucumber', 'carrots'], score: 5, later: [8, '1h'], note: 'Itchy mouth while eating, a few hives on my arms an hour later' },
  { day: 19, type: 'dinner', meal: 'Grilled chicken, rice and broccoli', ingredients: CHICKEN_PLATE, score: 0, note: FINE },
  { day: 18, type: 'breakfast', meal: 'Fruit salad with kiwi', ingredients: ['kiwi', 'apple', 'banana'], score: 5, note: 'Tingly, itchy mouth for about 20 minutes' },
  { day: 18, type: 'dinner', meal: 'Beef stir-fry with sesame oil', ingredients: ['beef', 'white rice', 'broccoli', 'sesame oil', 'garlic'], score: 3, later: [8, '1h'], note: 'Hives on my neck after dinner' },
  { day: 17, type: 'lunch', meal: 'Turkey and avocado on rice crackers', ingredients: ['turkey', 'avocado', 'rice crackers', 'cucumber'], score: 0, note: FINE },
  { day: 16, type: 'dinner', meal: 'Baked potato with ground beef', ingredients: ['potatoes', 'beef', 'onion', 'carrots', 'olive oil'], score: 0, note: FINE },
  { day: 16, type: 'lunch', meal: 'Sesame chicken with rice', ingredients: ['chicken', 'white rice', 'sesame seeds', 'garlic', 'honey'], score: 5, later: [8, '1h'], note: 'Itchy mouth, then hives on my chest' },
  { day: 15, type: 'breakfast', meal: 'Sesame bagel', ingredients: ['bagel', 'sesame seeds'], score: 8, note: 'Itchy throat and hives within minutes, took an antihistamine' },
  { day: 15, type: 'dinner', meal: 'Chickpea and potato curry', ingredients: ['chickpeas', 'potatoes', 'coconut milk', 'onion', 'white rice'], score: 0, note: FINE },
  { day: 14, type: 'lunch', meal: 'Chicken rice bowl', ingredients: ['chicken', 'white rice', 'carrots', 'olive oil'], score: 0, note: FINE },
  { day: 13, type: 'snack', meal: 'Kiwi and banana smoothie', ingredients: ['kiwi', 'banana', 'ice'], score: 5, note: 'Itchy lips' },
  { day: 12, type: 'dinner', meal: 'Salmon sushi rolls', ingredients: ['white rice', 'salmon', 'seaweed', 'sesame seeds', 'cucumber'], score: 5, later: [8, '1h'], note: 'Lips swelled a little, took an antihistamine' },
  { day: 11, type: 'breakfast', meal: 'Oatmeal with apple', ingredients: OATMEAL, score: 0, note: FINE },
  { day: 11, type: 'dinner', meal: 'Chickpea and spinach stew', ingredients: ['chickpeas', 'spinach', 'tomato', 'onion', 'garlic'], score: 0, note: FINE },
  { day: 10, type: 'lunch', meal: 'Falafel plate', ingredients: ['chickpeas', 'sesame seeds', 'cucumber', 'tomato'], score: 8, note: 'Hives and an itchy mouth' },
  { day: 9, type: 'dinner', meal: 'Roast chicken and potatoes', ingredients: ['chicken', 'potatoes', 'carrots', 'olive oil'], score: 0, note: FINE },
  { day: 8, type: 'snack', meal: 'Rice crackers with cucumber and apple', ingredients: ['apple', 'rice crackers', 'cucumber'], score: 0, note: FINE },
  { day: 7, type: 'dinner', meal: 'Chickpea salad', ingredients: ['chickpeas', 'cucumber', 'tomato', 'olive oil', 'lemon'], score: 0, note: FINE },
  { day: 6, type: 'snack', meal: 'Kiwi', ingredients: ['kiwi'], score: 5, note: 'Itchy mouth again' },
  { day: 5, type: 'dinner', meal: 'Beef and broccoli with rice', ingredients: ['beef', 'broccoli', 'carrots', 'white rice', 'garlic'], score: 0, note: FINE },
  { day: 4, type: 'lunch', meal: 'Hummus and carrot sticks', ingredients: ['chickpeas', 'tahini', 'carrots'], score: 5, later: [8, '1h'], note: 'Stomach ache and a few hives' },
  { day: 3, type: 'dinner', meal: 'Turkey burger with potato wedges', ingredients: ['turkey', 'potatoes', 'cucumber', 'olive oil'], score: 0, note: FINE },
  { day: 2, type: 'breakfast', meal: 'Oatmeal with apple', ingredients: OATMEAL, score: 0, note: FINE },
  { day: 1, type: 'dinner', meal: 'Grilled chicken, rice and broccoli', ingredients: CHICKEN_PLATE, score: 0, note: FINE },
]

// Whether a log entry is one of these demo meals, for "Remove demo meals".
export const isDemo = (l: MealLog) =>
  [...DEMO_MEALS, ...ALLERGY_MEALS].some((d) => d.meal === l.mealDescription && (d.note ?? 'Demo meal') === l.notes)

const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000
const HOUR_OF: Record<MealType, number> = { breakfast: 8, lunch: 12, snack: 15, dinner: 19 }
const LATER_HOURS: Record<Onset, number> = { '1h': 1, '4h': 4, '12h': 12, 'next-day': 20 }

// The UC set for UC profiles (hasUC missing counts as UC), otherwise the allergy set
// minus meals with the user's own allergies.
export function demoLogs(profile: (Allergies & { hasUC?: boolean }) | null, now = new Date()): MealLog[] {
  const meals = !profile || profile.hasUC !== false ? DEMO_MEALS : ALLERGY_MEALS.filter((d) => !allergensIn(profile, d.ingredients).length)
  return meals.map((d) => {
    const at = new Date(now.getTime() - d.day * DAY)
    at.setHours(HOUR_OF[d.type], 0, 0, 0)
    const [laterScore, onset, laterSymptoms] = d.later ?? []
    return {
      loggedAt: Timestamp.fromDate(at),
      mealDescription: d.meal,
      mealType: d.type,
      ingredients: d.ingredients,
      symptomScore: d.score,
      ...(d.bm !== undefined && { bowelMovements: d.bm }),
      ...(d.symptoms && { symptoms: d.symptoms }),
      ...(onset && {
        followUp: {
          at: Timestamp.fromDate(new Date(at.getTime() + LATER_HOURS[onset] * HOUR)),
          symptomScore: laterScore ?? 0,
          ...(laterSymptoms && { symptoms: laterSymptoms }),
          onset,
        },
      }),
      notes: d.note ?? 'Demo meal',
    }
  })
}
