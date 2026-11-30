import type { Timestamp } from 'firebase/firestore'
import type { AllergyDetails } from './allergens'

// Firestore document shapes. firestore.rules enforces the same fields and
// enums, so keep the two in sync when either changes.

// The only values allowed for the two health toggles.
export type CurrentState = 'flare' | 'remission'
export type EnergyLevel = 'low' | 'medium' | 'high'
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
// UC symptoms and when they started after a meal (choices in lib/meals.ts).
export type Symptom = 'urgency' | 'cramping' | 'bloating' | 'diarrhea' | 'blood'
export type Onset = '1h' | '4h' | '12h' | 'next-day'

// profiles/{uid}: one document per user, keyed by their Firebase Auth uid.
export interface Profile {
  email: string
  name: string // empty until the user answers the setup questions
  createdAt: Timestamp
  allergens: string[] // ids from lib/allergens.ts, plus any allergies the user typed in (lowercase)
  allergyDetails?: AllergyDetails // per allergy: AI-suggested names for typed-in ones, names added or unticked
  hasUC?: boolean // missing on profiles made before the question existed; treat as true
  currentState: CurrentState
  energyLevel: EnergyLevel
  updatedAt: Timestamp // equals createdAt until the setup form is first saved
}

// profiles/{uid}/recent/{mealId}: a recipe the user opened, for "continue where you left off".
export interface RecentRecipe {
  name: string
  thumbnail: string
  viewedAt: Timestamp
}

// profiles/{uid}/saved/{mealId}: a recipe the user starred.
export interface SavedRecipe {
  name: string
  thumbnail: string
  savedAt: Timestamp
}

// profiles/{uid}/logs/{logId}: one logged meal with its symptom score.
export interface MealLog {
  loggedAt: Timestamp
  mealDescription: string
  mealType?: MealType // missing on entries logged before the question existed
  recipeId?: string // TheMealDB id, when the meal was picked from the user's recipes
  recipeThumbnail?: string // that recipe's picture, for the log card
  ingredients?: string[] // lowercase names; filled from the recipe and editable, for finding trigger foods later
  symptomScore: number // 0-10
  symptoms?: Symptom[] // UC symptoms when logged
  bowelMovements?: number // that day so far, 0-30
  // The later "How do you feel now?" check-in, since UC reactions often come hours after eating.
  followUp?: { at: Timestamp; symptomScore: number; symptoms?: Symptom[]; bowelMovements?: number; onset?: Onset }
  notes?: string
}

// products/{barcode}: a product Open Food Facts and USDA didn't have (or had
// no ingredients for), either found by the AI web search or typed by a user.
// Shared: every signed-in user sees it. Only whoever typed in a 'user' version
// can change it; everyone else reports problems (productReports) for review.
export interface UserProduct {
  name: string
  brand: string
  ingredientsText: string
  source?: 'ai' | 'user' // missing on products saved before AI results were stored; those are 'user'
  sources?: { title: string; uri: string }[] // for 'ai': the pages the web search found
  addedBy: string // uid of whoever saved this version (for 'ai', who ran the search)
  updatedAt: Timestamp
}

// productReports/{reportId}: a user's "this is wrong" report on a saved product,
// with their corrected details. Reviewed by hand in the Firebase console: copy
// `proposed` into products/{barcode} if it's right, then set status.
export interface ProductReport {
  barcode: string
  reason: string // what's wrong, in their words; may be empty
  proposed: { name: string; brand: string; ingredientsText: string }
  reportedBy: string // uid
  status: 'open' | 'resolved' | 'rejected'
  createdAt: Timestamp
}

// recipes/{recipeId}: a recipe a user wrote. Private ones only their owner can
// read; shared ones every signed-in user can. Shown with a "Not verified" tag.
// The app refers to these as "u_" + recipeId (lib/recipes.ts), so they can't
// clash with TheMealDB's numeric ids. source 'ai' means the AI web search found
// it (ownerId is who ran the search), so the next search needn't use the AI.
export interface UserRecipe {
  name: string
  category: string
  area: string // cuisine; may be empty
  instructions: string
  ingredients: { name: string; measure: string }[]
  tags: string[]
  shared: boolean
  source?: 'ai' // missing on recipes people wrote
  sourceUrl?: string // for 'ai': the page it came from
  ownerId: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

// profiles/{uid}/variants/{variantId}: a recipe plus the ingredient swaps the user chose.
export interface Swap {
  original: string
  substitute: string
}

export interface RecipeVariant {
  baseRecipeId: string
  baseRecipeName: string
  swaps: Swap[]
  createdAt: Timestamp
}

// profiles/{uid}/triggers/current (written by the ML pipeline, read-only to the client)
export interface Triggers {
  ingredientWeights: Record<string, number> // ingredient -> how strongly it correlates with symptoms
  lastTrainedAt: Timestamp
  loggedMealCount: number
}

// rules/{ruleId} (curated shared reference data, read-only to the client)
export interface IngredientRule {
  ingredientName: string
  category: string
  flareUnsafe: boolean // true = hide or flag this ingredient during a flare-up
  matchesAllergenTags: string[] // allergen ids (lib/allergens.ts) this ingredient counts as
  safeSubstitutes: string[] // what the swapper offers instead
}
