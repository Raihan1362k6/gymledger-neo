import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  Clock3,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { supabase } from '../lib/supabase'
import { gymApi } from '../lib/api'
import { Field } from '../components/ui'
import { money } from '../lib/utils'

const PLAN_META = [
  { key: 'monthly', name: 'Monthly', months: 1, tag: 'Flexible', blurb: 'Try it out or run month by month.' },
  { key: 'quarterly', name: 'Quarterly', months: 3, tag: 'Popular', blurb: 'Best for growing gyms.', popular: true },
  { key: 'yearly', name: 'Yearly', months: 12, tag: 'Best value', blurb: 'Full year of access. Save the most.' },
]

function priceFor(settings, key) {
  if (key === 'monthly') return Number(settings?.price_monthly || 0)
  if (key === 'quarterly') return Number(settings?.price_quarterly || 0)
  return Number(settings?.price_yearly || 0)
}

const STEP_LABELS = ['Choose plan', 'Account details', 'Payment']

function Steps({ step }) {
  return (
    <div className="pricing-steps">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1
        const done = step > n
        const active = step === n
        return (
          <div className={`pricing-step${active ? ' is-active' : ''}${done ? ' is-done' : ''}`} key={label}>
            <span className="pricing-step__dot">{done ? <Check /> : n}</span>
            <span>{label}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function CreateWorkspace() {
  const { signUp, authConfigured } = useStore()
  const navigate = useNavigate()
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState('plan')
  const [plan, setPlan] = useState('')
  const [name, setName] = useState('')
  const [gymName, setGymName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [txn, setTxn] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    fetch('/api/gym?action=platform')
      .then((r) => r.json())
      .then((d) => { if (alive) setSettings(d?.settings || {}) })
      .catch(() => { if (alive) setSettings({}) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const chosenPlan = PLAN_META.find((p) => p.key === plan) || null
  const chosenPrice = chosenPlan ? priceFor(settings, chosenPlan.key) : 0

  const pickPlan = (key) => {
    setPlan(key)
    setError('')
    const price = priceFor(settings, key)
    if (price) setAmount(String(price))
    setStep('details')
  }

  const submitDetails = async (e) => {
    e.preventDefault()
    setError('')
    if (!name.trim()) { setError('Enter your name.'); return }
    if (!gymName.trim()) { setError('Enter the gym name. A gym workspace needs a gym name.'); return }
    if (!email.trim() || !email.includes('@')) { setError('Enter a valid email address.'); return }
    if (password.length < 6) { setError('Enter a password of at least 6 characters.'); return }
    if (!authConfigured) { setError('Real sign-in is not active yet. The site owner must add the Supabase keys.'); return }
    setBusy(true)
    const result = await signUp(email.trim(), password, {
      name: name.trim(),
      gymName: gymName.trim(),
      role: 'owner',
      plan,
    })
    if (!result.ok) {
      setBusy(false)
      setError(result.message || 'Could not create the account. Try again.')
      return
    }
    // Sign in so the new owner can submit the payment in the next step.
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (signInError) {
      setError('Account created. Sign in on the login page to continue to payment.')
      return
    }
    setStep('payment')
  }

  const submitPayment = async (e) => {
    e.preventDefault()
    setError('')
    if (!txn.trim()) { setError('Enter the transaction ID from your payment app.'); return }
    if (!Number(amount) || Number(amount) <= 0) { setError('Enter the amount you paid.'); return }
    setBusy(true)
    try {
      await gymApi('workspace-payment', {
        method: 'POST',
        body: { txn_id: txn.trim(), amount: Number(amount), plan },
      })
      setStep('done')
    } catch (err) {
      setError(err.message || 'Could not submit the payment. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const finishAndSignIn = async () => {
    try { await supabase?.auth.signOut() } catch { /* ignore */ }
    navigate('/login')
  }

  return (
    <div className="pricing">
      <div className="pricing__glow pricing__glow--a" />
      <div className="pricing__glow pricing__glow--b" />

      <header className="pricing__top">
        <a href="/" className="brand" style={{ padding: 0 }}>
          <span className="brand__mark">B</span>
          <span className="brand__text">
            <span className="brand__name">Barbellio</span>
            <div className="brand__tag">Gym manager</div>
          </span>
        </a>
        <div className="row" style={{ gap: 10 }}>
          <Link to="/login" className="btn btn--ghost btn--sm">Sign in</Link>
        </div>
      </header>

      <main className="pricing__main">
        {step === 'plan' && (
          <div className="pricing__hero">
            <div className="pricing__eyebrow"><Sparkles /> Gym workspace plans</div>
            <h1 className="pricing__title">
              Pick your plan. <span>Run your gym.</span>
            </h1>
            <p className="pricing__lede">
              Choose a plan, create your gym account, then pay by UPI QR. The admin checks your
              payment. After that, your workspace opens for the full plan period.
            </p>

            {loading ? (
              <div className="pricing__loading">Loading plans…</div>
            ) : (
              <div className="pricing-grid">
                {PLAN_META.map((p) => {
                  const price = priceFor(settings, p.key)
                  return (
                    <div className={`price-card${p.popular ? ' price-card--popular' : ''}`} key={p.key}>
                      {p.popular && <span className="price-card__ribbon">{p.tag}</span>}
                      <div className="price-card__head">
                        <div className="price-card__name">{p.name}</div>
                        <div className="price-card__blurb">{p.blurb}</div>
                      </div>
                      <div className="price-card__price">
                        <span className="price-card__cur">₹</span>
                        <span className="price-card__num">{price ? price.toLocaleString('en-IN') : '—'}</span>
                        <span className="price-card__per">/ {p.months === 1 ? 'month' : p.months === 3 ? '3 months' : 'year'}</span>
                      </div>
                      <div className="price-card__period">
                        <Clock3 /> {p.months === 1 ? '1 month' : p.months === 3 ? '3 months' : '12 months'} of website access
                      </div>
                      <ul className="price-card__list">
                        <li><CheckCircle2 /> Full gym dashboard and member records</li>
                        <li><CheckCircle2 /> Member payments, dues and receipts</li>
                        <li><CheckCircle2 /> Member portal with your gym code</li>
                        <li><CheckCircle2 /> Staff, plans and attendance tools</li>
                      </ul>
                      <button className="btn btn--primary btn--lg btn--block" type="button" onClick={() => pickPlan(p.key)}>
                        Choose {p.name} <ArrowRight />
                      </button>
                      {!p.popular && !price && <div className="price-card__note">Price not set yet. Admin will set it.</div>}
                    </div>
                  )
                })}
              </div>
            )}

            <div className="pricing__trust">
              <span><ShieldCheck /> Admin verifies every payment</span>
              <span><Wallet /> Pay by UPI QR</span>
              <span><BadgeCheck /> No hidden charges</span>
            </div>
          </div>
        )}

        {(step === 'details' || step === 'payment') && (
          <div className="pricing__card-wrap">
            <button className="pricing__back" type="button" onClick={() => { setError(''); setStep(step === 'payment' ? 'details' : 'plan') }}>
              <ArrowLeft /> {step === 'payment' ? 'Back to details' : 'Change plan'}
            </button>
            <div className="pricing-card">
              <div className="pricing-card__brand">
                <span className="brand__mark" style={{ width: 34, height: 34, fontSize: 15 }}>B</span>
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 650, fontSize: 15 }}>Barbellio</span>
              </div>
              <Steps step={step === 'details' ? 2 : 3} />

              {step === 'details' && (
                <>
                  <h2 className="auth__title">Create your gym account</h2>
                  <p className="auth__sub">Your plan: <b>{chosenPlan?.name}</b> · {money(chosenPrice)}</p>
                  {!authConfigured && (
                    <div className="auth__error auth__error--info" style={{ marginBottom: 14 }}>
                      Real sign-in is not connected yet.
                    </div>
                  )}
                  <form className="auth__form" onSubmit={submitDetails}>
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
                    <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
                      {busy ? 'Creating account…' : 'Continue to payment'} <ArrowRight />
                    </button>
                  </form>
                </>
              )}

              {step === 'payment' && (
                <>
                  <h2 className="auth__title">Pay for your plan</h2>
                  <p className="auth__sub">Pay by UPI, then enter the transaction ID. The admin checks it and opens your workspace.</p>

                  <div className="pay-summary">
                    <div>
                      <span className="pay-summary__label">Plan</span>
                      <b>{chosenPlan?.name} · {chosenPlan?.months === 1 ? '1 month' : chosenPlan?.months === 3 ? '3 months' : '12 months'}</b>
                    </div>
                    <div className="pay-summary__amount">{money(chosenPrice)}</div>
                  </div>

                  <div className="pay-box">
                    {settings?.admin_qr ? (
                      <img className="pay-box__qr" src={settings.admin_qr} alt="Admin UPI QR" />
                    ) : (
                      <div className="pay-box__qr pay-box__qr--empty"><QrCode /></div>
                    )}
                    <div className="pay-box__info">
                      <div className="pay-box__label"><QrCode /> Scan and pay</div>
                      {settings?.admin_upi ? (
                        <div className="pay-box__upi">UPI: <b className="mono">{settings.admin_upi}</b></div>
                      ) : (
                        <div className="pay-box__upi dim">The admin has not added a UPI ID yet.</div>
                      )}
                      <div className="pay-box__hint">Pay {money(chosenPrice)} for the {chosenPlan?.name} plan. Keep the transaction ID.</div>
                    </div>
                  </div>

                  <form className="auth__form" onSubmit={submitPayment}>
                    <Field label="Transaction ID">
                      <div className="input-icon">
                        <Wallet />
                        <input className="input" value={txn} onChange={(e) => setTxn(e.target.value)} placeholder="UPI transaction ID" />
                      </div>
                    </Field>
                    <Field label="Amount paid (INR)">
                      <input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(chosenPrice || '')} />
                    </Field>
                    {error && <div className="auth__error" role="alert">{error}</div>}
                    <div className="auth__error auth__error--info" role="note">
                      After you submit, the admin verifies your payment. Then you can sign in and use your workspace for the plan period.
                    </div>
                    <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
                      {busy ? 'Submitting payment…' : 'Submit payment'} <ArrowRight />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="pricing__card-wrap">
            <div className="pricing-card pricing-card--done">
              <div className="auth__done">
                <div className="auth__done-icon"><CheckCircle2 /></div>
                <h2 className="auth__title">Payment sent for verification</h2>
                <p className="auth__sub">The admin will check your payment for the {chosenPlan?.name} plan. After approval, sign in with your email.</p>
                <div className="auth__done-list">
                  <div><b>1.</b> The admin checks your transaction ID.</div>
                  <div><b>2.</b> After approval, your {chosenPlan?.name} plan starts.</div>
                  <div><b>3.</b> Sign in and your gym workspace opens.</div>
                </div>
                <button className="btn btn--primary btn--lg btn--block" type="button" onClick={finishAndSignIn}>
                  Go to sign in <ArrowRight />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="pricing__foot">
        <span>© {new Date().getFullYear()} Barbellio</span>
        <a href="/">← Back to the home page</a>
      </footer>
    </div>
  )
}
