import { NextRequest, NextResponse } from 'next/server'

interface OFFNutriments {
  'energy-kcal_100g'?: number
  'energy-kcal'?: number
  energy_100g?: number        // kJ fallback
  proteins_100g?: number
  carbohydrates_100g?: number
  fat_100g?: number
}

interface OFFProduct {
  code?: string
  id?: string
  product_name?: string
  product_name_en?: string
  nutriments?: OFFNutriments
}

function getKcal(n: OFFNutriments): number | null {
  if (n['energy-kcal_100g'] && n['energy-kcal_100g'] > 0)
    return Math.round(n['energy-kcal_100g'])
  if (n['energy-kcal'] && n['energy-kcal'] > 0)
    return Math.round(n['energy-kcal'])
  // kJ → kcal
  if (n['energy_100g'] && n['energy_100g'] > 0)
    return Math.round(n['energy_100g'] / 4.184)
  return null
}

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get('q')?.trim()
  if (!query) return NextResponse.json({ results: [] })

  const url =
    `https://world.openfoodfacts.org/cgi/search.pl` +
    `?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=30`

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Project77FitnessApp/1.0' },
      next: { revalidate: 300 }, // cache 5 min on server
    })
    if (!res.ok) throw new Error(`OFF returned ${res.status}`)

    const data = await res.json() as { products?: OFFProduct[] }

    const results = (data.products ?? [])
      .map((p) => {
        const n = p.nutriments ?? {}
        const calories = getKcal(n)
        if (!calories) return null

        const name = (p.product_name_en || p.product_name || '').trim()
        if (!name) return null

        return {
          id:       p.code ?? p.id ?? String(Math.random()),
          name,
          calories,
          protein:  Math.round(n.proteins_100g      ?? 0),
          carbs:    Math.round(n.carbohydrates_100g  ?? 0),
          fat:      Math.round(n.fat_100g            ?? 0),
        }
      })
      .filter(Boolean)

    return NextResponse.json({ results })
  } catch (err) {
    console.error('food-search error:', err)
    return NextResponse.json({ error: 'Search failed' }, { status: 502 })
  }
}
