import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  Dumbbell,
  ExternalLink,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
import { useStore } from '../store'
import { getToken, gymApi } from '../lib/api'
import { Badge, Field, Modal } from '../components/ui'
import { fmtDate, money } from '../lib/utils'

const ROLE_VIEWS = [
  { to: '/member', title: 'Member View', sub: 'View members of every gym', icon: User },
  { to: '/trainer', title: 'Trainer View', sub: 'Open the trainer portal', icon: Dumbbell },
  { to: '/dashboard', title: 'Gym Owner View', sub: 'Open the full gym app', icon: LayoutDashboard },
]

const todayIso = () => new Date().toISOString().slice(0, 10)

function ownerStatus(o) {
  const today = todayIso()
  if (o.banned) return { key: 'banned', label: 'Banned', tone: 'red' }
  if (o.paidUntil && o.paidUntil >= today) return { key: 'active', label: 'Active', tone: 'green' }
  if (o.paidUntil) return { key: 'expired', label: 'Expired', tone: 'red' }
  if (o.approved) return { key: 'unpaid', label: 'Not paid', tone: 'amber' }
  return { key: 'new', label: 'Registration', tone: 'gray' }
}

export default function Admin() {
  const {
    auth,
    authReady,
    loginAdmin,
    authConfigured,
    logout,
    toast,
  } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [platform, setPlatform] = useState(null)
  const [ownerPayments, setOwnerPayments] = useState([])
  const [owners, setOwners] = useState([])
  const [ownersLoading, setOwnersLoading] = useState(false)
  const [grantPlan, setGrantPlan] = useState({})
  const [savingPlatform, setSavingPlatform] = useState(false)
  const [qrUploading, setQrUploading] = useState(false)
  const [ownerQuery, setOwnerQuery] = useState('')
  const [ownerFilter, setOwnerFilter] = useState('all')
  const [paymentFilter, setPaymentFilter] = useState('all')
  const [working, setWorking] = useState('')
  const [detailFor, setDetailFor] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const isAdmin = auth?.role === 'admin'

  const loadBilling = useCallback(async () => {
    try {
      const [p, wp] = await Promise.all([gymApi('platform'), gymApi('workspace-payments')])
      setPlatform(p.settings)
      setOwnerPayments(wp.payments || [])
    } catch { /* keep current data */ }
  }, [])

  const loadOwners = useCallback(async () => {
    setOwnersLoading(true)
    try {
      const r = await gymApi('owners')
      setOwners(r.owners || [])
    } catch { /* keep current data */ }
    finally { setOwnersLoading(false) }
  }, [])

  const refreshAll = useCallback(async () => {
    await Promise.all([loadBilling(), loadOwners()])
  }, [loadBilling, loadOwners])

  useEffect(() => {
    if (isAdmin) refreshAll()
  }, [isAdmin, refreshAll])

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

  const ownerById = useMemo(() => {
    const map = {}
    owners.forEach((o) => { map[o.id] = o })
    return map
  }, [owners])

  const stats = useMemo(() => {
    const today = todayIso()
    const activeGyms = owners.filter((o) => !o.banned && o.paidUntil && o.paidUntil >= today).length
    const pendingCount = ownerPayments.filter((p) => p.status === 'pending').length
    const revenue = ownerPayments
      .filter((p) => p.status === 'approved')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0)
    return { activeGyms, totalOwners: owners.length, pendingCount, revenue }
  }, [owners, ownerPayments])

  const filteredOwners = useMemo(() => {
    const q = ownerQuery.trim().toLowerCase()
    return owners.filter((o) => {
      const status = ownerStatus(o).key
      if (ownerFilter !== 'all') {
        if (ownerFilter === 'active' && status !== 'active') return false
        if (ownerFilter === 'unpaid' && !(status === 'unpaid' || status === 'new' || status === 'expired')) return false
        if (ownerFilter === 'new' && status !== 'new') return false
        if (ownerFilter === 'banned' && status !== 'banned') return false
      }
      if (!q) return true
      return [o.gymName, o.name, o.email].some((v) => String(v || '').toLowerCase().includes(q))
    })
  }, [owners, ownerQuery, ownerFilter])

  const filteredPayments = useMemo(() => {
    if (paymentFilter === 'all') return ownerPayments
    return ownerPayments.filter((p) => p.status === paymentFilter)
  }, [ownerPayments, paymentFilter])

  const pendingPayments = ownerPayments.filter((p) => p.status === 'pending')

  const openGymDetail = async (o) => {
    setDetailFor(o)
    setDetail(null)
    setDetailError('')
    setDetailLoading(true)
    try {
      const r = await gymApi('gym-detail', { method: 'POST', body: { owner_id: o.id } })
      setDetail(r)
    } catch (e) {
      setDetailError(e.message || 'Could not load gym details.')
    } finally {
      setDetailLoading(false)
    }
  }

  const closeGymDetail = () => {
    setDetailFor(null)
    setDetail(null)
    setDetailError('')
  }

  const onQrFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast('Choose an image file.', 'error')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      toast('Image is too big. Use an image under 2 MB.', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = async () => {
      setQrUploading(true)
      try {
        const token = await getToken()
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ image: String(reader.result || '') }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'Could not upload the QR image.')
        setPlatform((p) => ({ ...(p || {}), admin_qr: data.url }))
        toast('QR image uploaded')
      } catch (err) {
        toast(err.message || 'Upload failed. Try again.', 'error')
      } finally {
        setQrUploading(false)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const detailPlanName = (id) => (detail?.plans || []).find((p) => p.id === id)?.name || '—'
  const detailMemberName = (id) => (detail?.members || []).find((m) => m.id === id)?.name || '—'

  const runOwnerAction = async (key, fn) => {
    setWorking(key)
    try {
      await fn()
    } catch (err) {
      toast(err.message || 'Action failed.', 'error')
    } finally {
      setWorking('')
    }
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
            <span className="brand__mark" style={{ width: 34, height: 34, fontSize: 15 }}>B</span>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 650, fontSize: 15 }}>Barbellio</span>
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
            <Link to="/login">← Back to sign in</Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel__wrap">
        <div className="admin-hero">
          <div className="admin-hero__glow" />
          <div className="admin-hero__main">
            <div className="admin-hero__eyebrow"><ShieldCheck /> Admin control center</div>
            <h1 className="admin-hero__title">Manage the whole website</h1>
            <p className="admin-hero__sub">
              Owners, membership prices, payments and access. Everything in one place.
            </p>
            <div className="admin-hero__actions">
              <a className="btn btn--primary btn--sm" href="/" target="_blank" rel="noreferrer">
                <ExternalLink /> Open website
              </a>
              <a className="btn btn--ghost btn--sm" href="/app/create-workspace" target="_blank" rel="noreferrer">
                <ExternalLink /> Plan page
              </a>
              <button className="btn btn--ghost btn--sm" type="button" onClick={refreshAll}>
                <RefreshCw /> Refresh data
              </button>
            </div>
          </div>
          <div className="admin-hero__account">
            <span className="admin-hero__avatar">A</span>
            <div>
              <b>Admin</b>
              <span>{auth.email}</span>
            </div>
            <button className="icon-btn" type="button" onClick={logout} title="Log out" aria-label="Log out">
              <LogOut />
            </button>
          </div>
        </div>

        <div className="admin-stats">
          <div className="admin-stat">
            <span className="admin-stat__icon"><Building2 /></span>
            <div>
              <div className="admin-stat__label">Active gyms</div>
              <div className="admin-stat__value">{stats.activeGyms}</div>
              <div className="admin-stat__sub">of {stats.totalOwners} owners</div>
            </div>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__icon admin-stat__icon--blue"><Users /></span>
            <div>
              <div className="admin-stat__label">Gym owners</div>
              <div className="admin-stat__value">{stats.totalOwners}</div>
              <div className="admin-stat__sub">registered profiles</div>
            </div>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__icon admin-stat__icon--amber"><Clock3 /></span>
            <div>
              <div className="admin-stat__label">Pending payments</div>
              <div className="admin-stat__value">{stats.pendingCount}</div>
              <div className="admin-stat__sub">waiting to verify</div>
            </div>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__icon admin-stat__icon--green"><Wallet /></span>
            <div>
              <div className="admin-stat__label">Revenue collected</div>
              <div className="admin-stat__value">{money(stats.revenue)}</div>
              <div className="admin-stat__sub">approved payments</div>
            </div>
          </div>
        </div>

        <div className="admin-section-head">
          <div>
            <div className="admin-section-head__title"><Users /> Gym owners</div>
            <div className="admin-section-head__sub">Search owners and manage their website access.</div>
          </div>
          <button className="btn btn--ghost btn--sm" type="button" onClick={loadOwners} disabled={ownersLoading}>
            <RefreshCw /> Refresh
          </button>
        </div>

        <div className="card card--pad mb-3">
          <div className="admin-toolbar">
            <div className="input-icon" style={{ flex: 1, minWidth: 190 }}>
              <Search />
              <input
                className="input"
                value={ownerQuery}
                onChange={(e) => setOwnerQuery(e.target.value)}
                placeholder="Search by gym, owner or email…"
              />
            </div>
            <div className="admin-chips">
              {[
                ['all', 'All'],
                ['active', 'Active'],
                ['unpaid', 'Needs payment'],
                ['new', 'Registrations'],
                ['banned', 'Banned'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`admin-chip${ownerFilter === key ? ' is-active' : ''}`}
                  onClick={() => setOwnerFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {ownersLoading && <div className="tiny dim" style={{ marginTop: 12 }}>Loading owners…</div>}
          {!ownersLoading && filteredOwners.length === 0 && (
            <div className="admin-empty">
              <Users />
              <span>{owners.length === 0 ? 'No gym owners yet.' : 'No owner matches this search.'}</span>
            </div>
          )}

          <div className="admin-owner-list">
            {filteredOwners.map((o) => {
              const st = ownerStatus(o)
              const plan = o.plan || 'yearly'
              return (
                <div className="admin-owner" key={o.id}>
                  <div className="admin-owner__main">
                    <div className="admin-owner__gym">
                      <span className="admin-owner__mark">{(o.gymName || 'G').slice(0, 1).toUpperCase()}</span>
                      <div style={{ minWidth: 0 }}>
                        <div className="admin-owner__name">{o.gymName || 'Gym workspace'}</div>
                        <div className="admin-owner__meta">{o.name || 'Gym owner'} · {o.email}</div>
                      </div>
                    </div>
                    <div className="admin-owner__tags">
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <span className="admin-tag">{plan}</span>
                      {o.paidUntil && <span className="admin-tag">Paid until {fmtDate(o.paidUntil)}</span>}
                      {o.joinCode && <span className="admin-tag mono">Code {o.joinCode}</span>}
                    </div>
                  </div>
                  <div className="admin-owner__actions">
                    <button
                      className="btn btn--ghost btn--sm"
                      type="button"
                      onClick={() => openGymDetail(o)}
                    >
                      View details
                    </button>
                    <select
                      className="input"
                      value={grantPlan[o.id] || plan}
                      disabled={o.banned}
                      onChange={(e) => setGrantPlan({ ...grantPlan, [o.id]: e.target.value })}
                      aria-label={`Plan for ${o.gymName || o.email}`}
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                    <button
                      className="btn btn--primary btn--sm"
                      disabled={o.banned || working === `grant-${o.id}`}
                      onClick={() => runOwnerAction(`grant-${o.id}`, async () => {
                        await gymApi('owner-grant', { method: 'POST', body: { owner_id: o.id, plan: grantPlan[o.id] || plan } })
                        toast('Membership granted')
                        await loadOwners()
                      })}
                    >
                      {working === `grant-${o.id}` ? 'Saving…' : 'Grant'}
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      disabled={o.banned || working === `cancel-${o.id}`}
                      onClick={() => runOwnerAction(`cancel-${o.id}`, async () => {
                        await gymApi('owner-cancel', { method: 'POST', body: { owner_id: o.id } })
                        toast('Membership cancelled', 'info')
                        await loadOwners()
                      })}
                    >
                      Cancel
                    </button>
                    {o.banned ? (
                      <button
                        className="btn btn--primary btn--sm"
                        disabled={working === `unban-${o.id}`}
                        onClick={() => runOwnerAction(`unban-${o.id}`, async () => {
                          await gymApi('owner-unban', { method: 'POST', body: { owner_id: o.id } })
                          toast('Gym unbanned')
                          await refreshAll()
                        })}
                      >
                        <CheckCircle2 /> {working === `unban-${o.id}` ? 'Saving…' : 'Unban'}
                      </button>
                    ) : (
                      <button
                        className="btn btn--ghost btn--sm"
                        disabled={working === `ban-${o.id}`}
                        onClick={() => {
                          if (!window.confirm('Ban this gym? The owner, members and trainers will lose access.')) return
                          runOwnerAction(`ban-${o.id}`, async () => {
                            await gymApi('owner-ban', { method: 'POST', body: { owner_id: o.id } })
                            toast('Gym banned', 'info')
                            await refreshAll()
                          })
                        }}
                      >
                        <XCircle /> {working === `ban-${o.id}` ? 'Saving…' : 'Ban'}
                      </button>
                    )}
                    <button
                      className="btn btn--danger btn--sm"
                      disabled={working === `delete-${o.id}`}
                      onClick={() => {
                        if (!window.confirm('Delete this gym profile? This cannot be undone.')) return
                        runOwnerAction(`delete-${o.id}`, async () => {
                          await gymApi('owner-delete', { method: 'POST', body: { owner_id: o.id } })
                          toast('Gym profile deleted', 'info')
                          await refreshAll()
                        })
                      }}
                    >
                      <Trash2 /> Delete
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="admin-section-head">
          <div>
            <div className="admin-section-head__title"><Wallet /> Payments & revenue</div>
            <div className="admin-section-head__sub">Verify owner payments and check all past payments.</div>
          </div>
          <button className="btn btn--ghost btn--sm" type="button" onClick={loadBilling}>
            <RefreshCw /> Refresh
          </button>
        </div>

        <div className="card card--pad mb-3">
          <div className="card__title">Payments to verify</div>
          <div className="card__sub">Check the transaction ID, then approve to open the owner's workspace.</div>
          {pendingPayments.length === 0 && (
            <div className="admin-empty admin-empty--sm">
              <CheckCircle2 />
              <span>No pending payments. All caught up.</span>
            </div>
          )}
          {pendingPayments.map((p) => {
            const o = ownerById[p.owner_id] || ownerById[p.workspace_id]
            return (
              <div className="admin-pay" key={p.id}>
                <div className="admin-pay__main">
                  <b>{money(p.amount)}</b>
                  <span>{o?.gymName || 'Gym workspace'}{o?.email ? ` · ${o.email}` : ''}</span>
                  <small>
                    Plan: {p.plan || 'yearly'} · Txn: {p.txn_id} · {p.created_at ? fmtDate(String(p.created_at).slice(0, 10)) : ''}
                  </small>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <button
                    className="btn btn--primary btn--sm"
                    disabled={working === `approve-${p.id}`}
                    onClick={() => runOwnerAction(`approve-${p.id}`, async () => {
                      await gymApi('workspace-payment-approve', { method: 'POST', body: { id: p.id } })
                      toast('Payment approved')
                      await refreshAll()
                    })}
                  >
                    <CheckCircle2 /> Approve
                  </button>
                  <button
                    className="btn btn--ghost btn--sm"
                    disabled={working === `reject-${p.id}`}
                    onClick={() => runOwnerAction(`reject-${p.id}`, async () => {
                      await gymApi('workspace-payment-reject', { method: 'POST', body: { id: p.id } })
                      toast('Payment rejected', 'info')
                      await refreshAll()
                    })}
                  >
                    <XCircle /> Reject
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        <div className="card card--pad mb-3">
          <div className="admin-toolbar" style={{ marginBottom: 6 }}>
            <div>
              <div className="card__title">Payment history</div>
              <div className="card__sub">Every payment owners sent to the website.</div>
            </div>
            <div className="admin-chips">
              {[
                ['all', 'All'],
                ['pending', 'Pending'],
                ['approved', 'Approved'],
                ['rejected', 'Rejected'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`admin-chip${paymentFilter === key ? ' is-active' : ''}`}
                  onClick={() => setPaymentFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {filteredPayments.length === 0 && (
            <div className="admin-empty admin-empty--sm">
              <Wallet />
              <span>No payments in this list yet.</span>
            </div>
          )}
          <div className="admin-pay-list">
            {filteredPayments.map((p) => {
              const o = ownerById[p.owner_id] || ownerById[p.workspace_id]
              return (
                <div className="admin-pay admin-pay--row" key={p.id}>
                  <div className="admin-pay__main">
                    <b>{money(p.amount)}</b>
                    <span>{o?.gymName || 'Gym workspace'}{o?.email ? ` · ${o.email}` : ''}</span>
                    <small>
                      {p.plan || 'yearly'} plan · Txn: {p.txn_id} · {p.created_at ? fmtDate(String(p.created_at).slice(0, 10)) : ''}
                      {p.period_end ? ` · valid to ${fmtDate(p.period_end)}` : ''}
                    </small>
                  </div>
                  <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>
                    {p.status}
                  </Badge>
                </div>
              )
            })}
          </div>
        </div>

        <div className="admin-section-head">
          <div>
            <div className="admin-section-head__title"><Wallet /> Create gym workspace plans</div>
            <div className="admin-section-head__sub">Set the prices owners pay on the Create gym workspace page.</div>
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            <a className="btn btn--ghost btn--sm" href="/app/create-workspace" target="_blank" rel="noreferrer">
              <ExternalLink /> Open plan page
            </a>
            <button className="btn btn--ghost btn--sm" type="button" onClick={loadBilling} disabled={savingPlatform}>
              <RefreshCw /> Refresh
            </button>
          </div>
        </div>

        <div className="card card--pad mb-3">
          <div className="card__title">Website membership prices</div>
          <div className="card__sub">These prices and the UPI QR show on the Create gym workspace page. Owners pick one plan, pay you by UPI QR, then you verify it.</div>
          {!platform ? (
            <div className="tiny dim" style={{ marginTop: 12 }}>Loading prices…</div>
          ) : (
            <>
              <div className="admin-prices">
                {[
                  { key: 'price_monthly', label: 'Monthly', period: '1 month access' },
                  { key: 'price_quarterly', label: 'Quarterly', period: '3 months access' },
                  { key: 'price_yearly', label: 'Yearly', period: '12 months access' },
                ].map((p) => (
                  <div className="admin-price" key={p.key}>
                    <div className="admin-price__label">{p.label}</div>
                    <div className="admin-price__sub">{p.period}</div>
                    <div className="admin-price__input">
                      <span>₹</span>
                      <input
                        className="input"
                        type="number"
                        min="0"
                        value={platform?.[p.key] ?? ''}
                        onChange={(e) => setPlatform({ ...platform, [p.key]: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="form-grid" style={{ marginTop: 16 }}>
                <Field label="Admin UPI ID"><input className="input" value={platform.admin_upi || ''} onChange={(e) => setPlatform({ ...platform, admin_upi: e.target.value })} placeholder="name@bank" /></Field>
              </div>
              <div className="admin-qr">
                <div className="admin-qr__info">
                  <div className="card__title" style={{ fontSize: 12 }}>Manual payment QR</div>
                  <div className="card__sub">Owners scan this QR to pay you. Upload a QR image (stored on Cloudinary) or paste an image link. Then save.</div>
                  <label className={`btn btn--ghost btn--sm${qrUploading ? ' is-busy' : ''}`} style={{ marginTop: 10, cursor: 'pointer', opacity: qrUploading ? 0.6 : 1 }}>
                    {qrUploading ? 'Uploading…' : 'Upload QR image'}
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={onQrFile} disabled={qrUploading} />
                  </label>
                  <Field label="Or QR image URL">
                    <input
                      className="input"
                      value={String(platform.admin_qr || '').startsWith('data:') ? '' : (platform.admin_qr || '')}
                      onChange={(e) => setPlatform({ ...platform, admin_qr: e.target.value })}
                      placeholder={String(platform.admin_qr || '').startsWith('data:') ? 'Uploaded image is set' : 'https://...'}
                    />
                  </Field>
                </div>
                <div className="admin-qr__preview">
                  {platform.admin_qr ? (
                    <>
                      <img src={platform.admin_qr} alt="Manual payment QR" />
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => setPlatform({ ...platform, admin_qr: '' })}
                      >
                        Remove QR
                      </button>
                    </>
                  ) : (
                    <div className="admin-qr__empty">
                      <QrCode />
                      <span>No QR image</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="row mt-3">
                <button className="btn btn--primary" disabled={savingPlatform} onClick={async () => {
                  const prices = [platform.price_monthly, platform.price_quarterly, platform.price_yearly].map(Number)
                  if (prices.some((p) => !Number.isFinite(p) || p <= 0)) {
                    toast('Enter a price above 0 for all three plans.', 'error')
                    return
                  }
                  setSavingPlatform(true)
                  try {
                    const r = await gymApi('platform', { method: 'POST', body: { price_monthly: platform.price_monthly, price_quarterly: platform.price_quarterly, price_yearly: platform.price_yearly, admin_upi: platform.admin_upi, admin_qr: platform.admin_qr } })
                    setPlatform(r.settings)
                    toast('Membership prices saved')
                  } catch (e) { toast(e.message, 'error') }
                  finally { setSavingPlatform(false) }
                }}>{savingPlatform ? 'Saving…' : 'Save prices'}</button>
              </div>
            </>
          )}
        </div>

        <div className="admin-section-head">
          <div>
            <div className="admin-section-head__title"><LayoutDashboard /> Open a role view</div>
            <div className="admin-section-head__sub">See the website as each role sees it.</div>
          </div>
        </div>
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
      </div>

      <Modal
        open={Boolean(detailFor)}
        onClose={closeGymDetail}
        size="wide"
        title={detailFor?.gymName || 'Gym details'}
        sub={detailFor?.email || ''}
      >
        {detailLoading && <div className="tiny dim">Loading gym details…</div>}
        {detailError && <div className="auth__error" role="alert">{detailError}</div>}
        {detail && (
          <div className="admin-detail">
            <section className="admin-detail__section">
              <div className="admin-detail__title"><ShieldCheck /> Owner details</div>
              <div className="admin-detail__grid">
                <div><span>Owner name</span><b>{detail.owner?.name || detailFor?.name || '—'}</b></div>
                <div><span>Email</span><b>{detail.owner?.email || detailFor?.email || '—'}</b></div>
                <div><span>Gym name</span><b>{detail.owner?.gymName || detail.gym?.gym_name || detailFor?.gymName || '—'}</b></div>
                <div><span>Plan</span><b>{detail.owner?.plan || detailFor?.plan || '—'}</b></div>
                <div><span>Paid until</span><b>{detail.owner?.paidUntil || detail.gym?.paid_until || 'Not paid'}</b></div>
                <div><span>Gym code</span><b className="mono">{detail.gym?.join_code || detailFor?.joinCode || '—'}</b></div>
                <div><span>Status</span><b>{detail.owner?.banned ? 'Banned' : (detail.owner?.approved ? 'Approved' : 'Pending')}</b></div>
                <div><span>Joined</span><b>{detail.owner?.createdAt ? String(detail.owner.createdAt).slice(0, 10) : '—'}</b></div>
              </div>
            </section>

            <section className="admin-detail__section">
              <div className="admin-detail__title"><Dumbbell /> Trainers ({detail.trainers?.length || 0})</div>
              {(detail.trainers || []).length === 0 && <div className="tiny dim">No trainers linked to this gym yet.</div>}
              {(detail.trainers || []).map((t) => (
                <div className="admin-detail__row" key={t.id}>
                  <div>
                    <b>{t.name || 'Trainer'}</b>
                    <span>{t.email || '—'}</span>
                  </div>
                  <div className="admin-detail__row-meta">
                    <span>Joined {t.createdAt ? String(t.createdAt).slice(0, 10) : '—'}</span>
                    {t.lastSignIn && <span>Last login {String(t.lastSignIn).slice(0, 10)}</span>}
                  </div>
                </div>
              ))}
            </section>

            <section className="admin-detail__section">
              <div className="admin-detail__title"><Users /> Members ({detail.members?.length || 0})</div>
              {(detail.members || []).length === 0 && <div className="tiny dim">No members in this gym yet.</div>}
              {(detail.members || []).map((m) => (
                <div className="admin-detail__row" key={m.id}>
                  <div>
                    <b>{m.name || 'Member'}</b>
                    <span>{m.email || '—'}{m.phone ? ` · ${m.phone}` : ''}</span>
                  </div>
                  <div className="admin-detail__row-meta">
                    <span>Plan: {detailPlanName(m.plan_id)}</span>
                    <span>Status: {m.status || 'active'}</span>
                    <span>Expiry: {m.expiry ? String(m.expiry).slice(0, 10) : '—'}</span>
                    <span>Dues: {money(m.dues || 0)}</span>
                  </div>
                </div>
              ))}
            </section>

            <section className="admin-detail__section">
              <div className="admin-detail__title"><Wallet /> Membership plans ({detail.plans?.length || 0})</div>
              {(detail.plans || []).length === 0 && <div className="tiny dim">No plans added yet.</div>}
              {(detail.plans || []).map((p) => (
                <div className="admin-detail__row" key={p.id}>
                  <div><b>{p.name}</b><span>{p.months} month{p.months > 1 ? 's' : ''}</span></div>
                  <div className="admin-detail__row-meta"><span>{money(p.price)}</span><span>{p.active === false ? 'Paused' : 'Active'}</span></div>
                </div>
              ))}
            </section>

            <section className="admin-detail__section">
              <div className="admin-detail__title"><Wallet /> Website payments ({detail.workspacePayments?.length || 0})</div>
              {(detail.workspacePayments || []).length === 0 && <div className="tiny dim">No website payments yet.</div>}
              {(detail.workspacePayments || []).map((p) => (
                <div className="admin-detail__row" key={p.id}>
                  <div>
                    <b>{money(p.amount)} · {p.plan || 'yearly'} plan</b>
                    <span>Txn: {p.txn_id || '—'} · {p.created_at ? String(p.created_at).slice(0, 10) : '—'}</span>
                  </div>
                  <div className="admin-detail__row-meta">
                    <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>{p.status}</Badge>
                    {p.period_end && <span>Valid to {String(p.period_end).slice(0, 10)}</span>}
                  </div>
                </div>
              ))}
            </section>

            <section className="admin-detail__section">
              <div className="admin-detail__title"><Wallet /> Member payments ({detail.memberPayments?.length || 0})</div>
              {(detail.memberPayments || []).length === 0 && <div className="tiny dim">No member payments yet.</div>}
              {(detail.memberPayments || []).map((p) => (
                <div className="admin-detail__row" key={p.id}>
                  <div>
                    <b>{money(p.amount)} · {detailMemberName(p.member_id)}</b>
                    <span>Txn: {p.txn_id || '—'} · {p.created_at ? String(p.created_at).slice(0, 10) : '—'}{p.receipt_no ? ` · ${p.receipt_no}` : ''}</span>
                  </div>
                  <div className="admin-detail__row-meta">
                    <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>{p.status}</Badge>
                    <span>{detailPlanName(p.plan_id)}</span>
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}
      </Modal>
    </div>
  )
}
