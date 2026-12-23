export const cx = (...parts) => parts.filter(Boolean).join(' ')

export const pad = (n, size = 2) => String(n).padStart(size, '0')

export const money = (value, opts = {}) => {
  const n = Number(value || 0)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: opts.decimals ? 2 : 0,
  }).format(n)
}

export const compactMoney = (value) => {
  const n = Number(value || 0)
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(1)}L`
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(1)}k`
  return `₹${n}`
}

export const iso = (date = new Date()) => {
  const d = new Date(date)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const addDays = (days, from = new Date()) => {
  const d = new Date(from)
  d.setDate(d.getDate() + Number(days))
  return iso(d)
}

export const addMonths = (months, from = new Date()) => {
  const d = new Date(from)
  d.setMonth(d.getMonth() + Number(months))
  return iso(d)
}

export const parseDate = (value) => {
  if (!value) return null
  if (value instanceof Date) return value
  const d = new Date(`${value}T00:00:00`)
  return Number.isNaN(d.getTime()) ? new Date(value) : d
}

export const fmtDate = (value, opts = {}) => {
  const d = parseDate(value)
  if (!d) return '—'
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: opts.year === false ? undefined : 'numeric',
  })
}

export const fmtShortDate = (value) => {
  const d = parseDate(value)
  if (!d) return '—'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export const fmtDateTime = (value) => {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export const fmtTime = (value) => {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

export const todayLabel = () =>
  new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

export const daysBetween = (a, b) => {
  const d1 = parseDate(a)
  const d2 = parseDate(b)
  if (!d1 || !d2) return 0
  return Math.round((d2.setHours(12, 0, 0, 0) - d1.setHours(12, 0, 0, 0)) / 86400000)
}

export const daysLeft = (date) => daysBetween(new Date(), date)

export const monthKey = (value = new Date()) => {
  const d = new Date(value)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export const monthLabel = (key, short = false) => {
  const [y, m] = key.split('-')
  const d = new Date(Number(y), Number(m) - 1, 1)
  return d.toLocaleDateString('en-IN', {
    month: short ? 'short' : 'long',
    year: short ? undefined : 'numeric',
  })
}

export const lastNMonths = (n = 6) => {
  const out = []
  const now = new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push({ key: monthKey(d), label: monthLabel(monthKey(d), true) })
  }
  return out
}

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

const avatarPalette = [
  ['#3dffa2', '#0e8f5b'],
  ['#4fa8ff', '#1a56b8'],
  ['#c084fc', '#7421b8'],
  ['#fbbf24', '#b45309'],
  ['#fb7185', '#9f1239'],
  ['#22d3ee', '#0e7490'],
  ['#a3e635', '#4d7c0f'],
  ['#f472b6', '#9d174d'],
]

export const avatarGradient = (name = '') => {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 997
  const [a, b] = avatarPalette[hash % avatarPalette.length]
  return `linear-gradient(135deg, ${a}, ${b})`
}

export const statusOf = (member) => {
  if (!member) return 'unknown'
  if (member.status === 'frozen') return 'frozen'
  if (member.status === 'inactive') return 'inactive'
  return daysLeft(member.expiry) < 0 ? 'expired' : 'active'
}

export const statusLabel = (status) =>
  ({
    active: 'Active',
    expiring: 'Expiring',
    expired: 'Expired',
    frozen: 'Frozen',
    inactive: 'Inactive',
    converted: 'Converted',
    new: 'New',
    contacted: 'Contacted',
    trial: 'Trial',
    lost: 'Lost',
  }[status] || status)

export const downloadFile = (filename, content, type = 'text/plain;charset=utf-8') => {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 500)
}

export const toCSV = (rows, headers) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const head = headers ? `${headers.map(esc).join(',')}\n` : ''
  return `\uFEFF${head}${rows.map((r) => r.map(esc).join(',')).join('\n')}`
}

export const parseCSV = (text) => {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell.trim())
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell.trim())
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  row.push(cell.trim())
  if (row.some((c) => c !== '')) rows.push(row)
  return rows
}

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))

export const greeting = () => {
  const h = new Date().getHours()
  if (h < 5) return 'Working late'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  if (h < 21) return 'Good evening'
  return 'Good night'
}

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

export const sum = (arr, pick = (x) => x) => arr.reduce((acc, item) => acc + Number(pick(item) || 0), 0)
