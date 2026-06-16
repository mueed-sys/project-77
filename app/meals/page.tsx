'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { getClient } from '@/lib/supabase'
import type { Meal, FoodProduct, MealType } from '@/lib/types'

// ── OpenFoodFacts helpers ───────────────────────────────────────────────────

function parseProduct(p: Record<string, unknown>): FoodProduct | null {
  const n = p.nutriments as Record<string, number> | undefined
  if (!n || !n['energy-kcal_100g']) return null
  const name = (p.product_name as string | undefined)?.trim()
  if (!name) return null
  return {
    id: (p.code ?? p.id ?? Math.random().toString()) as string,
    name,
    calories: Math.round(n['energy-kcal_100g']),
    protein:  Math.round(n['proteins_100g']      ?? 0),
    carbs:    Math.round(n['carbohydrates_100g']  ?? 0),
    fat:      Math.round(n['fat_100g']            ?? 0),
  }
}

async function fetchFoodResults(query: string): Promise<FoodProduct[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=20`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Search failed')
  const data = await res.json() as { products?: unknown[] }
  return (data.products ?? [])
    .map(p => parseProduct(p as Record<string, unknown>))
    .filter((p): p is FoodProduct => p !== null)
}

// ── Sub-components ───────────────────────────────────────────────────────────

function MacroPill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <span className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.06)]`}>
      <span className={`text-xs font-bold ${color}`}>{value}g</span>
      <span className="text-[10px] text-[rgba(255,255,255,0.35)] uppercase tracking-wider">{label}</span>
    </span>
  )
}

function MealCard({ meal, onDelete }: { meal: Meal; onDelete: (id: string) => void }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-[rgba(255,255,255,0.05)] last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white truncate">{meal.name}</p>
        <p className="text-xs text-[rgba(255,255,255,0.4)] mt-0.5">
          {meal.grams}g
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <div className="text-right">
          <p className="text-sm font-bold text-[#00FFB2]">{Math.round(meal.calories)}</p>
          <p className="text-[10px] text-[rgba(255,255,255,0.35)]">kcal</p>
        </div>
        <div className="hidden sm:flex gap-2">
          <MacroPill label="P" value={Math.round(meal.protein)} color="text-[#00D1FF]" />
          <MacroPill label="C" value={Math.round(meal.carbs)}   color="text-[#FFB800]" />
          <MacroPill label="F" value={Math.round(meal.fat)}     color="text-[rgba(255,255,255,0.6)]" />
        </div>
        <button
          onClick={() => onDelete(meal.id)}
          className="text-[rgba(255,255,255,0.2)] hover:text-[#FF3D71] transition-colors text-lg leading-none px-1"
          aria-label="Delete"
        >
          ×
        </button>
      </div>
    </div>
  )
}

function MacroBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.min((value / total) * 100, 100) : 0
  return (
    <div className="flex-1">
      <div className="flex justify-between items-baseline mb-1.5">
        <span className="text-[10px] uppercase tracking-widest text-[rgba(255,255,255,0.4)]">{label}</span>
        <span className={`text-xs font-bold ${color}`}>{Math.round(value)}g</span>
      </div>
      <div className="h-1 rounded-full bg-[rgba(255,255,255,0.06)]">
        <div
          className={`h-full rounded-full transition-all duration-700 ${color.replace('text-', 'bg-')}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

// ── Main page ────────────────────────────────────────────────────────────────

const MEAL_TYPES: { key: MealType; label: string; icon: string }[] = [
  { key: 'breakfast', label: 'Breakfast', icon: '🌅' },
  { key: 'lunch',     label: 'Lunch',     icon: '☀️'  },
  { key: 'dinner',    label: 'Dinner',    icon: '🌙'  },
  { key: 'snack',     label: 'Snack',     icon: '⚡'  },
]

const MACRO_TARGETS = { calories: 1800, protein: 160, carbs: 150, fat: 60 }

type View = 'list' | 'search' | 'detail'

export default function MealsPage() {
  const supabase = getClient()
  const cacheRef = useRef<Map<string, FoodProduct[]>>(new Map())

  // Auth
  const [userId, setUserId] = useState<string | null>(null)

  // Meals state
  const [meals, setMeals] = useState<Meal[]>([])
  const [loadingMeals, setLoadingMeals] = useState(true)

  // UI state
  const [view, setView] = useState<View>('list')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<FoodProduct[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  // Detail state
  const [selected, setSelected] = useState<FoodProduct | null>(null)
  const [grams, setGrams] = useState('100')
  const [mealType, setMealType] = useState<MealType>('lunch')
  const [saving, setSaving] = useState(false)

  // ── Auto sign-in (anonymous) + load today's meals ────────────────────────
  useEffect(() => {
    async function init() {
      let { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        // No session — create one anonymously, no login screen
        const { data } = await supabase.auth.signInAnonymously()
        user = data.user
      }
      if (!user) return
      setUserId(user.id)
      await loadMeals(user.id)
    }
    init()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadMeals(uid: string) {
    setLoadingMeals(true)
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    const todayEnd = new Date()
    todayEnd.setHours(23, 59, 59, 999)

    const { data } = await supabase
      .from('meals')
      .select('*')
      .eq('user_id', uid)
      .gte('logged_at', todayStart.toISOString())
      .lte('logged_at', todayEnd.toISOString())
      .order('logged_at', { ascending: true })

    setMeals((data as Meal[]) ?? [])
    setLoadingMeals(false)
  }

  // ── Food search ──────────────────────────────────────────────────────────
  const handleSearch = useCallback(async () => {
    const q = query.trim()
    if (!q) return
    setSearching(true)
    setSearchError(null)

    const cached = cacheRef.current.get(q.toLowerCase())
    if (cached) { setResults(cached); setSearching(false); return }

    try {
      const products = await fetchFoodResults(q)
      cacheRef.current.set(q.toLowerCase(), products)
      setResults(products)
      if (products.length === 0) setSearchError('No results with calorie data found.')
    } catch {
      setSearchError('Search failed. Check your connection.')
    } finally {
      setSearching(false)
    }
  }, [query])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleSearch()
  }

  // ── Save meal ────────────────────────────────────────────────────────────
  async function saveMeal() {
    if (!selected || !userId) return
    const g = Math.max(1, parseFloat(grams) || 100)
    const scale = g / 100
    setSaving(true)

    const { data, error } = await supabase
      .from('meals')
      .insert({
        user_id:   userId,
        name:      selected.name,
        calories:  +(selected.calories * scale).toFixed(2),
        protein:   +(selected.protein  * scale).toFixed(2),
        carbs:     +(selected.carbs    * scale).toFixed(2),
        fat:       +(selected.fat      * scale).toFixed(2),
        grams:     g,
        meal_type: mealType,
        logged_at: new Date().toISOString(),
      })
      .select()
      .single()

    setSaving(false)
    if (!error && data) {
      setMeals(prev => [...prev, data as Meal])
      setSelected(null)
      setGrams('100')
      setView('list')
      setQuery('')
      setResults([])
    }
  }

  // ── Delete meal ───────────────────────────────────────────────────────────
  async function deleteMeal(id: string) {
    await supabase.from('meals').delete().eq('id', id)
    setMeals(prev => prev.filter(m => m.id !== id))
  }

  // ── Derived totals ────────────────────────────────────────────────────────
  const totals = meals.reduce(
    (acc, m) => ({ calories: acc.calories + m.calories, protein: acc.protein + m.protein, carbs: acc.carbs + m.carbs, fat: acc.fat + m.fat }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )

  const scaledMacros = selected
    ? (() => {
        const g = Math.max(1, parseFloat(grams) || 100)
        const s = g / 100
        return {
          calories: +(selected.calories * s).toFixed(0),
          protein:  +(selected.protein  * s).toFixed(1),
          carbs:    +(selected.carbs    * s).toFixed(1),
          fat:      +(selected.fat      * s).toFixed(1),
        }
      })()
    : null

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <main className="min-h-dvh bg-black pb-24">
      {/* ── Header ── */}
      <header className="sticky top-0 z-20 bg-black/90 backdrop-blur-xl border-b border-[rgba(255,255,255,0.06)] px-5 pt-14 pb-4">
        <div className="flex items-center justify-between">
          {view !== 'list' ? (
            <button
              onClick={() => {
                if (view === 'detail') { setSelected(null); setView('search') }
                else { setView('list'); setQuery(''); setResults([]) }
              }}
              className="flex items-center gap-2 text-sm text-[rgba(255,255,255,0.5)] hover:text-white transition-colors"
            >
              ← Back
            </button>
          ) : (
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[rgba(255,255,255,0.35)]">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
              </p>
              <h1 className="text-xl font-bold tracking-tight mt-0.5">Meals</h1>
            </div>
          )}
          {view === 'list' && (
            <button
              onClick={() => setView('search')}
              className="h-9 px-4 rounded-full bg-[#00FFB2] text-black text-xs font-bold tracking-wide active:scale-95 transition-transform"
            >
              + Add food
            </button>
          )}
        </div>

        {/* Daily summary — always visible */}
        {view === 'list' && (
          <div className="mt-4 glass rounded-2xl p-4">
            <div className="flex items-baseline gap-2 mb-3">
              <span className="text-3xl font-black text-[#00FFB2]">{Math.round(totals.calories)}</span>
              <span className="text-sm text-[rgba(255,255,255,0.4)]">/ {MACRO_TARGETS.calories} kcal</span>
              <span className="ml-auto text-xs text-[rgba(255,255,255,0.35)]">
                {Math.round(MACRO_TARGETS.calories - totals.calories)} remaining
              </span>
            </div>
            <div className="flex gap-4">
              <MacroBar label="Protein" value={totals.protein} total={MACRO_TARGETS.protein} color="text-[#00D1FF]" />
              <MacroBar label="Carbs"   value={totals.carbs}   total={MACRO_TARGETS.carbs}   color="text-[#FFB800]" />
              <MacroBar label="Fat"     value={totals.fat}     total={MACRO_TARGETS.fat}     color="text-[rgba(255,255,255,0.6)]" />
            </div>
          </div>
        )}
      </header>

      {/* ── List view ── */}
      {view === 'list' && (
        <div className="px-5 pt-5 space-y-2">
          {MEAL_TYPES.map(({ key, label, icon }) => {
            const items = meals.filter(m => m.meal_type === key)
            const sectionCal = items.reduce((s, m) => s + m.calories, 0)
            return (
              <div key={key} className="glass rounded-2xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-[rgba(255,255,255,0.05)]">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{icon}</span>
                    <span className="text-sm font-semibold">{label}</span>
                  </div>
                  {sectionCal > 0 && (
                    <span className="text-xs text-[rgba(255,255,255,0.4)]">
                      {Math.round(sectionCal)} kcal
                    </span>
                  )}
                </div>
                <div className="px-4">
                  {loadingMeals ? (
                    <p className="text-xs text-[rgba(255,255,255,0.2)] py-4 text-center">Loading…</p>
                  ) : items.length === 0 ? (
                    <p className="text-xs text-[rgba(255,255,255,0.2)] py-4 text-center">Nothing logged</p>
                  ) : (
                    items.map(m => <MealCard key={m.id} meal={m} onDelete={deleteMeal} />)
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Search view ── */}
      {view === 'search' && (
        <div className="px-5 pt-5">
          {/* Search input */}
          <div className="flex gap-2 mb-5">
            <input
              autoFocus
              type="text"
              placeholder="Search food (e.g. chicken breast, rice…)"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 h-12 rounded-xl glass px-4 text-sm text-white placeholder:text-[rgba(255,255,255,0.25)] focus:outline-none focus:border-[rgba(0,255,178,0.4)] transition-colors"
            />
            <button
              onClick={handleSearch}
              disabled={searching || !query.trim()}
              className="h-12 px-5 rounded-xl bg-[#00FFB2] text-black text-sm font-bold disabled:opacity-40 active:scale-95 transition-transform"
            >
              {searching ? '…' : 'Search'}
            </button>
          </div>

          {searchError && (
            <p className="text-[#FF3D71] text-sm text-center mb-4">{searchError}</p>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-widest text-[rgba(255,255,255,0.3)] mb-3">
                {results.length} results · per 100g
              </p>
              {results.map(product => (
                <button
                  key={product.id}
                  onClick={() => { setSelected(product); setView('detail') }}
                  className="w-full glass rounded-xl p-4 text-left active:scale-[0.99] transition-transform hover:border-[rgba(255,255,255,0.14)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-white leading-tight flex-1">{product.name}</p>
                    <span className="text-sm font-black text-[#00FFB2] shrink-0">{product.calories} kcal</span>
                  </div>
                  <div className="flex gap-4 mt-2">
                    <span className="text-xs text-[#00D1FF]">P {product.protein}g</span>
                    <span className="text-xs text-[#FFB800]">C {product.carbs}g</span>
                    <span className="text-xs text-[rgba(255,255,255,0.4)]">F {product.fat}g</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {!searching && results.length === 0 && !searchError && query && (
            <p className="text-center text-[rgba(255,255,255,0.25)] text-sm mt-12">
              Hit Search to find foods
            </p>
          )}

          {!query && (
            <p className="text-center text-[rgba(255,255,255,0.25)] text-sm mt-12">
              Powered by OpenFoodFacts
            </p>
          )}
        </div>
      )}

      {/* ── Detail / confirm view ── */}
      {view === 'detail' && selected && (
        <div className="px-5 pt-5 space-y-4">
          {/* Food name card */}
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-widest text-[rgba(255,255,255,0.35)] mb-1">Selected food</p>
            <p className="text-lg font-bold leading-snug">{selected.name}</p>
            <p className="text-xs text-[rgba(255,255,255,0.35)] mt-1">Per 100g</p>
            <div className="flex gap-3 mt-3">
              <MacroPill label="kcal" value={selected.calories} color="text-[#00FFB2]" />
              <MacroPill label="prot" value={selected.protein}  color="text-[#00D1FF]" />
              <MacroPill label="carbs" value={selected.carbs}   color="text-[#FFB800]" />
              <MacroPill label="fat" value={selected.fat}       color="text-[rgba(255,255,255,0.6)]" />
            </div>
          </div>

          {/* Gram input */}
          <div className="glass rounded-2xl p-5">
            <label className="text-xs uppercase tracking-widest text-[rgba(255,255,255,0.35)] block mb-3">
              How many grams?
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                value={grams}
                onChange={e => setGrams(e.target.value)}
                min={1}
                max={5000}
                className="w-32 h-14 rounded-xl glass text-3xl font-black text-center text-white focus:outline-none focus:border-[rgba(0,255,178,0.4)] transition-colors"
              />
              <span className="text-[rgba(255,255,255,0.4)] text-sm">grams</span>
            </div>

            {/* Scaled macros preview */}
            {scaledMacros && (
              <div className="mt-4 pt-4 border-t border-[rgba(255,255,255,0.06)] flex gap-3 flex-wrap">
                <MacroPill label="kcal" value={+scaledMacros.calories} color="text-[#00FFB2]" />
                <MacroPill label="prot" value={+scaledMacros.protein}  color="text-[#00D1FF]" />
                <MacroPill label="carbs" value={+scaledMacros.carbs}   color="text-[#FFB800]" />
                <MacroPill label="fat"  value={+scaledMacros.fat}      color="text-[rgba(255,255,255,0.6)]" />
              </div>
            )}
          </div>

          {/* Meal type */}
          <div className="glass rounded-2xl p-5">
            <p className="text-xs uppercase tracking-widest text-[rgba(255,255,255,0.35)] mb-3">Meal type</p>
            <div className="grid grid-cols-4 gap-2">
              {MEAL_TYPES.map(({ key, label, icon }) => (
                <button
                  key={key}
                  onClick={() => setMealType(key)}
                  className={`flex flex-col items-center gap-1 py-3 rounded-xl text-xs font-medium transition-all ${
                    mealType === key
                      ? 'bg-[rgba(0,255,178,0.12)] border border-[rgba(0,255,178,0.4)] text-[#00FFB2]'
                      : 'glass text-[rgba(255,255,255,0.5)] hover:text-white'
                  }`}
                >
                  <span className="text-lg">{icon}</span>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Save button */}
          <button
            onClick={saveMeal}
            disabled={saving}
            className="w-full h-14 rounded-2xl bg-[#00FFB2] text-black font-black text-base tracking-wide disabled:opacity-50 active:scale-[0.99] transition-all"
          >
            {saving ? 'Saving…' : `Log ${scaledMacros?.calories ?? '—'} kcal`}
          </button>
        </div>
      )}
    </main>
  )
}
