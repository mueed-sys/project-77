// ── PROJECT 77 Calculation Engine ──────────────────────────────────────────

export const MET_VALUES: Record<string, number> = {
  'Walking (slow)':      2.5,
  'Walking (brisk)':     3.5,
  'Treadmill (light)':   7.0,
  'Treadmill (moderate)':9.0,
  'Treadmill (fast)':   11.0,
  'Running':             9.5,
  'Cycling (easy)':      5.5,
  'Cycling (moderate)':  6.8,
  'Cycling (hard)':     10.0,
  'Weight training':     3.5,
  'HIIT':                8.0,
  'Swimming':            7.0,
  'Sports':              6.0,
}

/** Mifflin-St Jeor BMR */
export function calcBMR(
  weight_kg: number,
  height_cm: number,
  age: number,
  sex: 'male' | 'female'
): number {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age
  return sex === 'male' ? base + 5 : base - 161
}

/** Maintenance calories (TDEE) */
export function calcMaintenance(
  weight_kg: number,
  height_cm: number,
  age: number,
  sex: 'male' | 'female',
  activity_factor: number,
  adjusted_maintenance: number | null
): number {
  if (adjusted_maintenance && adjusted_maintenance > 0) return adjusted_maintenance
  return calcBMR(weight_kg, height_cm, age, sex) * activity_factor
}

/** Workout calories via MET formula */
export function calcWorkoutCalories(
  met: number,
  weight_kg: number,
  duration_min: number
): number {
  return Math.round(met * weight_kg * (duration_min / 60))
}

/**
 * Self-correcting maintenance update.
 * Called every 7 days when weight data is available.
 * actual_weight_change: negative = weight lost (e.g. -1.2)
 */
export function calcAdjustedMaintenance(
  avg_calories_in: number,
  avg_workout_calories: number,
  actual_weight_change_kg: number,
  days: number
): number {
  // What the actual daily balance must have been to produce the observed weight change
  const actual_daily_balance = (actual_weight_change_kg * 7700) / days
  // Actual maintenance = IN - actual_balance (where balance = IN - OUT, OUT = maint + workout)
  // OUT = maintenance + workouts  →  balance = IN - maint - workouts
  // maint = IN - workouts - balance
  const new_maintenance = avg_calories_in - avg_workout_calories - actual_daily_balance
  return Math.round(new_maintenance)
}

/** Average daily balance over N days (negative = deficit) */
export function calcAvgDailyBalance(
  dailyBalances: number[]  // array of (calories_in - calories_out) per day
): number {
  if (dailyBalances.length === 0) return 0
  return dailyBalances.reduce((a, b) => a + b, 0) / dailyBalances.length
}

/** Projected kg change per week from avg daily balance */
export function calcWeeklyWeightChange(avgDailyBalance: number): number {
  return (avgDailyBalance * 7) / 7700
}

/** Projected date to reach goal weight */
export function calcProjectedFinishDate(
  currentWeight: number,
  goalWeight: number,
  weeklyChange: number   // negative = losing
): Date | null {
  if (weeklyChange >= 0) return null
  const weeksNeeded = (currentWeight - goalWeight) / Math.abs(weeklyChange)
  const d = new Date()
  d.setDate(d.getDate() + Math.round(weeksNeeded * 7))
  return d
}

/** Projected weight on a specific future date */
export function calcProjectedWeightOnDate(
  currentWeight: number,
  targetDate: Date,
  weeklyChange: number
): number {
  const daysLeft = Math.max(0, (targetDate.getTime() - Date.now()) / 86_400_000)
  return +(currentWeight + weeklyChange * (daysLeft / 7)).toFixed(1)
}

/** Format a date as "12 Aug 2025" */
export function fmtDate(d: Date): string {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

/** On-track status */
export function calcOnTrackStatus(
  projectedFinish: Date | null,
  targetDate: Date
): 'on-track' | 'ahead' | 'behind' | 'no-data' {
  if (!projectedFinish) return 'no-data'
  const diff = projectedFinish.getTime() - targetDate.getTime()
  if (Math.abs(diff) < 7 * 86_400_000) return 'on-track'
  return diff < 0 ? 'ahead' : 'behind'
}
