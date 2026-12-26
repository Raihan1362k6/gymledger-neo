import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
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

const SIGNUP_TYPES = [
  { key: 'owner', label: 'Gym Owner', icon: Building2 },
  { key: 'trainer', label: 'Trainer', icon: Dumbbell },
  { key: 'member', label: 'Member', icon: User },
]

const homeFor = (role) => {
  if (role === 'member') return '/member'
  if (role === 'trainer') return '/trainer'
  return '/dashboard'
}

export default function Auth() {
  const { login, signUp, resetPassword, updatePassword, recovery, authConfigured, gym, metrics, toast } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const register = location.pathname === '/register'
  const [loginType, setLoginType] = useState('owner')
  const [gyms, setGyms] = useState([])
  const [gymId, setGymId] = useState(() => {
    try { return localStorage.getItem('barbellio_selected_gym') || '' } catch { return '' }
  })
  const [signupRole, setSignupRole] = useState('owner')
  const [name, setName] = useState('')
  const [gymName, setGymName] = useState('')
  const [plan, setPlan] = useState('yearly')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let alive = true
    fetch('/api/gym?action=gyms')
      .then((r) => r.json())
      .then((d) => { if (alive) setGyms(Array.isArray(d?.gyms) ? d.gyms : []) })
      .catch(() => { if (alive) setGyms([]) })
    return () => { alive = false }
  }, [])

  const needsGym = !register && loginType !== 'owner'
  const chosenGym = gyms.find((g) => g.id === gymId) || null

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    if (needsGym && !chosenGym) {
      setError('Select your gym first.')
      return
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 6) {
      setError('Enter a password of at least 6 characters.')
      return
    }
    if (register && signupRole === 'owner' && !gymName.trim()) {
      setError('Enter the gym name. A gym workspace needs a gym name.')
      return
    }
    if (!authConfigured) {
      setError('Real sign-in is not active yet. The site owner must add the Supabase keys.')
      return
    }
    setBusy(true)
    const result = register
      ? await signUp(email.trim(), password, {
          name: name.trim(),
          gymName: gymName.trim(),
          role: signupRole,
          plan: signupRole === 'owner' ? plan : 'yearly',
        })
      : await login(email.trim(), password, loginType, needsGym ? chosenGym : null)
    setBusy(false)
    if (result.ok && !result.pending) {
      if (register) {
        toast(
          result.role === 'member'
            ? 'Member account ready — welcome to Barbellio'
            : 'Trainer account ready — welcome to Barbellio',
        )
      }
      navigate(homeFor(result.role || (register ? signupRole : loginType)))
      return
    }
    if (result.pending || result.pendingApproval || result.needsConfirm) setNotice(result.message)
    else setError(result.message || 'Something went wrong. Try again.')
  }

  const forgotPassword = async () => {
    setError('')
    setNotice('')
    if (!email.trim() || !email.includes('@')) {
      setError('Type your email first, then click Forgot password.')
      return
    }
    if (!authConfigured) {
      setError('Real sign-in is not active yet. The site owner must add the Supabase keys.')
      return
    }
    setBusy(true)
    const result = await resetPassword(email.trim())
    setBusy(false)
    if (result.ok) setNotice('Password reset link sent. Check your email.')
    else setError(result.message || 'Could not send the reset email.')
  }

  const savePassword = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    if (newPassword.length < 6) {
      setError('Enter a password of at least 6 characters.')
      return
    }
    if (!authConfigured) {
      setError('Real sign-in is not active yet. The site owner must add the Supabase keys.')
      return
    }
    setBusy(true)
    const result = await updatePassword(newPassword)
    setBusy(false)
    if (result.ok) {
      toast('Password updated. You are signed in.')
      navigate('/dashboard')
      return
    }
    setError(result.message || 'Could not update the password. Try again.')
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
          <span className="brand__mark">B</span>
          <span className="brand__text">
            <span className="brand__name">Barbellio</span>
            <div className="brand__tag">Gym manager</div>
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
            <span className="hero-chip"><ShieldCheck /> Secure login</span>
            <span className="hero-chip"><Sparkles /> Cloud sync</span>
            <span className="hero-chip"><Zap /> Fast setup</span>
          </div>
          <div className="auth__preview">
            <div className="auth__preview-row">
              <div className="auth__preview-tile">
                <span>Active members</span>
                <b>{metrics.activeCount}</b>
              </div>
              <div className="auth__preview-tile">
                <span>Collected this month</span>
                <b>{money(metrics.monthRevenue)}</b>
              </div>
              <div className="auth__preview-tile">
                <span>Dues pending</span>
                <b>{money(metrics.duesTotal)}</b>
              </div>
            </div>
          </div>
        </div>

        <div className="auth__visual-foot">
          <span className="badge badge--green">Live</span>
          {metrics.activeCount} active members · {money(metrics.monthRevenue)} collected this month
        </div>
      </div>

      <div className="auth__panel">
        <div className="auth__card">
          <div className="auth__logo">
            <span className="brand__mark" style={{ width: 34, height: 34, fontSize: 15 }}>B</span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 650, fontSize: 15 }}>Barbellio</span>
          </div>
          {recovery && (
            <>
              <h2 className="auth__title">Set a new password</h2>
              <p className="auth__sub">Type a new password for {email.trim() || 'your account'}.</p>
              <form className="auth__form" onSubmit={savePassword}>
                <Field label="New password">
                  <div className="input-icon">
                    <Lock />
                    <input
                      className="input"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                  </div>
                </Field>
                {error && <div className="auth__error" role="alert">{error}</div>}
                <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
                  {busy ? 'Saving…' : 'Save new password'} <ArrowRight />
                </button>
              </form>
            </>
          )}
          <div style={{ display: recovery ? 'none' : 'contents' }}>
          <h2 className="auth__title">
            {register
              ? signupRole === 'owner'
                ? 'Create your gym workspace'
                : signupRole === 'trainer'
                  ? 'Join as a trainer'
                  : 'Join as a member'
              : 'Welcome back'}
          </h2>
          <p className="auth__sub">
            {register
              ? signupRole === 'owner'
                ? 'Choose a plan first. Then create your account and pay. The admin verifies your payment.'
                : signupRole === 'trainer'
                  ? 'Create your trainer account and start with your clients.'
                  : 'Create your member account and join your gym.'
              : `Sign in to ${gym.name || 'Barbellio'}.`}
          </p>

          {register && (
            <div className="auth__roles" role="tablist" aria-label="Account type">
              {SIGNUP_TYPES.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={signupRole === key}
                  className={`auth__role${signupRole === key ? ' is-active' : ''}`}
                  onClick={() => setSignupRole(key)}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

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

          {!authConfigured && (
            <div className="auth__error auth__error--info" style={{ marginBottom: 14 }}>
              Real sign-in is not connected yet.
            </div>
          )}

          {register && signupRole === 'owner' && (
            <div className="auth__card" style={{ padding: 18, textAlign: 'center' }}>
              <div className="card__title">Choose a plan first</div>
              <div className="card__sub" style={{ margin: '6px 0 14px' }}>
                Pick Monthly, Quarterly or Yearly. Then create your account and pay.
              </div>
              <Link to="/create-workspace" className="btn btn--primary btn--lg btn--block">
                Open plan page <ArrowRight />
              </Link>
            </div>
          )}

          {!(register && signupRole === 'owner') && (
          <form className="auth__form" onSubmit={submit}>
            {register && (
              <>
                <Field label="Your name">
                  <div className="input-icon">
                    <User />
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Raihan" />
                  </div>
                </Field>
                {signupRole === 'owner' && (
                  <>
                    <Field label="Gym name" hint="Required. This name shows in your workspace.">
                      <div className="input-icon">
                        <Building2 />
                        <input className="input" value={gymName} onChange={(e) => setGymName(e.target.value)} placeholder="Iron Forge Fitness" required />
                      </div>
                    </Field>
                    <Field label="Website plan" hint="How long you want access to Barbellio.">
                      <select className="input" value={plan} onChange={(e) => setPlan(e.target.value)}>
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly (3 months)</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </Field>
                  </>
                )}
              </>
            )}
            {needsGym && (
              <Field label="Select your gym" hint="Choose the gym you belong to.">
                <div className="input-icon">
                  <Building2 />
                  <select
                    className="input"
                    value={gymId}
                    onChange={(e) => {
                      setGymId(e.target.value)
                      try { localStorage.setItem('barbellio_selected_gym', e.target.value) } catch { /* ignore */ }
                    }}
                  >
                    <option value="">Choose a gym…</option>
                    {gyms.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
                {gyms.length === 0 && (
                  <div className="tiny dim" style={{ marginTop: 6 }}>
                    No active gyms yet. Ask your gym owner to register the gym.
                  </div>
                )}
              </Field>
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
                <button type="button" className="dim" style={{ background: 'none', border: 0, fontSize: 10.5, color: 'var(--accent)' }} onClick={forgotPassword}>
                  Forgot password?
                </button>
              )}
            </div>
            {register && signupRole === 'owner' && (
              <div className="auth__error auth__error--info" role="note">
                Until the admin approves, signing in with this email shows a waiting message.
              </div>
            )}
            {error && <div className="auth__error" role="alert">{error}</div>}
            {notice && <div className="auth__error auth__error--info" role="status">{notice}</div>}
            <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
              {busy
                ? register
                  ? 'Creating account…'
                  : 'Signing in…'
                : register
                  ? signupRole === 'owner'
                    ? 'Create gym workspace'
                    : 'Create account'
                  : 'Sign in'} <ArrowRight />
            </button>
          </form>
          )}

          <div className="auth__foot">
            {register ? (
              <>Already have a workspace? <Link to="/login">Sign in</Link></>
            ) : (
              <>New here? <Link to="/create-workspace" className="auth__cta">Create a gym workspace</Link></>
            )}
            <div style={{ marginTop: 8 }}>
              <a href="/">← Back to the home page</a>
            </div>
            <div style={{ marginTop: 8 }}>Barbellio</div>
          </div>
          </div>
        </div>
      </div>
    </div>
  )
}
