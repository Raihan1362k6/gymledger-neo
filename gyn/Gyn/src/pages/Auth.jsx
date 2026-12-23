import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Mail,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  Building2,
  Dumbbell,
  Zap,
} from 'lucide-react'
import { useStore } from '../store'
import { Field } from '../components/ui'
import { money } from '../lib/utils'

const LOGIN_TYPES = [
  { key: 'member', label: 'Member Login', icon: User },
  { key: 'trainer', label: 'Trainer Login', icon: Dumbbell },
  { key: 'owner', label: 'Gym Owner Login', icon: Building2 },
]

export default function Auth() {
  const { login, updateGym, gym, metrics, toast } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const register = location.pathname === '/register'
  const [loginType, setLoginType] = useState('owner')
  const [name, setName] = useState('')
  const [gymName, setGymName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submit = (e) => {
    e.preventDefault()
    if (!email.trim() || password.length < 4) {
      toast('Enter an email and a password of at least 4 characters', 'error')
      return
    }
    if (register) {
      updateGym({
        name: gymName.trim() || 'My Gym',
        ownerName: name.trim() || 'Owner',
        email: email.trim(),
      })
      toast('Gym created — welcome to GymLedger Neo')
    }
    login(email.trim(), register ? 'owner' : loginType)
    navigate('/dashboard')
  }

  const demoLogin = () => {
    login('owner@ironforge.fit', 'owner')
    navigate('/dashboard')
  }

  return (
    <div className="auth">
      <div className="auth__visual">
        <div className="auth__grid-art">
          <span className="auth-orb auth-orb--1" />
          <span className="auth-orb auth-orb--2" />
          <span className="auth-orb auth-orb--3" />
        </div>
        <a href="/" className="brand" style={{ padding: 0 }}>
          <span className="brand__mark">GL</span>
          <span className="brand__text">
            <span className="brand__name">GymLedger</span>
            <div className="brand__tag">Neo edition</div>
          </span>
        </a>

        <div className="auth__visual-inner">
          <div className="auth__eyebrow">Gym management · rebuilt</div>
          <h1 className="auth__headline">
            Run the gym.
            <br />
            Not the <span>spreadsheet.</span>
          </h1>
          <p className="auth__lede">
            Members, fees, dues, receipts, PT, staff salary and attendance in one dark, fast app.
            WhatsApp reminders send themselves. The AI assistant answers from your own numbers.
          </p>
          <div className="auth__features">
            {[
              'Renewals, dues and part payments with numbered receipts',
              'QR and fingerprint check-ins that block expired members',
              'Staff payroll with PT commission, worked out monthly',
              'A 3D cursor, because spreadsheets should not be boring',
            ].map((f) => (
              <div className="auth__feature" key={f}>
                <CheckCircle2 /> {f}
              </div>
            ))}
          </div>
          <div className="row wrap mt-4" style={{ gap: 9 }}>
            <span className="hero-chip"><ShieldCheck /> Data in browser</span>
            <span className="hero-chip"><Sparkles /> AI included</span>
            <span className="hero-chip"><Zap /> No card needed</span>
          </div>
        </div>

        <div className="auth__visual-foot">
          <span className="badge badge--green">Live demo</span>
          {metrics.activeCount} active members · {money(metrics.monthRevenue)} collected this month
        </div>
      </div>

      <div className="auth__panel">
        <div className="auth__card">
          <div className="auth__logo">
            <span className="brand__mark" style={{ width: 34, height: 34, fontSize: 15 }}>GL</span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 650, fontSize: 15 }}>GymLedger Neo</span>
          </div>
          <h2 className="auth__title">{register ? 'Start your gym' : 'Welcome back'}</h2>
          <p className="auth__sub">
            {register
              ? 'Create a workspace in seconds. The demo data is already inside.'
              : `Sign in to ${gym.name}.`}
          </p>

          {!register && (
            <div className="auth__roles" role="tablist" aria-label="Login type">
              {LOGIN_TYPES.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={loginType === key}
                  className={`auth__role${loginType === key ? ' is-active' : ''}`}
                  onClick={() => setLoginType(key)}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          <form className="auth__form" onSubmit={submit}>
            {register && (
              <>
                <Field label="Your name">
                  <div className="input-icon">
                    <User />
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Raihan" />
                  </div>
                </Field>
                <Field label="Gym name">
                  <div className="input-icon">
                    <Building2 />
                    <input className="input" value={gymName} onChange={(e) => setGymName(e.target.value)} placeholder="Iron Forge Fitness" />
                  </div>
                </Field>
              </>
            )}
            <Field label="Email">
              <div className="input-icon">
                <Mail />
                <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@gym.com" />
              </div>
            </Field>
            <Field label="Password">
              <div className="input-icon">
                <Lock />
                <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
            </Field>
            <div className="row-between" style={{ fontSize: 10.5 }}>
              <span className="row" style={{ gap: 5, color: 'var(--muted-2)' }}>
                <input type="checkbox" defaultChecked style={{ accentColor: 'var(--accent)' }} /> Keep me signed in
              </span>
              {!register && (
                <button type="button" className="dim" style={{ background: 'none', border: 0, fontSize: 10.5, color: 'var(--accent)' }} onClick={() => toast('Password reset is demo-only — just sign in', 'info')}>
                  Forgot password?
                </button>
              )}
            </div>
            <button className="btn btn--primary btn--lg btn--block" type="submit">
              {register ? 'Create workspace' : 'Sign in'} <ArrowRight />
            </button>
          </form>

          <div className="auth__divider">or</div>
          <button className="btn btn--outline btn--block" onClick={demoLogin}>
            <BadgeCheck /> Enter the demo gym
          </button>

          <div className="auth__demo">
            <b>Demo mode.</b> Owner: <span className="mono">owner@ironforge.fit</span> · Password: <span className="mono">demo1234</span>.
            Everything is editable and saved in your browser. Use Settings → Reset to restore.
          </div>

          <div className="auth__foot">
            {register ? (
              <>Already have a workspace? <Link to="/login">Sign in</Link></>
            ) : (
              <>New here? <Link to="/register">Create a gym workspace</Link></>
            )}
            <div style={{ marginTop: 8 }}>
              <a href="/">← Back to the home page</a>
            </div>
            <div style={{ marginTop: 8 }}>GymLedger Neo · inspired by app.gymledger.in</div>
          </div>
        </div>
      </div>
    </div>
  )
}
