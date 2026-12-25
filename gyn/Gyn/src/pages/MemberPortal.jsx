import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  CreditCard,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  MapPin,
  Phone,
  QrCode,
  ReceiptIndianRupee,
  ShieldCheck,
  User,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Field, MemberStatus, Modal, Progress } from '../components/ui'
import { gymApi } from '../lib/api'
import { ReceiptModal } from '../components/Receipt'
import { daysLeft, fmtDate, fmtDateTime, fmtShortDate, greeting, iso, money } from '../lib/utils'

const TABS = [
  { key: 'home', label: 'Home', icon: LayoutDashboard },
  { key: 'payments', label: 'Payments', icon: ReceiptIndianRupee },
  { key: 'pt', label: 'PT sessions', icon: Dumbbell },
  { key: 'profile', label: 'Profile', icon: User },
]

export default function MemberPortal() {
  const {
    auth,
    gym,
    members,
    plans: storePlans,
    payments: storePayments,
    ptPackages,
    ptSessions,
    memberAttendance,
    recordPayment,
    checkIn,
    logout,
    toast,
  } = useStore()
  const [tab, setTab] = useState('home')
  const [receipt, setReceipt] = useState(null)
  const [cloudWorkspace, setCloudWorkspace] = useState(null)
  const [cloudPlans, setCloudPlans] = useState([])
  const [cloudMember, setCloudMember] = useState(null)
  const [cloudPayments, setCloudPayments] = useState([])
  const [joinCodeInput, setJoinCodeInput] = useState('')
  const [joining, setJoining] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [payPlanId, setPayPlanId] = useState(null)
  const [payTxn, setPayTxn] = useState('')
  const [payAmount, setPayAmount] = useState('')
  const [paying, setPaying] = useState(false)
  const navigate = useNavigate()

  const loadCloud = async () => {
    try {
      const w = await gymApi('workspace')
      if (w.workspace) {
        setCloudWorkspace(w.workspace)
        setCloudMember(w.member)
        const p = await gymApi('plans')
        setCloudPlans(p.plans || [])
        const mp = await gymApi('member-payments')
        setCloudPayments(mp.payments || [])
      }
    } catch {}
  }
  useEffect(() => { loadCloud() }, [])

  const plans = cloudPlans.length ? cloudPlans : storePlans
  const payments = cloudPayments.length ? cloudPayments : storePayments
  const me = useMemo(() => {
    if (cloudMember) {
      return {
        id: cloudMember.id,
        name: cloudMember.name || auth?.email || 'Member',
        email: cloudMember.email || auth?.email,
        planId: cloudMember.plan_id,
        expiry: cloudMember.expiry,
        dues: cloudMember.dues,
        status: cloudMember.status || 'active',
        joinDate: (cloudMember.created_at || '').slice(0, 10),
        phone: cloudMember.phone,
      }
    }
    const email = (auth?.email || '').toLowerCase()
    return (
      members.find((m) => m.id === auth?.memberId) ||
      members.find((m) => m.email && m.email.toLowerCase() === email) ||
      members[0]
    )
  }, [members, auth, cloudMember])

  if (!me && !cloudWorkspace) {
    return (
      <div className="portal">
        <header className="portal__top">
          <span className="portal__brand"><span className="portal__brand-mark">B</span><span>{gym.name || 'Barbellio'}</span></span>
          <button className="icon-btn" onClick={logout} title="Log out" aria-label="Log out"><LogOut /></button>
        </header>
        <main className="portal__wrap">
          <div className="portal__hero">
            <div className="portal__hello">Join your gym.</div>
            <div className="portal__sub">Enter the gym code your owner gave you.</div>
          </div>
          <div className="card card--pad">
            <Field label="Gym code">
              <input className="input" value={joinCodeInput} onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())} placeholder="ABC123" />
            </Field>
            <button className="btn btn--primary btn--block mt-2" disabled={joining} onClick={async () => {
              setJoining(true)
              try {
                const r = await gymApi('join', { method: 'POST', body: { join_code: joinCodeInput } })
                setCloudWorkspace(r.workspace); setCloudMember(r.member)
                await loadCloud()
                toast('Joined gym')
              } catch (e) { toast(e.message, 'error') }
              finally { setJoining(false) }
            }}>{joining ? 'Joining…' : 'Join gym'}</button>
          </div>
        </main>
      </div>
    )
  }
  if (!me) return null

  const plan = plans.find((p) => p.id === me.planId) || plans[0]
  const myPayments = payments.filter((p) => p.memberId === me.id || p.member_id === me.id || p.user_id === auth?.id)
  const myPacks = ptPackages.filter((p) => p.memberId === me.id)
  const packIds = new Set(myPacks.map((p) => p.id))
  const mySessions = (ptSessions || []).filter((s) => packIds.has(s.packageId))
  const myVisits = memberAttendance
    .filter((a) => a.memberId === me.id)
    .sort((a, b) => new Date(b.checkIn) - new Date(a.checkIn))
  const todayVisit = myVisits.find((a) => a.date === iso())
  const monthVisits = myVisits.filter((a) => (a.date || '').startsWith(iso().slice(0, 7))).length
  const sessionsLeft = myPacks.reduce((sum, p) => sum + Math.max(0, p.total - p.used), 0)
  const left = Math.max(0, daysLeft(me.expiry))
  const owes = Number(me.dues || 0) > 0
  const paidTotal = myPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0)

  const pay = () => {
    if (owes) {
      recordPayment({
        memberId: me.id,
        planId: me.planId,
        amount: me.dues,
        method: 'UPI',
        type: 'membership',
        note: 'Paid from member portal',
      })
      return
    }
    recordPayment({
      memberId: me.id,
      planId: me.planId,
      amount: plan?.price || 0,
      method: 'UPI',
      type: 'membership',
      renew: true,
      note: 'Renewed from member portal',
    })
  }

  const selfCheckIn = () => {
    const result = checkIn(me.id, { source: 'Self check-in' })
    if (!result.ok) toast(result.message, 'error')
  }

  return (
    <div className="portal">
      <header className="portal__top">
        <span className="portal__brand">
          <span className="portal__brand-mark">B</span>
          <span>{gym.name}</span>
        </span>
        <span className="row" style={{ gap: 8 }}>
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
              <div className="portal__sub">Your membership at {gym.name}.</div>
            </div>

            <div className="portal__grid">
              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Membership</span>
                  <MemberStatus member={me} />
                </div>
                <div className="portal__value mt-2">{plan?.name}</div>
                <div className="portal__sub">{money(plan?.price)} · valid to {fmtDate(me.expiry)}</div>
                <div className="detail-row">
                  <span className="detail-row__label">Days left</span>
                  <span>{left}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-row__label">Member since</span>
                  <span>{fmtDate(me.joinDate)}</span>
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
                <button className="btn btn--primary btn--block mt-2" disabled={me.status === 'frozen'} onClick={() => {
                  if (cloudWorkspace) {
                    setPayPlanId(me.planId || plans[0]?.id)
                    setPayAmount(String(owes ? me.dues : (plan?.price || '')))
                    setPayTxn('')
                    setPayOpen(true)
                  } else {
                    pay()
                  }
                }}>
                  <CreditCard /> {owes ? `Pay ${money(me.dues)}` : `Renew for ${money(plan?.price)}`}
                </button>
              </div>

              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Check-in</span>
                  <QrCode size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2">{monthVisits}</div>
                <div className="portal__sub">visits this month</div>
                <button className="btn btn--outline btn--block mt-2" onClick={selfCheckIn} disabled={!!todayVisit}>
                  <CheckCircle2 /> {todayVisit ? 'Checked in today' : 'Check in at the gym'}
                </button>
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

            <div className="card card--pad mt-3">
              <div className="card__title">Recent visits</div>
              {myVisits.slice(0, 5).map((v) => (
                <div className="portal__row" key={v.id}>
                  <span className="portal__row-main">
                    <span className="portal__row-title">{fmtShortDate(v.date)}</span>
                    <span className="portal__row-sub">
                      Checked in {fmtDateTime(v.checkIn)} · {v.source}
                    </span>
                  </span>
                  {!v.checkOut ? (
                    <Badge tone="green">In gym</Badge>
                  ) : (
                    <span className="portal__row-sub">{fmtDateTime(v.checkOut)}</span>
                  )}
                </div>
              ))}
              {!myVisits.length && <div className="portal__sub mt-2">No visits yet. Check in at the gym to start.</div>}
            </div>
          </>
        )}

        {tab === 'payments' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">Payments &amp; receipts.</div>
              <div className="portal__sub">{money(paidTotal)} paid at {gym.name}. Tap a row to see the receipt.</div>
            </div>
            <div className="card card--pad">
              {myPayments.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="portal__row portal__row--btn"
                  onClick={() => setReceipt(p)}
                >
                  <span className="portal__row-main">
                    <span className="portal__row-title">
                      {p.receiptNo} · {p.type === 'pt' ? 'Personal training' : p.type === 'addon' ? 'Add-on' : 'Membership'}
                    </span>
                    <span className="portal__row-sub">{fmtDate(p.date)} · {p.method}</span>
                  </span>
                  <span className="mono" style={{ color: 'var(--accent)' }}>{money(p.amount)}</span>
                </button>
              ))}
              {!myPayments.length && <div className="card__sub">No payments yet.</div>}
            </div>
            {receipt && <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />}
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
                <div className="card__sub">You have no PT packs. Ask at the front desk to add one.</div>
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
                  <div className="card__sub">{plan?.name} member · {me.status}</div>
                </div>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Email</span>
                <span>{me.email || auth?.email}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Phone</span>
                <span>{me.phone || '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Plan ends</span>
                <span>{fmtDate(me.expiry)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Emergency contact</span>
                <span>{me.emergency || '—'}</span>
              </div>
            </div>
            <div className="card card--pad mt-3">
              <div className="card__title">{gym.name}</div>
              <div className="portal__row">
                <MapPin size={14} />
                <span className="portal__row-main portal__row-sub">{gym.address}</span>
              </div>
              <div className="portal__row">
                <Phone size={14} />
                <span className="portal__row-main portal__row-sub">{gym.phone}</span>
              </div>
              <button className="btn btn--ghost btn--block mt-2" onClick={logout}>
                <LogOut /> Log out
              </button>
            </div>
          </>
        )}
      </main>
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Pay your gym" sub="Pay via UPI, then enter the transaction ID.">
        {cloudWorkspace?.owner_qr && <img src={cloudWorkspace.owner_qr} alt="QR" style={{ maxWidth: 160, display: 'block', marginBottom: 8 }} />}
        {cloudWorkspace?.owner_upi && <div className="tiny" style={{ marginBottom: 8 }}>UPI: {cloudWorkspace.owner_upi}</div>}
        <Field label="Amount (INR)"><input className="input" type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></Field>
        <Field label="Transaction ID"><input className="input" value={payTxn} onChange={(e) => setPayTxn(e.target.value)} placeholder="UPI transaction ID" /></Field>
        <div className="row mt-2" style={{ justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn--ghost" onClick={() => setPayOpen(false)}>Cancel</button>
          <button className="btn btn--primary" disabled={paying} onClick={async () => {
            setPaying(true)
            try {
              await gymApi('member-payment', { method: 'POST', body: { plan_id: payPlanId, amount: Number(payAmount), txn_id: payTxn } })
              toast('Payment submitted. Waiting for owner to verify.')
              setPayOpen(false)
              const mp = await gymApi('member-payments'); setCloudPayments(mp.payments || [])
            } catch (e) { toast(e.message, 'error') }
            finally { setPaying(false) }
          }}>Submit</button>
        </div>
      </Modal>
    </div>
  )
}
