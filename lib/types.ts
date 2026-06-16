export interface Meal {
  id: string
  user_id: string
  name: string
  calories: number
  protein: number
  carbs: number
  fat: number
  grams: number
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack'
  logged_at: string
  created_at: string
}

export interface Weight {
  id: string
  user_id: string
  value_kg: number
  logged_at: string
  note: string | null
  created_at: string
}

export interface Workout {
  id: string
  user_id: string
  type: 'cardio' | 'weights' | 'sports' | 'walking'
  name: string
  duration_min: number | null
  calories: number | null
  notes: string | null
  logged_at: string
  created_at: string
}

export interface FoodProduct {
  id: string
  name: string
  calories: number   // per 100g
  protein: number    // per 100g
  carbs: number      // per 100g
  fat: number        // per 100g
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
