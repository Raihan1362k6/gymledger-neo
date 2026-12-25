import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Dumbbell,
  Fingerprint,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  QrCode,
  ReceiptIndianRupee,
  Settings2,
  ShieldCheck,
  Sparkles,
  User,
  UserCog,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { Field, PageHead } from '../components/ui'
import { money } from '../lib/utils'

const ROLE_VIEWS = [
  { to: '/member', title: 'Member View', sub: 'Open the member portal', icon: User },
  { to: '/trainer', title: 'Trainer View', sub: 'Open the trainer portal', icon: Dumbbell },
  { to: '/dashboard', title: 'Gym Owner View', sub: 'Open the full gym app', icon: LayoutDashboard },
]

const SECTIONS = [
  { to: '/dashboard', title: 'Dashboard', sub: 'Gym at a glance', icon: LayoutDashboard },
  { to: '/members', title: 'Members', sub: 'Directory, renewals, dues', icon: Users },
  { to: '/payments', title: 'Payments', sub: 'Receipts and collections', icon: ReceiptIndianRupee },
  { to: '/plans', title: 'Plans', sub: 'Pricing and durations', icon: Layers },
  { to: '/pt', title: 'PT & Sessions', sub: 'Packages and session log', icon: Dumbbell },
  { to: '/attendance', title: 'Check-ins', sub: 'QR and fingerprint door', icon: QrCode },
  { to: '/staff', title: 'Staff & payroll', sub: 'Team, attendance, salary', icon: UserCog },
  { to: '/enquiries', title: 'Enquiries', sub: 'Walk-ins and follow-ups', icon: UserPlus },
  { to: '/expenses', title: 'Expenses', sub: 'Profit and category spend', icon: Wallet },
  { to: '/messages', title: 'WhatsApp', sub: 'Templates, inbox, announcements', icon: MessageCircle },
  { to: '/assistant', title: 'AI Assistant', sub: 'Ask about the gym', icon: Sparkles },
  { to: '/devices', title: 'Devices', sub: 'Biometric and door access', icon: Fingerprint },
  { to: '/guides', title: 'Guides', sub: 'Step-by-step help', icon: BookOpen },
  { to: '/settings', title: 'Settings', sub: 'Profile, theme, billing, data', icon: Settings2 },
]

export default function Admin() {
  const { auth, authReady, loginAdmin, authConfigured, gym, metrics, logout } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Enter a password of at least 6 characters.')
      return
    }
    if (!authConfigured) {
      setError('Real sign-in is not active yet. The site owner must add the Supabase keys.')
      return
    }
    setBusy(true)
    const result = await loginAdmin(email.trim(), password)
    setBusy(false)
    if (!result.ok) setError(result.message || 'Could not sign in. Try again.')
  }

  if (!authReady && auth?.role !== 'admin') {
    return (
      <div className="admin-login" style={{ color: 'var(--muted)' }}>
        Loading…
      </div>
    )
  }

  if (auth?.role !== 'admin') {
    return (
      <div className="admin-login">
        <div className="auth__card">
          <div className="auth__logo">
            <span className="brand__mark" style={{ width: 34, height: 34, fontSize: 15 }}>GL</span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 650, fontSize: 15 }}>GymLedger Neo</span>
          </div>
          <h2 className="auth__title">Admin access</h2>
          <p className="auth__sub">Private sign-in for the site admin.</p>

          {!authConfigured && (
            <div className="auth__error auth__error--info" style={{ marginBottom: 14 }}>
              Real sign-in is not connected yet.
            </div>
          )}

          <form className="auth__form" onSubmit={submit}>
            <Field label="Admin email">
              <div className="input-icon">
                <Mail />
                <input
                  className="input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@gym.com"
                />
              </div>
            </Field>
            <Field label="Password">
              <div className="input-icon">
                <Lock />
                <input
                  className="input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </Field>
            {error && <div className="auth__error" role="alert">{error}</div>}
            <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
              {busy ? 'Signing in…' : 'Enter admin panel'} <ArrowRight />
            </button>
          </form>

          <div className="auth__foot">
            <a href="/app/login">← Back to sign in</a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel__wrap">
        <PageHead
          eyebrow="Admin"
          title="Admin panel"
          sub="Full access to every part of GymLedger Neo."
          actions={
            <div className="row wrap" style={{ gap: 8 }}>
              <span className="badge badge--green"><ShieldCheck size={11} /> {auth.email}</span>
              <button className="btn btn--ghost" onClick={() => navigate('/dashboard')}>
                <LayoutDashboard /> Open app
              </button>
              <button className="btn btn--ghost" onClick={logout}>
                <LogOut /> Log out
              </button>
            </div>
          }
        />

        <div className="dash-grid dash-grid--even mb-3">
          <div className="card card--pad">
            <div className="card__title">Workspace</div>
            <div className="card__sub">{gym.name}</div>
            <div className="detail-row"><span className="detail-row__label">Owner</span><span>{gym.ownerName}</span></div>
            <div className="detail-row"><span className="detail-row__label">Plan</span><span>{gym.plan}</span></div>
          </div>
          <div className="card card--pad">
            <div className="card__title">Members</div>
            <div className="card__sub">{metrics.activeCount} active members</div>
            <div className="detail-row"><span className="detail-row__label">Total members</span><span>{metrics.totalMembers ?? '—'}</span></div>
            <div className="detail-row"><span className="detail-row__label">Collected this month</span><span>{money(metrics.monthRevenue)}</span></div>
          </div>
          <div className="card card--pad">
            <div className="card__title">Admin session</div>
            <div className="card__sub">{auth.email}</div>
            <div className="detail-row"><span className="detail-row__label">Role</span><span>Admin</span></div>
            <div className="detail-row"><span className="detail-row__label">Access</span><span>All pages and tools</span></div>
          </div>
        </div>

        <div className="section-title">Role views</div>
        <div className="role-views mb-3">
          {ROLE_VIEWS.map(({ to, title, sub, icon: Icon }) => (
            <button key={to} type="button" className="role-view" onClick={() => navigate(to)}>
              <Icon />
              <span>
                <b>{title}</b>
                <small>{sub}</small>
              </span>
              <ArrowRight />
            </button>
          ))}
        </div>

        <div className="section-title">All sections</div>
        <div className="more-grid">
          {SECTIONS.map((s) => {
            const Icon = s.icon
            return (
              <button
                key={s.to}
                className="more-link"
                onClick={() => navigate(s.to)}
                style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit' }}
              >
                <span className="more-link__icon"><Icon /></span>
                <span>
                  <span className="more-link__title">{s.title}</span>
                  <span className="more-link__sub">{s.sub}</span>
                </span>
              </button>
            )
          })}
        </div>

        <div className="auth__error auth__error--info mt-3">
          Gym data is stored in each browser. Admin access opens every page and tool on this device.
        </div>
      </div>
    </div>
  )
}
