import { useId, useState } from 'react'
import { compactMoney, money } from '../lib/utils'

function smoothPath(points) {
  if (!points.length) return ''
  let d = `M ${points[0].x.toFixed(2)},${points[0].y.toFixed(2)}`
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]
    const cur = points[i]
    const cx = (prev.x + cur.x) / 2
    d += ` C ${cx.toFixed(2)},${prev.y.toFixed(2)} ${cx.toFixed(2)},${cur.y.toFixed(2)} ${cur.x.toFixed(2)},${cur.y.toFixed(2)}`
  }
  return d
}

export function AreaChart({ data = [], height = 230, showExpenses = true }) {
  const id = useId().replace(/:/g, '')
  const [hover, setHover] = useState(null)
  const width = 660
  const pad = { top: 16, right: 12, bottom: 26, left: 44 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const max = Math.max(...data.flatMap((d) => [Number(d.revenue) || 0, Number(d.expenses) || 0]), 1000)
  const step = Math.pow(10, Math.floor(Math.log10(max)))
  const roundedMax = Math.ceil(max / (step / 2)) * (step / 2) || 1000

  const x = (i) => pad.left + (i / Math.max(data.length - 1, 1)) * innerW
  const y = (v) => pad.top + innerH - (v / roundedMax) * innerH
  const points = data.map((d, i) => ({ x: x(i), y: y(d.revenue), ...d }))
  const expPoints = data.map((d, i) => ({ x: x(i), y: y(d.expenses), ...d }))
  const line = smoothPath(points)
  const area = `${line} L ${x(data.length - 1).toFixed(2)},${(pad.top + innerH).toFixed(2)} L ${pad.left},${(
    pad.top + innerH
  ).toFixed(2)} Z`
  const gridLines = [0, 0.25, 0.5, 0.75, 1]

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.26" />
            <stop offset="70%" stopColor="var(--accent)" stopOpacity="0.05" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`line-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--accent-2)" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
          <filter id={`glow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {gridLines.map((g) => {
          const gy = pad.top + innerH - g * innerH
          return (
            <g key={g}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={gy}
                y2={gy}
                stroke="rgba(255,255,255,0.055)"
                strokeDasharray={g === 0 ? '0' : '3 5'}
              />
              <text x={pad.left - 9} y={gy + 3} textAnchor="end" className="chart-axis">
                {compactMoney(roundedMax * g)}
              </text>
            </g>
          )
        })}
        <path d={area} fill={`url(#area-${id})`} />
        {showExpenses && (
          <path
            d={smoothPath(expPoints)}
            fill="none"
            stroke="var(--blue)"
            strokeWidth="1.3"
            strokeDasharray="4 4"
            opacity="0.65"
          />
        )}
        <path
          d={line}
          fill="none"
          stroke={`url(#line-${id})`}
          strokeWidth="2.2"
          strokeLinecap="round"
          filter={`url(#glow-${id})`}
        />
        {data.map((d, i) => (
          <g key={d.label + i}>
            <text x={x(i)} y={height - 7} textAnchor="middle" className="chart-axis">
              {d.label}
            </text>
            {hover === i && (
              <>
                <line
                  x1={x(i)}
                  x2={x(i)}
                  y1={pad.top}
                  y2={pad.top + innerH}
                  stroke="rgba(var(--accent-rgb),0.3)"
                  strokeDasharray="3 4"
                />
                <circle cx={x(i)} cy={y(d.revenue)} r="5" fill="var(--bg)" stroke="var(--accent)" strokeWidth="2" />
              </>
            )}
            <rect
              x={x(i) - innerW / Math.max(data.length - 1, 1) / 2}
              y={pad.top}
              width={innerW / Math.max(data.length - 1, 1)}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          </g>
        ))}
        <circle cx={x(data.length - 1)} cy={y(data[data.length - 1]?.revenue || 0)} r="4" fill="var(--accent)" />
      </svg>
      {hover !== null && data[hover] && (
        <div
          style={{
            position: 'absolute',
            left: `${(x(hover) / width) * 100}%`,
            top: 2,
            transform: 'translateX(-50%)',
            pointerEvents: 'none',
            background: 'rgba(8,15,18,.96)',
            border: '1px solid var(--line-strong)',
            borderRadius: 9,
            padding: '7px 10px',
            fontSize: 10,
            zIndex: 4,
            whiteSpace: 'nowrap',
            boxShadow: '0 10px 30px rgba(0,0,0,.4)',
          }}
        >
          <div style={{ color: 'var(--muted-2)', fontFamily: 'var(--font-mono)', fontSize: 8.5 }}>
            {data[hover].label}
          </div>
          <div style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
            {money(data[hover].revenue)}
          </div>
          {showExpenses && (
            <div style={{ color: 'var(--blue)', fontFamily: 'var(--font-mono)' }}>
              {money(data[hover].expenses)} out
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function Donut({ data = [], size = 140, thickness = 14, centerLabel, centerValue }) {
  const total = data.reduce((a, d) => a + Number(d.value || 0), 0) || 1
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  let acc = 0
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={thickness} />
        {data.map((d) => {
          const frac = Number(d.value || 0) / total
          const dash = `${Math.max(0, frac * c - 3)} ${c}`
          const offset = -acc * c
          acc += frac
          return (
            <circle
              key={d.label}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={d.color}
              strokeWidth={thickness}
              strokeDasharray={dash}
              strokeDashoffset={offset}
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 5px ${d.color}44)` }}
            />
          )
        })}
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 650, letterSpacing: '-0.03em' }}>
          {centerValue}
        </div>
        <div style={{ fontSize: 8.5, color: 'var(--muted-2)', textTransform: 'uppercase', letterSpacing: '.08em' }}>
          {centerLabel}
        </div>
      </div>
    </div>
  )
}

export function MiniBars({ data = [], height = 60 }) {
  const max = Math.max(...data.map((d) => Number(d.value) || 0), 1)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height }}>
      {data.map((d) => (
        <div
          key={d.label}
          title={`${d.label}: ${d.value}`}
          style={{
            flex: 1,
            height: `${Math.max(8, ((Number(d.value) || 0) / max) * 100)}%`,
            borderRadius: 3,
            background: 'linear-gradient(180deg, var(--accent), rgba(var(--accent-rgb),.12))',
            opacity: 0.8,
          }}
        />
      ))}
    </div>
  )
}
