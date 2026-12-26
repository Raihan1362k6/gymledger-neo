import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  RefreshCw,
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
import { gymApi } from '../lib/api'
import { Badge, Field, PageHead } from '../components/ui'
import { fmtDate, money } from '../lib/utils'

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
  const {
    auth,
    authReady,
    loginAdmin,
    authConfigured,
    gym,
    metrics,
    logout,
    listWorkspaceRequests,
    approveWorkspace,
    toast,
  } = useStore()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [requests, setRequests] = useState([])
  const [reqLoading, setReqLoading] = useState(false)
  const [reqError, setReqError] = useState('')
  const [approving, setApproving] = useState('')
  const [platform, setPlatform] = useState(null)
  const [ownerPayments, setOwnerPayments] = useState([])
  const [owners, setOwners] = useState([])
  const [ownersLoading, setOwnersLoading] = useState(false)
  const [grantPlan, setGrantPlan] = useState({})
  const [savingPlatform, setSavingPlatform] = useState(false)
  const isAdmin = auth?.role === 'admin'

  const loadBilling = useCallback(async () => {
    try {
      const [p, wp] = await Promise.all([gymApi('platform'), gymApi('workspace-payments')])
      setPlatform(p.settings)
      setOwnerPayments(wp.payments || [])
    } catch {}
  }, [])

  const loadOwners = useCallback(async () => {
    setOwnersLoading(true)
    try {
      const r = await gymApi('owners')
      setOwners(r.owners || [])
    } catch {}
    finally { setOwnersLoading(false) }
  }, [])

  useEffect(() => {
    if (isAdmin) loadBilling()
  }, [isAdmin, loadBilling])
  useEffect(() => {
    if (isAdmin) loadOwners()
  }, [isAdmin, loadOwners])

  const loadRequests = useCallback(async () => {
    setReqLoading(true)
    setReqError('')
    const out = await listWorkspaceRequests()
    setReqLoading(false)
    if (!out.ok) {
      setReqError(out.error || 'Could not load workspace requests.')
      setRequests([])
      return
    }
    setRequests(out.pending || [])
  }, [listWorkspaceRequests])

  useEffect(() => {
    if (isAdmin) loadRequests()
  }, [isAdmin, loadRequests])

  const approve = async (id) => {
    setApproving(id)
    setReqError('')
    const out = await approveWorkspace(id)
    setApproving('')
    if (!out.ok) {
      setReqError(out.error || 'Could not approve the request.')
      return
    }
    setRequests((prev) => prev.filter((r) => r.id !== id))
  }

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
        <PageHead
          eyebrow="Admin"
          title="Admin panel"
          sub="Full access to every part of Barbellio."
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

        <div className="section-title">Gym workspace requests</div>
        <div className="card card--pad mb-3">
          <div
            className="row-between wrap"
            style={{ gap: 10, marginBottom: requests.length || reqError ? 12 : 0 }}
          >
            <div>
              <div className="card__title">Waiting for approval</div>
              <div className="card__sub">
                {reqLoading
                  ? 'Loading requests…'
                  : requests.length
                    ? `${requests.length} gym ${requests.length === 1 ? 'workspace is' : 'workspaces are'} waiting for your approval.`
                    : 'No gym workspace is waiting for approval.'}
              </div>
            </div>
            <button className="btn btn--ghost" type="button" onClick={loadRequests} disabled={reqLoading}>
              <RefreshCw /> Refresh
            </button>
          </div>
          {reqError && <div className="auth__error" role="alert">{reqError}</div>}
          {requests.length > 0 && (
            <div className="req-list">
              {requests.map((r) => (
                <div className="req-item" key={r.id}>
                  <div className="req-item__main">
                    <b>{r.gymName || 'Gym workspace'}</b>
                    <span>{r.name || 'Gym owner'} · {r.email}</span>
                    <small>Plan: {r.plan || 'yearly'} · Requested {r.createdAt ? fmtDate(String(r.createdAt).slice(0, 10)) : 'just now'}</small>
                  </div>
                  <button
                    className="btn btn--primary"
                    type="button"
                    onClick={() => approve(r.id)}
                    disabled={approving === r.id}
                  >
                    {approving === r.id ? 'Approving…' : 'Approve'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="section-title">Gym owners</div>
        <div className="card card--pad mb-3">
          <div className="row-between wrap" style={{ gap: 10, marginBottom: 10 }}>
            <div>
              <div className="card__title">All gym owners</div>
              <div className="card__sub">Manage website access and membership for each owner.</div>
            </div>
            <button className="btn btn--ghost" type="button" onClick={loadOwners} disabled={ownersLoading}>
              <RefreshCw /> Refresh
            </button>
          </div>
          {ownersLoading && <div className="tiny dim">Loading owners…</div>}
          {!ownersLoading && owners.length === 0 && <div className="tiny dim">No gym owners yet.</div>}
          {owners.map((o) => (
            <div className="req-item" key={o.id}>
              <div className="req-item__main">
                <b>{o.gymName || 'Gym workspace'}</b>
                <span>{o.name || 'Gym owner'} · {o.email}</span>
                <small>
                  Plan: {o.plan} · {o.approved ? (o.paidUntil ? `Paid until ${o.paidUntil}` : 'Approved, not paid') : 'Not approved'}
                </small>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <select
                  className="input"
                  style={{ width: 110 }}
                  value={grantPlan[o.id] || o.plan}
                  onChange={(e) => setGrantPlan({ ...grantPlan, [o.id]: e.target.value })}
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
                <button
                  className="btn btn--primary btn--sm"
                  onClick={async () => {
                    try {
                      await gymApi('owner-grant', { method: 'POST', body: { owner_id: o.id, plan: grantPlan[o.id] || o.plan } })
                      toast('Membership granted')
                      await loadOwners()
                    } catch (err) { toast(err.message, 'error') }
                  }}
                >
                  Grant
                </button>
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={async () => {
                    try {
                      await gymApi('owner-cancel', { method: 'POST', body: { owner_id: o.id } })
                      toast('Membership cancelled', 'info')
                      await loadOwners()
                    } catch (err) { toast(err.message, 'error') }
                  }}
                >
                  Cancel
                </button>
                <button
                  className="btn btn--danger btn--sm"
                  onClick={async () => {
                    if (!window.confirm('Delete this gym profile? This cannot be undone.')) return
                    try {
                      await gymApi('owner-delete', { method: 'POST', body: { owner_id: o.id } })
                      toast('Gym profile deleted', 'info')
                      await loadOwners()
                    } catch (err) { toast(err.message, 'error') }
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="section-title">Workspace billing (owners pay you)</div>
        <div className="card card--pad mb-3">
          <div className="card__title">Price owners pay for their gym workspace</div>
          <div className="card__sub">Owners see this price and pay you via QR or UPI. Separate from membership plans (those are set by each owner).</div>
          <div className="form-grid" style={{ marginTop: 10 }}>
            <Field label="Monthly price (INR)"><input className="input" type="number" value={platform?.price_monthly ?? ''} onChange={(e) => setPlatform({ ...platform, price_monthly: Number(e.target.value) })} /></Field>
            <Field label="Quarterly price (INR)"><input className="input" type="number" value={platform?.price_quarterly ?? ''} onChange={(e) => setPlatform({ ...platform, price_quarterly: Number(e.target.value) })} /></Field>
            <Field label="Yearly price (INR)"><input className="input" type="number" value={platform?.price_yearly ?? ''} onChange={(e) => setPlatform({ ...platform, price_yearly: Number(e.target.value) })} /></Field>
            <Field label="Admin UPI ID"><input className="input" value={platform?.admin_upi || ''} onChange={(e) => setPlatform({ ...platform, admin_upi: e.target.value })} placeholder="name@bank" /></Field>
            <Field label="Admin QR image URL"><input className="input" value={platform?.admin_qr || ''} onChange={(e) => setPlatform({ ...platform, admin_qr: e.target.value })} placeholder="https://..." /></Field>
          </div>
          {platform?.admin_qr && <img src={platform.admin_qr} alt="Admin QR" style={{ maxWidth: 160, marginTop: 8 }} />}
          <div className="row mt-2">
            <button className="btn btn--primary" disabled={savingPlatform} onClick={async () => {
              setSavingPlatform(true)
              try {
                const r = await gymApi('platform', { method: 'POST', body: { price_monthly: platform.price_monthly, price_quarterly: platform.price_quarterly, price_yearly: platform.price_yearly, admin_upi: platform.admin_upi, admin_qr: platform.admin_qr } })
                setPlatform(r.settings)
                toast('Platform billing saved')
              } catch (e) { toast(e.message, 'error') }
              finally { setSavingPlatform(false) }
            }}>Save</button>
          </div>
        </div>

        <div className="card card--pad mb-3">
          <div className="row-between wrap" style={{ gap: 10, marginBottom: 10 }}>
            <div>
              <div className="card__title">Owner payments to verify</div>
              <div className="card__sub">Owners pay you for their workspace. Check the transaction ID, then approve.</div>
            </div>
            <button className="btn btn--ghost" type="button" onClick={loadBilling}><RefreshCw /> Refresh</button>
          </div>
          {ownerPayments.filter((p) => p.status === 'pending').length === 0 && <div className="tiny dim">No pending owner payments.</div>}
          {ownerPayments.filter((p) => p.status === 'pending').map((p) => (
            <div className="req-item" key={p.id}>
              <div className="req-item__main">
                <b>{money(p.amount)}</b>
                <span>Txn: {p.txn_id} · workspace {String(p.workspace_id).slice(0, 8)}</span>
                <small>{p.created_at?.slice(0, 10)}</small>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn--primary btn--sm" onClick={async () => { try { await gymApi('workspace-payment-approve', { method: 'POST', body: { id: p.id } }); toast('Payment approved'); await loadBilling() } catch (e) { toast(e.message, 'error') } }}>Approve</button>
                <button className="btn btn--ghost btn--sm" onClick={async () => { try { await gymApi('workspace-payment-reject', { method: 'POST', body: { id: p.id } }); toast('Payment rejected', 'info'); await loadBilling() } catch (e) { toast(e.message, 'error') } }}>Reject</button>
              </div>
            </div>
          ))}
          <div className="settings-section__title mt-3" style={{ fontSize: 13 }}>All owner payments</div>
          {ownerPayments.map((p) => (
            <div className="settings-row" key={p.id}>
              <div className="settings-row__title mono" style={{ fontSize: 11 }}>{p.txn_id}</div>
              <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>{p.status}</Badge>
            </div>
          ))}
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

        <div className="section-title">Admin's own gym (not connected to any owner)</div>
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
          These pages use the admin's own gym data. They do not change any gym owner's data.
        </div>
      </div>
    </div>
  )
}
