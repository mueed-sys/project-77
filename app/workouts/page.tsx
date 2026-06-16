'use client'

import { useState, useEffect, useCallback } from 'react'
import { supabase, OWNER_ID } from '@/lib/supabase'
import { BottomNav } from '@/components/BottomNav'
import { MET_VALUES, calcWorkoutCalories } from '@/lib/calculations'
import type { Workout } from '@/lib/types'

// ── Types ─────────────────────────────────────────────────────────────────────

type WorkoutCategory = 'cardio' | 'weights' | 'sports' | 'walking'

const ACTIVITY_TYPE_MAP: Record<string, WorkoutCategory> = {
  'Walking (slow)':       'walking',
  'Walking (brisk)':      'walking',
  'Treadmill (light)':    'cardio',
  'Treadmill (moderate)': 'cardio',
  'Treadmill (fast)':     'cardio',
  'Running':              'cardio',
  'Cycling (easy)':       'cardio',
  'Cycling (moderate)':   'cardio',
  'Cycling (hard)':       'cardio',
  'Weight training':      'weights',
  'HIIT':                 'cardio',
  'Swimming':             'cardio',
  'Sports':               'sports',
}

const ACTIVITY_LIST = Object.keys(MET_VALUES)

// ── Sub-components ────────────────────────────────────────────────────────────

