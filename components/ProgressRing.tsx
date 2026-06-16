'use client'

interface Props {
  current: number   // e.g. 98.5
  start: number     // e.g. 105
  goal: number      // e.g. 77
  size?: number
}

export function ProgressRing({ current, start, goal, size = 260 }: Props) {
  const totalLoss = start - goal                             // 28
  const achieved  = Math.max(0, Math.min(start - current, totalLoss))
  const pct       = totalLoss > 0 ? achieved / totalLoss : 0

  const cx = size / 2
  const cy = size / 2
  const strokeW = 10
  const r = cx - strokeW - 4

  const circ       = 2 * Math.PI * r
  const dashOffset = circ * (1 - pct)

  // Tick marks at 0%, 25%, 50%, 75%
  const ticks = [0, 0.25, 0.5, 0.75].map(p => {
    const angle = (p * 360 - 90) * (Math.PI / 180)
    const inner = r - 8
    const outer = r + 4
    return {
      x1: cx + inner * Math.cos(angle),
      y1: cy + inner * Math.sin(angle),
      x2: cx + outer * Math.cos(angle),
      y2: cy + outer * Math.sin(angle),
    }
  })

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <defs>
        <linearGradient id="pg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00FFB2" />
          <stop offset="100%" stopColor="#00D1FF" />
        </linearGradient>
        {/* Glow filter */}
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Outer decorative ring */}
      <circle cx={cx} cy={cy} r={r + 18} fill="none"
        stroke="rgba(255,255,255,0.03)" strokeWidth="1" />

      {/* Track */}
      <circle cx={cx} cy={cy} r={r} fill="none"
        stroke="rgba(255,255,255,0.06)" strokeWidth={strokeW}
        strokeLinecap="round" />

      {/* Progress arc */}
      <circle cx={cx} cy={cy} r={r} fill="none"
        stroke="url(#pg)" strokeWidth={strokeW}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${cx} ${cy})`}
        filter="url(#glow)"
        style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(0.4,0,0.2,1)' }}
      />

      {/* Tick marks */}
      {ticks.map((t, i) => (
        <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
          stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" />
      ))}

      {/* Centre: current weight */}
      <text x={cx} y={cy - 18} textAnchor="middle"
        fill="rgba(255,255,255,0.4)" fontSize="11" fontFamily="Inter,system-ui">
        CURRENT
      </text>
      <text x={cx} y={cy + 22} textAnchor="middle"
        fill="white" fontSize="44" fontWeight="800" fontFamily="Inter,system-ui"
        letterSpacing="-2">
        {current.toFixed(1)}
      </text>
      <text x={cx} y={cy + 42} textAnchor="middle"
        fill="rgba(255,255,255,0.4)" fontSize="13" fontFamily="Inter,system-ui">
        kg
      </text>

      {/* Progress % bottom */}
      <text x={cx} y={cy + 80} textAnchor="middle"
        fill="#00FFB2" fontSize="12" fontWeight="700" fontFamily="Inter,system-ui">
        {(pct * 100).toFixed(1)}% to goal
      </text>
    </svg>
  )
}
