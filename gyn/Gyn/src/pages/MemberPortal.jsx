import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  CreditCard,
  Dumbbell,
  LayoutDashboard,
  Layers,
  LogOut,
  MapPin,
  Phone,
  QrCode,
  ReceiptIndianRupee,
  RefreshCw,
  ShieldCheck,
  User,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Field, Modal, Progress } from '../components/ui'
import { gymApi } from '../lib/api'
import { daysLeft, fmtDate, fmtDateTime, greeting, money } from '../lib/utils'

const TABS = [
  { key: 'home', label: 'Home', icon: LayoutDashboard },
  { key: 'plans', label: 'Plans', icon: Layers },
  { key: 'payments', label: 'Payments', icon: ReceiptIndianRupee },
  { key: 'pt', label: 'PT sessions', icon: Dumbbell },
  { key: 'profile', label: 'Profile', icon: User },
]

const statusTone = (s) => (s === 'approved' ? 'green' : s === 'rejected' ? 'red' : 'amber')

export default function MemberPortal() {
  const {
    auth,
    gym,
    members,
    payments: storePayments,
    ptPackages,
    ptSessions,
    logout,
    toast,
  } = useStore()
  const [tab, setTab] = useState('home')
  const [cloudLoading, setCloudLoading] = useState(true)
  const [cloudWorkspace, setCloudWorkspace] = useState(null)
  const [cloudPlans, setCloudPlans] = useState([])
  const [cloudMember, setCloudMember] = useState(null)
  const [cloudPayments, setCloudPayments] = useState([])
  const [payOpen, setPayOpen] = useState(false)
  const [payPlanId, setPayPlanId] = useState('')
  const [payTxn, setPayTxn] = useState('')
  const [payAmount, setPayAmount] = useState('')
  const [paying, setPaying] = useState(false)
  const navigate = useNavigate()

  const loadCloud = async () => {
    try {
      const w = await gymApi('workspace')
      if (w.workspace) {
        setCloudWorkspace(w.workspace)
        setCloudMember(w.member || null)
        const p = await gymApi('plans')
        setCloudPlans(p.plans || [])
        const mp = await gymApi('member-payments')
        setCloudPayments(mp.payments || [])
      } else {
        setCloudWorkspace(null)
        setCloudMember(null)
      }
    } catch {
      // keep the old data on a network error
    } finally {
      setCloudLoading(false)
    }
  }
  useEffect(() => { loadCloud() }, [])

  const plans = useMemo(() => {
    const list = cloudPlans.length ? cloudPlans : []
    return list.map((p) => ({
      id: p.id,
      name: p.name || 'Plan',
      months: Number(p.months) || 1,
      price: Number(p.price) || 0,
      note: p.note || '',
      active: p.active !== false,
      color: p.color || '#3b82f6',
    }))
  }, [cloudPlans])
  const activePlans = plans.filter((p) => p.active)

  const me = useMemo(() => {
    if (cloudMember) {
      return {
        id: cloudMember.id,
        name: cloudMember.name || auth?.email || 'Member',
        email: cloudMember.email || auth?.email || '',
        planId: cloudMember.plan_id || null,
        expiry: cloudMember.expiry || null,
        dues: Number(cloudMember.dues || 0),
        status: cloudMember.status || 'active',
        joinDate: (cloudMember.created_at || '').slice(0, 10),
        phone: cloudMember.phone || '',
      }
    }
    const email = (auth?.email || '').toLowerCase()
    const local = members.find((m) => m.id === auth?.memberId) ||
      members.find((m) => m.email && m.email.toLowerCase() === email)
    return local || null
  }, [cloudMember, members, auth])

  const myPayments = useMemo(() => {
    if (cloudMember || cloudPayments.length) {
      return cloudPayments
        .filter((p) => !me?.id || p.member_id === me.id || p.user_id === auth?.userId || p.user_id === auth?.id)
        .map((p) => ({
          id: p.id,
          amount: Number(p.amount || 0),
          status: p.status || 'pending',
          method: p.method || 'UPI QR',
          txn: p.txn_id || '',
          receiptNo: p.receipt_no || '',
          planId: p.plan_id || null,
          date: (p.created_at || '').slice(0, 10),
        }))
    }
    return (storePayments || [])
      .filter((p) => me && (p.memberId === me.id || p.userId === auth?.userId))
      .map((p) => ({
        id: p.id,
        amount: Number(p.amount || 0),
        status: p.status || 'approved',
        method: p.method || 'UPI',
        txn: p.txn || '',
        receiptNo: p.receiptNo || '',
        planId: p.planId || null,
        date: p.date || '',
      }))
  }, [cloudPayments, cloudMember, me, storePayments, auth])

  if (cloudLoading) {
    return (
      <div className="portal">
        <main className="portal__wrap">
          <div className="card card--pad" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            Loading your gym…
          </div>
        </main>
      </div>
    )
  }

  if (!cloudWorkspace || !me) {
    return (
      <div className="portal">
        <header className="portal__top">
          <span className="portal__brand"><span className="portal__brand-mark">B</span><span>{cloudWorkspace?.gym_name || gym.name || 'Barbellio'}</span></span>
          <button className="icon-btn" onClick={logout} title="Log out" aria-label="Log out"><LogOut /></button>
        </header>
        <main className="portal__wrap">
          <div className="portal__hero">
            <div className="portal__hello">No gym linked yet.</div>
            <div className="portal__sub">Log out, then sign in again and select your gym.</div>
          </div>
          <div className="card card--pad">
            <button className="btn btn--primary btn--block" onClick={logout}>
              <LogOut /> Log out
            </button>
          </div>
        </main>
      </div>
    )
  }

  const gymName = cloudWorkspace.gym_name || gym.name || 'Your gym'
  const ownerName = cloudWorkspace.owner_name || ''
  const plan = plans.find((p) => p.id === me.planId) || null
  const owes = Number(me.dues || 0) > 0
  const left = me.expiry ? Math.max(0, daysLeft(me.expiry)) : null
  const approvedPayments = myPayments.filter((p) => p.status === 'approved')
  const pendingPayments = myPayments.filter((p) => p.status === 'pending')
  const paidTotal = approvedPayments.reduce((sum, p) => sum + p.amount, 0)
  const planNameFor = (id) => plans.find((p) => p.id === id)?.name || 'Membership'

  const myPacks = ptPackages.filter((p) => p.memberId === me.id)
  const packIds = new Set(myPacks.map((p) => p.id))
  const mySessions = (ptSessions || []).filter((s) => packIds.has(s.packageId))
  const sessionsLeft = myPacks.reduce((sum, p) => sum + Math.max(0, p.total - p.used), 0)

  const openPay = (selectedPlanId = null, amountOverride = null) => {
    const pid = selectedPlanId || me.planId || activePlans[0]?.id || ''
    const chosen = plans.find((p) => p.id === pid)
    setPayPlanId(pid)
    setPayAmount(String(amountOverride ?? (owes && !selectedPlanId ? me.dues : (chosen?.price ?? ''))))
    setPayTxn('')
    setPayOpen(true)
  }

  const submitPayment = async () => {
    if (!Number(payAmount) || Number(payAmount) <= 0) {
      toast('Enter the amount you paid.', 'error')
      return
    }
    if (!payTxn.trim()) {
      toast('Enter the transaction ID.', 'error')
      return
    }
    setPaying(true)
    try {
      await gymApi('member-payment', {
        method: 'POST',
        body: { plan_id: payPlanId || null, amount: Number(payAmount), txn_id: payTxn.trim() },
      })
      toast('Payment submitted. Wait for your gym owner to approve.')
      setPayOpen(false)
      await loadCloud()
    } catch (e) {
      toast(e.message || 'Could not submit the payment.', 'error')
    } finally {
      setPaying(false)
    }
  }

  return (
    <div className="portal">
      <header className="portal__top">
        <span className="portal__brand">
          <span className="portal__brand-mark">B</span>
          <span>{gymName}</span>
        </span>
        <span className="row" style={{ gap: 8 }}>
          <button className="icon-btn" onClick={loadCloud} title="Refresh" aria-label="Refresh">
            <RefreshCw />
          </button>
          <span className="portal__role"><User size={11} /> Member</span>
          <button className="icon-btn" onClick={logout} title="Log out" aria-label="Log out">
            <LogOut />
          </button>
        </span>
      </header>

      {auth?.role === 'admin' && (
        <button type="button" className="admin-bar" onClick={() => navigate('/admin')}>
          <ShieldCheck /> Admin preview · Return to Admin Page
        </button>
      )}

      <nav className="portal__tabs" aria-label="Member pages">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            className={`portal__tab${tab === key ? ' is-active' : ''}`}
            onClick={() => setTab(key)}
          >
            <Icon /> {label}
          </button>
        ))}
      </nav>

      <main className="portal__wrap">
        {tab === 'home' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">{greeting()}, {me.name.split(' ')[0]}.</div>
              <div className="portal__sub">Your membership at {gymName}.</div>
            </div>

            {pendingPayments.length > 0 && (
              <div className="card card--pad mb-3">
                <div className="row-between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="card__title">Payment waiting for approval</div>
                    <div className="card__sub">
                      {pendingPayments.length} payment{pendingPayments.length > 1 ? 's are' : ' is'} with your gym owner.
                    </div>
                  </div>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setTab('payments')}>
                    View payments
                  </button>
                </div>
              </div>
            )}

            <div className="portal__grid">
              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Membership</span>
                  {me.expiry
                    ? <Badge tone={me.status === 'frozen' ? 'blue' : (left === 0 ? 'red' : 'green')}>{me.status === 'frozen' ? 'Frozen' : (left === 0 ? 'Expired' : 'Active')}</Badge>
                    : <Badge tone="gray">No plan yet</Badge>}
                </div>
                <div className="portal__value mt-2">{plan?.name || 'No plan yet'}</div>
                <div className="portal__sub">
                  {plan && me.expiry
                    ? `${money(plan.price)} · valid to ${fmtDate(me.expiry)}`
                    : 'Choose a plan to start your membership.'}
                </div>
                <div className="detail-row">
                  <span className="detail-row__label">Days left</span>
                  <span>{left === null ? '—' : left}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-row__label">Member since</span>
                  <span>{me.joinDate ? fmtDate(me.joinDate) : '—'}</span>
                </div>
              </div>

              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Dues</span>
                  <Wallet size={15} style={{ color: owes ? 'var(--red)' : 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2">{money(me.dues)}</div>
                <div className="portal__sub">
                  {owes ? 'Clear your dues to keep your plan active.' : 'You have no pending dues.'}
                </div>
                <button
                  className="btn btn--primary btn--block mt-2"
                  disabled={me.status === 'frozen' || (!owes && activePlans.length === 0)}
                  onClick={() => openPay()}
                >
                  <CreditCard /> {owes ? `Pay ${money(me.dues)}` : (activePlans.length ? 'Pay / renew membership' : 'No plans yet')}
                </button>
              </div>

              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">My gym</span>
                  <Building2 size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2" style={{ fontSize: 19 }}>{gymName}</div>
                <div className="portal__sub">{ownerName ? `Owner: ${ownerName}` : 'Your gym on Barbellio'}</div>
                <div className="detail-row">
                  <span className="detail-row__label">Status</span>
                  <span>{me.status}</span>
                </div>
              </div>

              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Personal training</span>
                  <Dumbbell size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2">{sessionsLeft}</div>
                <div className="portal__sub">sessions left in your packs</div>
                <button className="btn btn--ghost btn--block mt-2" onClick={() => setTab('pt')}>
                  View PT packs
                </button>
              </div>
            </div>
          </>
        )}

        {tab === 'plans' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">Membership plans.</div>
              <div className="portal__sub">Pick a plan, pay your gym by UPI, then wait for owner approval.</div>
            </div>
            {activePlans.length === 0 && (
              <div className="card card--pad">
                <div className="card__sub">Your gym owner has not added plans yet. Please check again later.</div>
              </div>
            )}
            {activePlans.map((p) => (
              <div className="card card--pad mb-2" key={p.id}>
                <div className="row-between wrap" style={{ gap: 10 }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="card__title">{p.name}</div>
                    <div className="card__sub">
                      {p.months} month{p.months > 1 ? 's' : ''} · {p.note || 'Gym membership'}
                    </div>
                  </div>
                  <div className="row" style={{ gap: 10 }}>
                    <span className="mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>{money(p.price)}</span>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => openPay(p.id, p.price)}
                    >
                      Pay {money(p.price)}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {tab === 'payments' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">Payments.</div>
              <div className="portal__sub">{money(paidTotal)} paid at {gymName}. Pending payments wait for owner approval.</div>
            </div>
            <div className="card card--pad">
              {myPayments.length === 0 && <div className="card__sub">No payments yet.</div>}
              {myPayments.map((p) => (
                <div className="portal__row" key={p.id}>
                  <span className="portal__row-main">
                    <span className="portal__row-title">
                      {planNameFor(p.planId)}{p.receiptNo ? ` · ${p.receiptNo}` : ''}
                    </span>
                    <span className="portal__row-sub">
                      {p.date ? fmtDate(p.date) : '—'} · {p.method}{p.txn ? ` · Txn ${p.txn}` : ''}
                    </span>
                  </span>
                  <span className="row" style={{ gap: 8 }}>
                    <span className="mono" style={{ color: 'var(--accent)' }}>{money(p.amount)}</span>
                    <Badge tone={statusTone(p.status)}>{p.status}</Badge>
                  </span>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'pt' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">Personal training.</div>
              <div className="portal__sub">Your packs and sessions with trainers.</div>
            </div>
            {myPacks.map((p) => (
              <div className="card card--pad mb-2" key={p.id}>
                <div className="row-between wrap" style={{ gap: 8 }}>
                  <div>
                    <div className="card__title">{p.name}</div>
                    <div className="card__sub">Trainer {p.trainer} · valid to {fmtDate(p.expiry)}</div>
                  </div>
                  <Badge tone={p.used >= p.total ? 'gray' : 'green'}>
                    {Math.max(0, p.total - p.used)} left
                  </Badge>
                </div>
                <Progress value={p.used} max={p.total} className="mt-2" />
                <div className="portal__sub mt-1">
                  {p.used} of {p.total} sessions used
                </div>
              </div>
            ))}
            {!myPacks.length && (
              <div className="card card--pad">
                <div className="card__sub">You have no PT packs. Ask at your gym front desk to add one.</div>
              </div>
            )}
            {mySessions.length > 0 && (
              <div className="card card--pad mt-3">
                <div className="card__title">Recent sessions</div>
                {mySessions.map((s) => (
                  <div className="portal__row" key={s.id}>
                    <span className="portal__row-main">
                      <span className="portal__row-title">{fmtDateTime(s.date)}</span>
                      <span className="portal__row-sub">
                        {s.trainer}
                        {s.note ? ` · ${s.note}` : ''}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'profile' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">Your profile.</div>
              <div className="portal__sub">Details saved by your gym.</div>
            </div>
            <div className="card card--pad">
              <div className="row" style={{ gap: 12 }}>
                <Avatar name={me.name} />
                <div>
                  <div className="card__title">{me.name}</div>
                  <div className="card__sub">{plan?.name || 'No plan'} · {me.status}</div>
                </div>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Email</span>
                <span>{me.email || auth?.email || '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Phone</span>
                <span>{me.phone || '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Plan</span>
                <span>{plan?.name || '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Plan ends</span>
                <span>{me.expiry ? fmtDate(me.expiry) : '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Dues</span>
                <span>{money(me.dues)}</span>
              </div>
            </div>
            <div className="card card--pad mt-3">
              <div className="card__title">{gymName}</div>
              {ownerName && (
                <div className="portal__row">
                  <User size={14} />
                  <span className="portal__row-main portal__row-sub">Owner: {ownerName}</span>
                </div>
              )}
              <div className="portal__row">
                <MapPin size={14} />
                <span className="portal__row-main portal__row-sub">{gym.address || 'Address not set'}</span>
              </div>
              <div className="portal__row">
                <Phone size={14} />
                <span className="portal__row-main portal__row-sub">{gym.phone || 'Phone not set'}</span>
              </div>
              <button className="btn btn--ghost btn--block mt-2" onClick={logout}>
                <LogOut /> Log out
              </button>
            </div>
          </>
        )}
      </main>

      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Pay your gym"
        sub="Pay your gym owner by UPI, then enter the transaction ID."
      >
        <Field label="Choose plan">
          <select
            className="input"
            value={payPlanId}
            onChange={(e) => {
              const id = e.target.value
              setPayPlanId(id)
              const p = plans.find((x) => x.id === id)
              if (p) setPayAmount(String(p.price))
            }}
          >
            {!payPlanId && <option value="">No plan</option>}
            {plans.map((p) => (
              <option key={p.id} value={p.id} disabled={!p.active}>
                {p.name} — {money(p.price)}{p.active ? '' : ' (paused)'}
              </option>
            ))}
          </select>
        </Field>

        <div style={{ marginTop: 12, marginBottom: 12 }}>
          {cloudWorkspace?.owner_qr ? (
            <img
              src={cloudWorkspace.owner_qr}
              alt="Gym payment QR"
              style={{ maxWidth: 170, display: 'block', borderRadius: 12, background: '#fff', padding: 6, marginBottom: 8 }}
            />
          ) : (
            <div className="card__sub" style={{ marginBottom: 8 }}>
              Your gym owner has not added a payment QR yet.
            </div>
          )}
          {cloudWorkspace?.owner_upi ? (
            <div className="tiny">UPI: <b className="mono">{cloudWorkspace.owner_upi}</b></div>
          ) : (
            <div className="tiny dim">UPI ID not set. Ask your gym owner for payment details.</div>
          )}
        </div>

        <Field label="Amount (INR)">
          <input className="input" type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
        </Field>
        <Field label="Transaction ID">
          <input className="input" value={payTxn} onChange={(e) => setPayTxn(e.target.value)} placeholder="UPI transaction ID" />
        </Field>
        <div className="auth__error auth__error--info" role="note" style={{ marginTop: 4 }}>
          After you submit, your gym owner checks the payment. Then your plan starts or renews.
        </div>
        <div className="row mt-2" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn--ghost" onClick={() => setPayOpen(false)}>Cancel</button>
          <button className="btn btn--primary" disabled={paying} onClick={submitPayment}>
            {paying ? 'Submitting…' : 'Submit payment'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