function WorkoutRow({ workout, onDelete }: { workout: Workout; onDelete: (id: string) => void }) {
  const typeColors: Record<WorkoutCategory, string> = {
    cardio:  'text-[#00D1FF]',
    weights: 'text-[#FFB800]',
    sports:  'text-[rgba(255,255,255,0.6)]',
    walking: 'text-[#00FFB2]',
  }
  const color = typeColors[workout.type as WorkoutCategory] ?? 'text-white'

  return (
    <div className="flex items-center gap-3 py-3 border-b border-[rgba(255,255,255,0.05)] last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white truncate">{workout.name}</p>
        {workout.duration_min && (
          <p className="text-xs text-[rgba(255,255,255,0.35)] mt-0.5">{workout.duration_min} min</p>
        )}
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {workout.calories != null && (
          <div className="text-right">
            <p className={`text-sm font-bold ${color}`}>{Math.round(workout.calories)}</p>
            <p className="text-[10px] text-[rgba(255,255,255,0.35)]">kcal</p>
          </div>
        )}
        <button
          onClick={() => onDelete(workout.id)}
          className="text-[rgba(255,255,255,0.2)] hover:text-[#FF3D71] transition-colors text-lg leading-none px-1"
          aria-label="Delete"
        >
          ×
        </button>
      </div>
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function WorkoutsPage() {
  const [workouts, setWorkouts]       = useState<Workout[]>([])
  const [loading, setLoading]         = useState(true)
  const [showForm, setShowForm]       = useState(false)

  // Form state
  const [activity, setActivity]       = useState(ACTIVITY_LIST[0])
  const [duration, setDuration]       = useState('30')
  const [notes, setNotes]             = useState('')
  const [bodyWeight, setBodyWeight]   = useState('') // kg — needed for MET calc
  const [saving, setSaving]           = useState(false)

  // Load user's latest weight for the MET formula
  useEffect(() => {
    supabase
      .from('weights')
      .select('value_kg')
      .eq('user_id', OWNER_ID)
      .order('logged_at', { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data?.[0]) setBodyWeight(String(data[0].value_kg))
        else {
          supabase.from('user_profile').select('current_weight').eq('id', OWNER_ID).single()
            .then(({ data: p }) => { if (p) setBodyWeight(String(p.current_weight)) })
        }
      })
  }, [])

  const loadWorkouts = useCallback(async () => {
    setLoading(true)
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const end   = new Date(); end.setHours(23, 59, 59, 999)
    const { data } = await supabase
      .from('workouts')
      .select('*')
      .eq('user_id', OWNER_ID)
      .gte('logged_at', start.toISOString())
      .lte('logged_at', end.toISOString())
      .order('logged_at', { ascending: false })
    setWorkouts((data as Workout[]) ?? [])
    setLoading(false)
  }, [])

  useEffect(() => { loadWorkouts() }, [loadWorkouts])

  // Derived: preview calories
  const met          = MET_VALUES[activity] ?? 3.5
  const durMin       = Math.max(1, parseInt(duration) || 30)
  const weightKg     = parseFloat(bodyWeight) || 90
  const previewCals  = calcWorkoutCalories(met, weightKg, durMin)

  async function saveWorkout() {
    setSaving(true)
    const type: WorkoutCategory = ACTIVITY_TYPE_MAP[activity] ?? 'cardio'
    await supabase.from('workouts').insert({
      user_id:      OWNER_ID,
      type,
      name:         activity,
      duration_min: durMin,
      calories:     previewCals,
      notes:        notes.trim() || null,
      logged_at:    new Date().toISOString(),
    })
    setSaving(false)
    setShowForm(false)
    setNotes('')
    setDuration('30')
    loadWorkouts()
  }

  async function deleteWorkout(id: string) {
    await supabase.from('workouts').delete().eq('id', id)
    setWorkouts(prev => prev.filter(w => w.id !== id))
  }

  const totalCals = workouts.reduce((s, w) => s + (w.calories ?? 0), 0)
  const totalMins = workouts.reduce((s, w) => s + (w.duration_min ?? 0), 0)

  return (
    <main className="min-h-dvh bg-black pb-28">
      {/* ── Header ── */}
      <header className="sticky top-0 z-20 bg-black/90 backdrop-blur-xl border-b border-[rgba(255,255,255,0.06)] px-5 pt-14 pb-4">
        <div className="flex items-center justify-between">
          {showForm ? (
            <button
              onClick={() => setShowForm(false)}
              className="flex items-center gap-2 text-sm text-[rgba(255,255,255,0.5)] hover:text-white transition-colors"
            >
              ← Back
            </button>
          ) : (
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[rgba(255,255,255,0.35)]">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </p>
              <h1 className="text-xl font-bold tracking-tight mt-0.5">Workouts</h1>
            </div>
          )}
          {!showForm && (
            <button
              onClick={() => setShowForm(true)}
              className="h-9 px-4 rounded-full bg-[#00FFB2] text-black text-xs font-bold tracking-wide active:scale-95 transition-transform"
            >
              + Log workout
            </button>
          )}
        </div>

        {/* Daily summary strip */}
        {!showForm && (
          <div className="flex gap-4 mt-4">
            <div className="flex-1 glass rounded-xl px-4 py-3 flex flex-col items-center">
              <span className="text-xl font-black text-[#00D1FF]">{Math.round(totalCals)}</span>
              <span className="text-[10px] uppercase tracking-widest text-[rgba(255,255,255,0.35)] mt-0.5">kcal burned</span>
            </div>
            <div className="flex-1 glass rounded-xl px-4 py-3 flex flex-col items-center">
              <span className="text-xl font-black text-[rgba(255,255,255,0.7)]">{totalMins}</span>
              <span className="text-[10px] uppercase tracking-widest text-[rgba(255,255,255,0.35)] mt-0.5">minutes</span>
            </div>
            <div className="flex-1 glass rounded-xl px-4 py-3 flex flex-col items-center">
              <span className="text-xl font-black text-[rgba(255,255,255,0.7)]">{workouts.length}</span>
              <span className="text-[10px] uppercase tracking-widest text-[rgba(255,255,255,0.35)] mt-0.5">sessions</span>
            </div>
          </div>
        )}
      </header>

      {/* ── Log form ── */}
      {showForm && (
        <div className="px-5 pt-5 space-y-4">
          {/* Activity picker */}
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-widest text-[rgba(255,255,255,0.35)] mb-3">Activity</p>
            <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto">
              {ACTIVITY_LIST.map(act => (
                <button
                  key={act}
                  onClick={() => setActivity(act)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-medium text-left transition-all ${
                    activity === act
                      ? 'bg-[rgba(0,255,178,0.12)] border border-[rgba(0,255,178,0.4)] text-[#00FFB2]'
                      : 'glass text-[rgba(255,255,255,0.55)] hover:text-white'
                  }`}
                >
                  <span className="block">{act}</span>
                  <span className={`text-[10px] mt-0.5 ${activity === act ? 'text-[rgba(0,255,178,0.6)]' : 'text-[rgba(255,255,255,0.25)]'}`}>
                    MET {MET_VALUES[act]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Duration */}
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-widest text-[rgba(255,255,255,0.35)] mb-3">Duration</p>
            <div className="flex items-center gap-3">
              <input
                type="number"
                value={duration}
                onChange={e => setDuration(e.target.value)}
                min={1}
                max={600}
                className="w-32 h-14 rounded-xl glass text-3xl font-black text-center text-white focus:outline-none focus:border-[rgba(0,255,178,0.4)] transition-colors"
              />
              <span className="text-[rgba(255,255,255,0.4)] text-sm">minutes</span>
            </div>

            {/* Calorie preview */}
            <div className="mt-4 pt-4 border-t border-[rgba(255,255,255,0.06)] flex items-baseline gap-2">
              <span className="text-3xl font-black text-[#00D1FF]">{previewCals}</span>
              <span className="text-sm text-[rgba(255,255,255,0.4)]">kcal estimated</span>
              <span className="ml-auto text-xs text-[rgba(255,255,255,0.25)]">
                @ {weightKg} kg bodyweight
              </span>
            </div>
          </div>

          {/* Notes (optional) */}
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-widest text-[rgba(255,255,255,0.35)] mb-3">Notes <span className="normal-case opacity-50">(optional)</span></p>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. felt strong today, 5km in 28min…"
              rows={2}
              className="w-full glass rounded-xl px-4 py-3 text-sm text-white placeholder:text-[rgba(255,255,255,0.2)] focus:outline-none focus:border-[rgba(0,255,178,0.3)] transition-colors resize-none"
            />
          </div>

          <button
            onClick={saveWorkout}
            disabled={saving}
            className="w-full h-14 rounded-2xl bg-[#00FFB2] text-black font-black text-base disabled:opacity-40 active:scale-[0.99] transition-all"
          >
            {saving ? 'Saving…' : `Log ${previewCals} kcal`}
          </button>
        </div>
      )}

      {/* ── Today's workouts list ── */}
      {!showForm && (
        <div className="px-5 pt-5">
          <div className="glass rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[rgba(255,255,255,0.05)]">
              <p className="text-sm font-semibold">Today's sessions</p>
            </div>
            <div className="px-4">
              {loading ? (
                <p className="text-xs text-[rgba(255,255,255,0.2)] py-4 text-center">Loading…</p>
              ) : workouts.length === 0 ? (
                <p className="text-xs text-[rgba(255,255,255,0.2)] py-6 text-center">No workouts logged yet today</p>
              ) : (
                workouts.map(w => <WorkoutRow key={w.id} workout={w} onDelete={deleteWorkout} />)
              )}
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </main>
  )
}
