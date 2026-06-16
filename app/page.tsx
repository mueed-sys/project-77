'use client'

import { useState, useEffect, useCallback } from 'react'
import { supabase, OWNER_ID } from '@/lib/supabase'
import { ProgressRing } from '@/components/ProgressRing'
import { BottomNav } from '@/components/BottomNav'
import type { UserProfile } from '@/lib/types'
import {
  calcMaintenance,
  calcAdjustedMaintenance,
  calcWeeklyWeightChange,
  calcProjectedFinishDate,
  calcOnTrackStatus,
  fmtDate,
} from '@/lib/calculations'

// ── Types ─────────────────────────────────────────────────────────────────────

interface DayStats {
  maintenanceCals: number
  caloriesIn: number
  workoutCals: number
  netDeficit: number
}

interface WeekStats {
  avgDeficit: number
  projectedKgPerWeek: number
  projectedFinish: Date | null
  onTrackStatus: ReturnType<typeof calcOnTrackStatus>
  daysWithData: number
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function dayBounds(daysAgo = 0) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  const start = new Date(d); start.setHours(0, 0, 0, 0)
  const end   = new Date(d); end.setHours(23, 59, 59, 999)
  return { start: start.toISOString(), end: end.toISOString() }
}

function StatusBadge({ status }: { status: WeekStats['onTrackStatus'] }) {
  const map = {
    'on-track': { label: 'On Track',  cls: 'bg-[rgba(0,255,178,0.12)] text-[#00FFB2] border-[rgba(0,255,178,0.3)]' },
    'ahead':    { label: 'Ahead',     cls: 'bg-[rgba(0,209,255,0.12)] text-[#00D1FF] border-[rgba(0,209,255,0.3)]' },
    'behind':   { label: 'Behind',    cls: 'bg-[rgba(255,61,113,0.12)] text-[#FF3D71] border-[rgba(255,61,113,0.3)]' },
    'no-data':  { label: 'No data',   cls: 'bg-[rgba(255,255,255,0.04)] text-[rgba(255,255,255,0.3)] border-[rgba(255,255,255,0.1)]' },
  }
  const { label, cls } = map[status]
  return (
    <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${cls}`}>
      {label}
    </span>
  )
}

function Stat({ label, value, sub, color = 'text-white', large = false }: {
  label: string; value: string; sub?: string; color?: string; large?: boolean
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={`font-black tabular-nums ${large ? 'text-3xl' : 'text-xl'} ${color}`}>{value}</span>
      {sub && <span className="text-[10px] text-[rgba(255,255,255,0.35)]">{sub}</span>}
      <span className="text-[10px] uppercase tracking-widest text-[rgba(255,255,255,0.3)] mt-0.5">{label}</span>
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const [profile, setProfile]             = useState<UserProfile | null>(null)
  const [currentWeight, setCurrentWeight] = useState<number | null>(null)
  const [today, setToday]                 = useState<DayStats | null>(null)
  const [week, setWeek]                   = useState<WeekStats | null>(null)
  const [loading, setLoading]             = useState(true)

  const [logOpen, setLogOpen]             = useState(false)
  const [weightInput, setWeightInput]     = useState('')
  const [saving, setSaving]               = useState(false)

  const load = useCallback(async () => {
    setLoading(true)

    const sevenDaysAgo = new Date(); sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    const todayBounds  = dayBounds(0)

    const [
      { data: profileData },
      { data: latestWeightArr },
      { data: todayMeals },
      { data: todayWorkouts },
      { data: weekMeals },
      { data: weekWorkouts },
      { data: weekWeights },
    ] = await Promise.all([
      supabase.from('user_profile').select('*').eq('id', OWNER_ID).single(),
      supabase.from('weights').select('value_kg,logged_at').eq('user_id', OWNER_ID).order('logged_at', { ascending: false }).limit(1),
      supabase.from('meals').select('calories').eq('user_id', OWNER_ID).gte('logged_at', todayBounds.start).lte('logged_at', todayBounds.end),
      supabase.from('workouts').select('calories').eq('user_id', OWNER_ID).gte('logged_at', todayBounds.start).lte('logged_at', todayBounds.end),
      supabase.from('meals').select('calories,logged_at').eq('user_id', OWNER_ID).gte('logged_at', sevenDaysAgo.toISOString()),
      supabase.from('workouts').select('calories,logged_at').eq('user_id', OWNER_ID).gte('logged_at', sevenDaysAgo.toISOString()),
      supabase.from('weights').select('value_kg,logged_at').eq('user_id', OWNER_ID).gte('logged_at', sevenDaysAgo.toISOString()).order('logged_at', { ascending: true }),
    ])

    const prof = profileData as UserProfile | null
    setProfile(prof)

    const latestW = (latestWeightArr as Array<{ value_kg: number }> | null)?.[0]?.value_kg ?? null
    setCurrentWeight(latestW)

    if (!prof) { setLoading(false); return }

    const cw          = latestW ?? prof.current_weight
    const maintenance = calcMaintenance(cw, prof.height_cm, prof.age, prof.sex, prof.activity_factor, prof.adjusted_maintenance)

    // Today
    const calIn   = ((todayMeals as Array<{ calories: number }> | null) ?? []).reduce((s, m) => s + m.calories, 0)
    const wrkCals = ((todayWorkouts as Array<{ calories: number | null }> | null) ?? []).reduce((s, w) => s + (w.calories ?? 0), 0)
    setToday({ maintenanceCals: maintenance, caloriesIn: calIn, workoutCals: wrkCals, netDeficit: maintenance + wrkCals - calIn })

    // Week aggregates
    const DAYS          = 7
    const totalCalIn    = ((weekMeals as Array<{ calories: number }> | null) ?? []).reduce((s, m) => s + m.calories, 0)
    const totalWrkCals  = ((weekWorkouts as Array<{ calories: number | null }> | null) ?? []).reduce((s, w) => s + (w.calories ?? 0), 0)
    const avgCalIn      = totalCalIn / DAYS
    const avgWrkCals    = totalWrkCals / DAYS
    const avgBalance    = avgCalIn - maintenance - avgWrkCals
    const avgDeficit    = -avgBalance

    // Self-correcting maintenance
    const weights7d = (weekWeights as Array<{ value_kg: number; logged_at: string }> | null) ?? []
    if (weights7d.length >= 2) {
      const oldW      = weights7d[0].value_kg
      const newWt     = weights7d[weights7d.length - 1].value_kg
      const daysDiff  = (new Date(weights7d[weights7d.length - 1].logged_at).getTime() -
                         new Date(weights7d[0].logged_at).getTime()) / 86_400_000
      const lastAdj   = prof.last_adjustment_date ? new Date(prof.last_adjustment_date) : null
      const daysSince = lastAdj ? (Date.now() - lastAdj.getTime()) / 86_400_000 : 999

      if (daysSince >= 7 && daysDiff >= 3 && avgCalIn > 0) {
        const newMaint = calcAdjustedMaintenance(avgCalIn, avgWrkCals, newWt - oldW, daysDiff)
        if (newMaint > 1000 && newMaint < 5000) {
          supabase.from('user_profile').update({
            adjusted_maintenance: newMaint,
            last_adjustment_date: new Date().toISOString().slice(0, 10),
            updated_at: new Date().toISOString(),
          }).eq('id', OWNER_ID)
        }
      }
    }

    const projWeekly   = calcWeeklyWeightChange(avgBalance)
    const projFinish   = calcProjectedFinishDate(cw, prof.goal_weight, projWeekly)
    const targetDate   = new Date(prof.target_date)
    const status       = calcOnTrackStatus(projFinish, targetDate)

    const daysWithData = new Set(
      [...((weekMeals as Array<{ logged_at: string }> | null) ?? []),
       ...((weekWorkouts as Array<{ logged_at: string }> | null) ?? [])].map(r => r.logged_at.slice(0, 10))
    ).size

    setWeek({ avgDeficit, projectedKgPerWeek: Math.abs(projWeekly), projectedFinish: projFinish, onTrackStatus: status, daysWithData })
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function logWeight() {
    const val = parseFloat(weightInput)
    if (!val || val < 30 || val > 300) return
    setSaving(true)
    await supabase.from('weights').insert({ user_id: OWNER_ID, value_kg: val, logged_at: new Date().toISOString() })
    await supabase.from('user_profile').update({ current_weight: val, updated_at: new Date().toISOString() }).eq('id', OWNER_ID)
    setSaving(false)
    setLogOpen(false)
    setWeightInput('')
    load()
  }

  const goalWeight  = profile?.goal_weight ?? 77
  const startWeight = 105
  const cw          = currentWeight ?? profile?.current_weight ?? startWeight
  const remaining   = Math.max(0, cw - goalWeight).toFixed(1)
  const targetDate  = profile?.target_date ? new Date(profile.target_date) : null

  if (loading) {
    return (
      <main className="min-h-dvh bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#00FFB2] border-t-transparent animate-spin" />
          <p className="text-[rgba(255,255,255,0.3)] text-sm">Loading…</p>
        </div>
        <BottomNav />
      </main>
    )
  }

  return (
    <main className="min-h-dvh bg-black pb-28">
      {/* ── Header ── */}
      <header className="px-5 pt-14 pb-2">
        <p className="text-[10px] uppercase tracking-[0.2em] text-[rgba(255,255,255,0.35)]">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
        </p>
        <h1 className="text-2xl font-black tracking-tight mt-0.5 bg-gradient-to-r from-[#00FFB2] to-[#00D1FF] bg-clip-text text-transparent">
          PROJECT 77
        </h1>
      </header>

      {/* ── Progress ring ── */}
      <div className="flex flex-col items-center pt-2 pb-1">
        <ProgressRing current={cw} start={startWeight} goal={goalWeight} size={240} />

        <div className="flex items-center gap-8 mt-1">
          <div className="text-center">
            <p className="text-[10px] uppercase tracking-wider text-[rgba(255,255,255,0.3)]">Start</p>
            <p className="text-base font-black text-[rgba(255,255,255,0.4)]">{startWeight}</p>
          </div>
          <div className="text-center">
            <p className="text-[10px] uppercase tracking-wider text-[rgba(255,255,255,0.3)]">To go</p>
            <p className="text-base font-black text-[#FFB800]">{remaining} kg</p>
          </div>
          <div className="text-center">
            <p className="text-[10px] uppercase tracking-wider text-[rgba(255,255,255,0.3)]">Goal</p>
            <p className="text-base font-black text-[#00FFB2]">{goalWeight}</p>
          </div>
        </div>

        <button
          onClick={() => { setWeightInput(cw.toFixed(1)); setLogOpen(true) }}
          className="mt-4 h-9 px-5 rounded-full border border-[rgba(0,255,178,0.3)] text-[#00FFB2] text-xs font-bold tracking-wide active:scale-95 transition-transform"
        >
          + Log weight
        </button>
      </div>

      {/* ── Today ── */}
      <section className="px-5 mt-3">
        <p className="text-[10px] uppercase tracking-[0.2em] text-[rgba(255,255,255,0.35)] mb-2 px-1">Today</p>
        <div className="glass rounded-2xl p-5">
          {today ? (
            <>
              <div className="flex justify-around">
                <Stat label="Calories in"  value={Math.round(today.caloriesIn).toString()}  sub="kcal" />
                <div className="w-px bg-[rgba(255,255,255,0.06)]" />
                <Stat label="Burned"       value={Math.round(today.workoutCals).toString()}  sub="kcal" color="text-[#00D1FF]" />
                <div className="w-px bg-[rgba(255,255,255,0.06)]" />
                <Stat
                  label={today.netDeficit >= 0 ? 'Deficit' : 'Surplus'}
                  value={Math.abs(Math.round(today.netDeficit)).toString()}
                  sub="kcal"
                  color={today.netDeficit >= 0 ? 'text-[#00FFB2]' : 'text-[#FF3D71]'}
                  large
                />
              </div>
              <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.05)] space-y-1">
                <div className="flex justify-between text-xs text-[rgba(255,255,255,0.25)]">
                  <span>Maintenance (TDEE)</span>
                  <span>{Math.round(today.maintenanceCals)} kcal</span>
                </div>
                <div className="flex justify-between text-xs text-[rgba(255,255,255,0.25)]">
                  <span>Total out (TDEE + exercise)</span>
                  <span>{Math.round(today.maintenanceCals + today.workoutCals)} kcal</span>
                </div>
              </div>
            </>
          ) : (
            <p className="text-center text-[rgba(255,255,255,0.25)] text-sm">No data logged today</p>
          )}
        </div>
      </section>

      {/* ── This week ── */}
      <section className="px-5 mt-4">
        <p className="text-[10px] uppercase tracking-[0.2em] text-[rgba(255,255,255,0.35)] mb-2 px-1">
          This week · {week?.daysWithData ?? 0}/7 days tracked
        </p>
        <div className="glass rounded-2xl p-5">
          {week && week.daysWithData > 0 ? (
            <>
              <div className="flex justify-around mb-5">
                <Stat
                  label="Avg deficit"
                  value={Math.round(week.avgDeficit).toString()}
                  sub="kcal/day"
                  color={week.avgDeficit >= 0 ? 'text-[#00FFB2]' : 'text-[#FF3D71]'}
                />
                <div className="w-px bg-[rgba(255,255,255,0.06)]" />
                <Stat
                  label="Proj loss"
                  value={week.projectedKgPerWeek.toFixed(2)}
                  sub="kg / week"
                  color="text-[#00D1FF]"
                />
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[rgba(255,255,255,0.05)]">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-[rgba(255,255,255,0.3)]">Projected finish</p>
                  <p className="text-base font-bold text-white mt-0.5">
                    {week.projectedFinish ? fmtDate(week.projectedFinish) : '—'}
                  </p>
                  {targetDate && (
                    <p className="text-xs text-[rgba(255,255,255,0.3)] mt-0.5">
                      Target: {fmtDate(targetDate)}
                    </p>
                  )}
                </div>
                <StatusBadge status={week.onTrackStatus} />
              </div>
            </>
          ) : (
            <p className="text-center text-[rgba(255,255,255,0.25)] text-sm py-2">
              Log meals & workouts for 3+ days to see predictions
            </p>
          )}
        </div>
      </section>

      {/* ── Weight log sheet ── */}
      {logOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
          onClick={e => { if (e.target === e.currentTarget) setLogOpen(false) }}
        >
          <div className="w-full max-w-lg rounded-t-3xl bg-[#0f0f0f] border-t border-[rgba(255,255,255,0.08)] px-6 pt-5 pb-10">
            <div className="w-10 h-1 rounded-full bg-[rgba(255,255,255,0.12)] mx-auto mb-5" />
            <p className="text-[10px] uppercase tracking-[0.2em] text-[rgba(255,255,255,0.35)] mb-0.5">Log weight</p>
            <p className="text-lg font-bold mb-5">What are you at today?</p>
            <div className="flex items-center gap-3 mb-6">
              <input
                type="number"
                value={weightInput}
                onChange={e => setWeightInput(e.target.value)}
                step="0.1"
                min={30}
                max={300}
                autoFocus
                className="w-40 h-16 rounded-2xl glass text-4xl font-black text-center text-white focus:outline-none focus:border-[rgba(0,255,178,0.4)] transition-colors"
              />
              <span className="text-[rgba(255,255,255,0.4)]">kg</span>
            </div>
            <button
              onClick={logWeight}
              disabled={saving || !weightInput}
              className="w-full h-14 rounded-2xl bg-[#00FFB2] text-black font-black text-base disabled:opacity-40 active:scale-[0.99] transition-all"
            >
              {saving ? 'Saving…' : 'Log weight'}
            </button>
          </div>
        </div>
      )}

      <BottomNav />
    </main>
  )
}
