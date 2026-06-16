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

export interface UserProfile {
  id: string
  height_cm: number
  age: number
  sex: 'male' | 'female'
  current_weight: number
  goal_weight: number
  target_date: string          // ISO date 'YYYY-MM-DD'
  activity_factor: number
  adjusted_maintenance: number | null
  last_adjustment_date: string | null
  created_at: string
  updated_at: string
}

export interface FoodProduct {
  id: string
  name: string
  calories: number   // per 100g
  protein: number
  carbs: number
  fat: number
}

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack'
