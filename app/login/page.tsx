'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { getClient } from '@/lib/supabase'

type Mode = 'login' | 'signup'

export default function LoginPage() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const supabase = getClient()

    const { error: authError } = mode === 'signup'
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password })

    setLoading(false)

    if (authError) {
      setError(authError.message)
      return
    }

    router.push('/meals')
    router.refresh()
  }

  return (
    <main className="min-h-dvh bg-black flex flex-col items-center justify-center px-6">
      {/* Logo */}
      <div className="mb-12 text-center">
        <p className="text-[11px] tracking-[0.3em] text-[rgba(255,255,255,0.35)] uppercase mb-2">
          Personal Transformation OS
        </p>
        <h1 className="text-5xl font-black tracking-tighter">
          <span className="gradient-text">PROJECT</span>
          <span className="text-white"> 77</span>
        </h1>
        <p className="mt-3 text-sm text-[rgba(255,255,255,0.4)]">
          Every decision moves the number.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-3">
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          required
          className="w-full h-12 rounded-xl glass px-4 text-sm text-white placeholder:text-[rgba(255,255,255,0.3)] focus:outline-none focus:border-[rgba(0,255,178,0.4)] transition-colors"
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          required
          minLength={6}
          className="w-full h-12 rounded-xl glass px-4 text-sm text-white placeholder:text-[rgba(255,255,255,0.3)] focus:outline-none focus:border-[rgba(0,255,178,0.4)] transition-colors"
        />

        {error && (
          <p className="text-[#FF3D71] text-xs px-1">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-[#00FFB2] text-black font-bold text-sm tracking-wide disabled:opacity-50 transition-opacity active:scale-[0.98] transition-transform"
        >
          {loading ? '…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>

        <button
          type="button"
          onClick={() => { setMode(m => m === 'login' ? 'signup' : 'login'); setError(null) }}
          className="w-full text-center text-xs text-[rgba(255,255,255,0.35)] hover:text-[rgba(255,255,255,0.6)] transition-colors py-2"
        >
          {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
        </button>
      </form>
    </main>
  )
}
