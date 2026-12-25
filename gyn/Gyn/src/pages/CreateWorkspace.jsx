import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
} from 'lucide-react'
import { useStore } from '../store'
import { Field } from '../components/ui'

export default function CreateWorkspace() {
  const { signUp, authConfigured } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [gymName, setGymName] = useState('')
  const [plan, setPlan] = useState('yearly')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Enter your name.')
      return
    }
    if (!gymName.trim()) {
      setError('Enter the gym name. A gym workspace needs a gym name.')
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
    if (!authConfigured) {
      setError('Real sign-in is not active yet. The site owner must add the Supabase keys.')
      return
    }
    setBusy(true)
    const result = await signUp(email.trim(), password, {
      name: name.trim(),
      gymName: gymName.trim(),
      role: 'owner',
      plan,
    })
    setBusy(false)
    if (result.ok && result.pending) {
      setSent(result.message)
      return
    }
    if (result.ok) {
      navigate('/dashboard')
      return
    }
    setError(result.message || 'Could not send the request. Try again.')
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
          <div className="auth__eyebrow">Gym workspace</div>
          <h1 className="auth__headline">
            Your gym.
            <br />
            Your <span>workspace.</span>
          </h1>
          <p className="auth__lede">
            Register your gym here. Your details go to the admin for approval. When the admin
            approves your login, your own empty gym workspace opens, ready for your members.
          </p>
          <div className="auth__features">
            {[
              'Send your gym name and owner details in one form',
              'The admin reviews every new gym before it opens',
              'Sign in after approval and your workspace is ready',
              'Start empty. Add your members, fees and plans.',
            ].map((f) => (
              <div className="auth__feature" key={f}>
                <CheckCircle2 /> {f}
              </div>
            ))}
          </div>
          <div className="row wrap mt-4" style={{ gap: 9 }}>
            <span className="hero-chip"><ShieldCheck /> Admin approved</span>
            <span className="hero-chip"><Sparkles /> Your own workspace</span>
            <span className="hero-chip"><Zap /> No card needed</span>
          </div>
        </div>
      </div>

      <div className="auth__panel">
        <div className="auth__card">
          <div className="auth__logo">
            <span className="brand__mark" style={{ width: 34, height: 34, fontSize: 15 }}>B</span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 650, fontSize: 15 }}>Barbellio</span>
          </div>

          {sent ? (
            <div className="auth__done">
              <div className="auth__done-icon"><CheckCircle2 /></div>
              <h2 className="auth__title">Request sent to admin</h2>
              <p className="auth__sub">{sent}</p>
              <div className="auth__done-list">
                <div><b>1.</b> The admin checks your gym details.</div>
                <div><b>2.</b> After approval, sign in with the same email.</div>
                <div><b>3.</b> Your gym workspace opens right away.</div>
              </div>
              <button className="btn btn--primary btn--lg btn--block" type="button" onClick={() => navigate('/login')}>
                Go to sign in <ArrowRight />
              </button>
            </div>
          ) : (
            <>
              <h2 className="auth__title">Create gym workspace</h2>
              <p className="auth__sub">
                Send your gym details to the admin. Your workspace opens after the admin approves
                your login.
              </p>

              {!authConfigured && (
                <div className="auth__error auth__error--info" style={{ marginBottom: 14 }}>
                  Real sign-in is not connected yet.
                </div>
              )}

              <form className="auth__form" onSubmit={submit}>
                <Field label="Your name">
                  <div className="input-icon">
                    <User />
                    <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Raihan" />
                  </div>
                </Field>
                <Field label="Gym name" hint="Required. This name shows in your workspace.">
                  <div className="input-icon">
                    <Building2 />
                    <input className="input" value={gymName} onChange={(e) => setGymName(e.target.value)} placeholder="Iron Forge Fitness" required />
                  </div>
                </Field>
                <Field label="Website plan" hint="Choose how long you want access to Barbellio. You pay the admin for this plan.">
                  <select className="input" value={plan} onChange={(e) => setPlan(e.target.value)}>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly (3 months)</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </Field>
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
                {error && <div className="auth__error" role="alert">{error}</div>}
                <div className="auth__error auth__error--info" role="note">
                  Until the admin approves, signing in with this email shows a waiting message.
                </div>
                <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
                  {busy ? 'Sending request…' : 'Create gym workspace'} <ArrowRight />
                </button>
              </form>
            </>
          )}

          <div className="auth__foot">
            {!sent && <>Already have a workspace? <Link to="/login">Sign in</Link></>}
            <div style={{ marginTop: 8 }}>
              <a href="/">← Back to the home page</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
