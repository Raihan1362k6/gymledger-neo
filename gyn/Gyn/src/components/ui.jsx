import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, CheckCircle2, ChevronDown, Info, Inbox, X } from 'lucide-react'
import { cx, avatarGradient, initials, daysLeft, statusOf, statusLabel } from '../lib/utils'
import { useStore } from '../store'

export function Tilt({ children, className, style, ...rest }) {
  const ref = useRef(null)
  const onMove = (e) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    el.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 5}deg) rotateY(${(px - 0.5) * 5}deg) translateY(-3px)`
    el.style.setProperty('--mx', `${px * 100}%`)
    el.style.setProperty('--my', `${py * 100}%`)
  }
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = ''
  }
  return (
    <div
      ref={ref}
      className={cx('tilt', className)}
      style={style}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      {...rest}
    >
      {children}
      <span className="tilt-glare" />
    </div>
  )
}

export function Badge({ tone = 'green', children, dot = true, className }) {
  return (
    <span className={cx('badge', `badge--${tone}`, !dot && 'badge--nodot', className)}>{children}</span>
  )
}

export function MemberStatus({ member }) {
  const status = statusOf(member)
  if (status === 'frozen') return <Badge tone="blue">Frozen</Badge>
  if (status === 'expired') return <Badge tone="red">Expired</Badge>
  if (status === 'inactive') return <Badge tone="gray">Inactive</Badge>
  const left = daysLeft(member.expiry)
  if (left <= 7) return <Badge tone="amber">Expiring · {left}d</Badge>
  return <Badge tone="green">Active</Badge>
}

export function Avatar({ name, size = '', className }) {
  return (
    <span
      className={cx('avatar', size && `avatar--${size}`, className)}
      style={{ background: avatarGradient(name || 'Member') }}
    >
      {initials(name || 'M')}
    </span>
  )
}

export function Progress({ value = 0, max = 100, className }) {
  const pct = max ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div className={cx('progress', className)}>
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Field({ label, hint, children, className }) {
  return (
    <label className={cx('field', className)}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

export function PageHead({ eyebrow, title, sub, actions, children }) {
  return (
    <div className="page-head">
      <div>
        {eyebrow && <div className="page-head__eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {sub && <div className="page-sub">{sub}</div>}
        {children}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cx('tabs', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className={cx('tab', value === t.id && 'active')}
          onClick={() => onChange(t.id)}
          data-cursor-label={t.label}
        >
          {t.icon}
          {t.label}
          {t.count !== undefined && <span className="count">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Empty({ icon: Icon = Inbox, title = 'Nothing here yet', text, action }) {
  return (
    <div className="empty">
      <Icon />
      <div className="empty__title">{title}</div>
      {text && <div className="small">{text}</div>}
      {action}
    </div>
  )
}

export function Modal({ open, onClose, title, sub, children, footer, size = '', className }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div
        className={cx('modal', size && `modal--${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal__head">
          <div>
            <div className="modal__title">{title}</div>
            {sub && <div className="modal__sub">{sub}</div>}
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export function Drawer({ open, onClose, title, sub, children, footer }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <>
      <div className="drawer-backdrop" onMouseDown={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer__head">
          <div>
            <div className="modal__title">{title}</div>
            {sub && <div className="modal__sub">{sub}</div>}
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="drawer__body">{children}</div>
        {footer && <div className="drawer__foot">{footer}</div>}
      </aside>
    </>,
    document.body,
  )
}

export function Toasts() {
  const { toasts, dismissToast } = useStore()
  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <div key={t.id} className={cx('toast', t.type !== 'success' && `toast--${t.type}`)}>
          {t.type === 'error' ? <AlertTriangle /> : t.type === 'info' ? <Info /> : <CheckCircle2 />}
          <span>{t.message}</span>
          <button type="button" className="toast__close" onClick={() => dismissToast(t.id)} aria-label="Dismiss">
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  )
}

export function Sparkline({ values = [], color = 'var(--accent)', className }) {
  const id = useId().replace(/:/g, '')
  const width = 100
  const height = 30
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const span = max - min || 1
  const points = values.map((v, i) => {
    const x = (i / Math.max(values.length - 1, 1)) * width
    const y = height - 3 - ((v - min) / span) * (height - 8)
    return [x, y]
  })
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  return (
    <svg className={cx('spark', className)} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Dropdown({ label, value, onChange, options, className }) {
  return (
    <div className={cx('select-wrap', className)} style={{ position: 'relative' }}>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

export { ChevronDown }
