import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Dumbbell,
  MessageCircle,
  Plus,
  QrCode,
  ReceiptIndianRupee,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, MemberStatus, PageHead, Sparkline, Tilt } from '../components/ui'
import { AreaChart, Donut } from '../components/charts'
import { ReceiptModal } from '../components/Receipt'
import {
  cx,
  daysBetween,
  daysLeft,
  fmtShortDate,
  fmtTime,
  greeting,
  iso,
  money,
  statusOf,
  todayLabel,
} from '../lib/utils'

export default function Dashboard() {
  const store = useStore()
  const navigate = useNavigate()
  const [range, setRange] = useState('6M')
  const [receipt, setReceipt] = useState(null)
  const { metrics, gym, members, payments, plans, memberAttendance, staff } = store

  const firstName = gym.ownerName?.split(' ')[0] || 'Owner'
  const chartData = range === '3M' ? metrics.revenueSeries.slice(-3) : metrics.revenueSeries
  const activeMembers = useMemo(() => members.filter((m) => statusOf(m) === 'active'), [members])

  const notSeen = useMemo(() => {
    return activeMembers
      .filter((m) => {
        const last = metrics.checkinsByMember[m.id]
        if (!last) return true
        return daysBetween(last, new Date()) > 14
      })
      .slice(0, 2)
  }, [activeMembers, metrics.checkinsByMember])

  const todayList = metrics.currentlyIn.length ? metrics.currentlyIn : metrics.todayAttendance
  const planMix = plans
    .map((p, i) => ({
      label: p.name,
      value: members.filter((m) => m.planId === p.id).length,
      color: p.color || ['#3dffa2', '#4fa8ff', '#c39bff', '#ffc95c'][i % 4],
    }))
    .filter((p) => p.value > 0)

  const quickActions = [
    { label: 'Add member', icon: UserPlus, to: '/members?new=1' },
    { label: 'Record payment', icon: ReceiptIndianRupee, to: '/payments?new=1' },
    { label: 'Check in', icon: QrCode, to: '/attendance' },
    { label: 'Add expense', icon: Wallet, to: '/expenses?new=1' },
    { label: 'New plan', icon: Zap, to: '/plans' },
    { label: 'Enquiry', icon: Users, to: '/enquiries?new=1' },
    { label: 'WhatsApp', icon: MessageCircle, to: '/messages' },
    { label: 'Payroll', icon: Dumbbell, to: '/staff?tab=payroll' },
  ]

  const recent = payments.slice(0, 6)
  const teamOnDuty = (staff || []).filter((s) => s.status === 'active').slice(0, 3)

  return (
    <div>
      <div className="hero">
        <div className="hero__inner">
          <div>
            <div className="hero__date">
              <CalendarDays /> {todayLabel()}
            </div>
            <h1 className="hero__title">
              {greeting()}, <span className="grad">{firstName}</span>.
            </h1>
            <p className="hero__sub">
              Your gym made <b>{money(metrics.monthRevenue)}</b> this month with{' '}
              <b>{metrics.collectionCount} payments</b>. {metrics.expiring.length} renewals and{' '}
              {metrics.withDues.length} dues need a nudge.
            </p>
            <div className="hero__chips">
              <span className="hero-chip">
                <TrendingUp /> <b>{metrics.activeCount}</b> active members
              </span>
              <span className="hero-chip">
                <QrCode /> <b>{metrics.todayAttendance.length}</b> checked in today
              </span>
              <span className="hero-chip">
                <MessageCircle /> <b>{gym.whatsapp.used}</b> WhatsApp sent
              </span>
            </div>
          </div>
          <div className="hero__actions">
            <button className="btn btn--ghost" onClick={() => navigate('/assistant')}>
              <Sparkles /> Ask AI
            </button>
            <button className="btn btn--primary" onClick={() => navigate('/payments?new=1')}>
              <Plus /> Record payment
            </button>
          </div>
        </div>
      </div>

      <div className="kpi-grid">
        <Tilt className="card kpi" data-cursor-label="Revenue">
          <div className="kpi__top">
            <span className="kpi__label">Collected this month</span>
            <span className="kpi__icon">
              <CircleDollarSign />
            </span>
          </div>
          <div className="kpi__value">{money(metrics.monthRevenue)}</div>
          <div className="kpi__foot">
            <span className={cx('kpi__delta', metrics.revenueDelta < 0 && 'down')}>
              {metrics.revenueDelta < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
              {Math.abs(metrics.revenueDelta)}%
            </span>
            <Sparkline values={chartData.map((d) => d.revenue)} />
          </div>
        </Tilt>

        <Tilt className="card kpi" data-cursor-label="Members">
          <div className="kpi__top">
            <span className="kpi__label">Active members</span>
            <span className="kpi__icon kpi__icon--blue">
              <Users />
            </span>
          </div>
          <div className="kpi__value">{metrics.activeCount}</div>
          <div className="kpi__foot">
            <span className="kpi__delta">
              <ArrowUpRight /> +{metrics.newThisMonth} new
            </span>
            <span className="kpi__hint">{metrics.totalMembers} total · {metrics.expired.length} expired</span>
          </div>
        </Tilt>

        <Tilt className="card kpi" data-cursor-label="Dues">
          <div className="kpi__top">
            <span className="kpi__label">Dues to collect</span>
            <span className="kpi__icon kpi__icon--red">
              <Wallet />
            </span>
          </div>
          <div className="kpi__value">{money(metrics.duesTotal)}</div>
          <div className="kpi__foot">
            <span className="kpi__delta down">
              <CalendarClock /> {metrics.withDues.length} members
            </span>
            <button
              className="badge badge--red badge--nodot"
              style={{ border: 0, cursor: 'pointer' }}
              onClick={() => navigate('/members?filter=dues')}
            >
              Collect
            </button>
          </div>
        </Tilt>

        <Tilt className="card kpi" data-cursor-label="Check-ins">
          <div className="kpi__top">
            <span className="kpi__label">Check-ins today</span>
            <span className="kpi__icon kpi__icon--amber">
              <QrCode />
            </span>
          </div>
          <div className="kpi__value">{metrics.todayAttendance.length}</div>
          <div className="kpi__foot">
            <span className="kpi__delta">
              <span className="pulse-dot" /> {metrics.currentlyIn.length} in gym now
            </span>
            <Sparkline values={metrics.attendanceSeries.map((a) => a.value)} color="var(--amber)" />
          </div>
        </Tilt>
      </div>

      <div className="dash-grid">
        <div className="dash-col">
          <div className="card">
            <div className="chart-head">
              <div>
                <div className="card__title">Revenue & expenses</div>
                <div className="chart-total">
                  <strong>{money(chartData.reduce((a, b) => a + b.revenue, 0))}</strong>
                  <span className="delta">
                    <ArrowUpRight size={11} /> {Math.max(0, metrics.revenueDelta)}% vs last month
                  </span>
                </div>
              </div>
              <div className="row wrap">
                <div className="chart-legend">
                  <span className="legend-dot">Revenue</span>
                  <span className="legend-dot legend-dot--blue">Expenses</span>
                </div>
                <div className="tabs" style={{ padding: 3 }}>
                  {['3M', '6M'].map((r) => (
                    <button key={r} className={cx('tab', range === r && 'active')} onClick={() => setRange(r)} style={{ height: 25 }}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="chart-holder">
              <AreaChart data={chartData} />
            </div>
            <div className="card__foot">
              <div className="row wrap" style={{ gap: 18 }}>
                <div>
                  <div className="tiny dim">Net profit</div>
                  <div className="mono" style={{ fontSize: 12.5, color: 'var(--accent)' }}>
                    {money(metrics.monthProfit)}
                  </div>
                </div>
                <div>
                  <div className="tiny dim">Expenses</div>
                  <div className="mono" style={{ fontSize: 12.5 }}>{money(metrics.monthExpenses)}</div>
                </div>
                <div>
                  <div className="tiny dim">Avg. ticket</div>
                  <div className="mono" style={{ fontSize: 12.5 }}>{money(metrics.avgTicket)}</div>
                </div>
              </div>
              <button className="btn btn--ghost btn--sm" onClick={() => navigate('/expenses')}>
                View books <ArrowRight />
              </button>
            </div>
          </div>

          <div className="panel">
            <div className="panel__head">
              <div className="panel__title">
                Recent payments <span className="panel__count">{metrics.collectionCount} this month</span>
              </div>
              <button className="btn btn--ghost btn--sm" onClick={() => navigate('/payments')}>
                View all <ArrowRight />
              </button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Method</th>
                    <th>Date</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((p) => {
                    const m = members.find((x) => x.id === p.memberId)
                    return (
                      <tr key={p.id} className="clickable" onClick={() => setReceipt(p)}>
                        <td>
                          <div className="member-cell">
                            <Avatar name={m?.name} size="sm" />
                            <div>
                              <div className="member-cell__name">{m?.name || 'Member'}</div>
                              <div className="member-cell__meta">{p.receiptNo}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="method">{p.method}</span>
                        </td>
                        <td className="muted">{fmtShortDate(p.date)}</td>
                        <td className="num amount-in">+{money(p.amount)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="dash-col">
          <div className="card attention-card">
            <div className="card__head">
              <div>
                <div className="card__title">Needs attention</div>
                <div className="card__sub">The small list that keeps members</div>
              </div>
              <span className="badge badge--amber">{metrics.expiring.length + metrics.withDues.length}</span>
            </div>
            <div className="attention-list">
              {metrics.expiring.slice(0, 2).map((m) => (
                <button key={m.id} className="attention-item" onClick={() => navigate(`/members?member=${m.id}`)}>
                  <span className="attention-item__icon">
                    <CalendarClock />
                  </span>
                  <span className="attention-item__main">
                    <span className="attention-item__title">{m.name} expires in {daysLeft(m.expiry)} days</span>
                    <span className="attention-item__sub">{plans.find((p) => p.id === m.planId)?.name} plan · send reminder</span>
                  </span>
                  <span className="attention-item__right">{fmtShortDate(m.expiry)}</span>
                </button>
              ))}
              {metrics.withDues.slice(0, 2).map((m) => (
                <button key={m.id} className="attention-item" onClick={() => navigate(`/members?member=${m.id}`)}>
                  <span className="attention-item__icon attention-item__icon--red">
                    <Wallet />
                  </span>
                  <span className="attention-item__main">
                    <span className="attention-item__title">{m.name} owes {money(m.dues)}</span>
                    <span className="attention-item__sub">Dues reminder ready on WhatsApp</span>
                  </span>
                  <span className="attention-item__right">Collect</span>
                </button>
              ))}
              {metrics.lowSessions.slice(0, 1).map((p) => {
                const m = members.find((x) => x.id === p.memberId)
                return (
                  <button key={p.id} className="attention-item" onClick={() => navigate('/pt')}>
                    <span className="attention-item__icon attention-item__icon--amber">
                      <Dumbbell />
                    </span>
                    <span className="attention-item__main">
                      <span className="attention-item__title">{m?.name}'s PT pack has 1 session left</span>
                      <span className="attention-item__sub">{p.name}</span>
                    </span>
                    <span className="attention-item__right">Sell next</span>
                  </button>
                )
              })}
              {notSeen.slice(0, 2).map((m) => (
                <button key={m.id} className="attention-item" onClick={() => navigate(`/members?member=${m.id}`)}>
                  <span className="attention-item__icon attention-item__icon--blue">
                    <Users />
                  </span>
                  <span className="attention-item__main">
                    <span className="attention-item__title">{m.name} hasn't been seen in 14 days</span>
                    <span className="attention-item__sub">A friendly check-in could win them back</span>
                  </span>
                  <span className="attention-item__right">Check in</span>
                </button>
              ))}
              {!metrics.expiring.length && !metrics.withDues.length && (
                <div className="empty" style={{ padding: 28 }}>
                  <CheckCircle2 />
                  <div className="empty__title">All clear</div>
                  <div className="small">No renewals or dues pending.</div>
                </div>
              )}
            </div>
          </div>

          <div className="card ai-teaser">
            <span className="ai-teaser__badge">
              <Sparkles /> AI assistant
            </span>
            <div className="ai-teaser__title">Ask your gym anything</div>
            <div className="ai-teaser__text">
              Answers from your own records. It can record payments and add members — only after you confirm.
            </div>
            <button
              className="ai-teaser__q"
              onClick={() => navigate('/assistant?q=Who%20expires%20this%20week%3F')}
            >
              <Sparkles /> <span>“Who expires this week?”</span>
              <ArrowRight size={12} style={{ marginLeft: 'auto' }} />
            </button>
            <div className="ai-teaser__foot">
              <button className="btn btn--primary btn--sm" onClick={() => navigate('/assistant')}>
                Open assistant <ArrowUpRight />
              </button>
              <span className="tiny dim">{metrics.expiring.length} answers ready</span>
            </div>
          </div>

          <div className="panel">
            <div className="panel__head">
              <div className="panel__title">
                Today at the gym <span className="panel__count">{metrics.currentlyIn.length} here</span>
              </div>
              <button className="btn btn--ghost btn--sm" onClick={() => navigate('/attendance')}>
                Check-ins
              </button>
            </div>
            <div className="today-list">
              {todayList.slice(0, 5).map((a) => {
                const m = members.find((x) => x.id === a.memberId)
                return (
                  <div className="today-row" key={a.id}>
                    <span className="today-row__time">{fmtTime(a.checkIn)}</span>
                    <Avatar name={m?.name} size="sm" />
                    <span className="today-row__name">{m?.name}</span>
                    {!a.checkOut ? (
                      <span className="row" style={{ gap: 4, fontSize: 9.5, color: 'var(--accent)' }}>
                        <span className="pulse-dot" /> in
                      </span>
                    ) : (
                      <span className="tiny dim">{a.source}</span>
                    )}
                  </div>
                )
              })}
              {!todayList.length && <div className="popover__empty">No check-ins yet today.</div>}
            </div>
          </div>

          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">Quick actions</div>
                <div className="card__sub">One tap, done</div>
              </div>
            </div>
            <div className="quick-grid">
              {quickActions.map((q) => {
                const Icon = q.icon
                return (
                  <button key={q.label} className="quick" onClick={() => navigate(q.to)}>
                    <Icon />
                    {q.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="dash-grid dash-grid--even">
        <div className="card">
          <div className="card__head">
            <div>
              <div className="card__title">Plan mix</div>
              <div className="card__sub">{members.length} members across {planMix.length} plans</div>
            </div>
            <Badge tone="gray">{metrics.activeCount} active</Badge>
          </div>
          <div className="card__body row" style={{ gap: 22, alignItems: 'center' }}>
            <Donut data={planMix} centerValue={members.length} centerLabel="members" size={132} thickness={13} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {planMix.map((p) => (
                <div key={p.label} className="row-between" style={{ fontSize: 11 }}>
                  <span className="row" style={{ gap: 6 }}>
                    <span style={{ width: 7, height: 7, borderRadius: 2, background: p.color }} />
                    {p.label}
                  </span>
                  <span className="mono dim">
                    {p.value} · {Math.round((p.value / members.length) * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card__head">
            <div>
              <div className="card__title">Team on duty</div>
              <div className="card__sub">{teamOnDuty.length} of {staff.length} staff active today</div>
            </div>
            <button className="btn btn--ghost btn--sm" onClick={() => navigate('/staff?tab=attendance')}>
              Attendance
            </button>
          </div>
          <div style={{ padding: '8px 16px 16px' }}>
            {teamOnDuty.map((s) => {
              const todayRec = (store.staffAttendance || []).find(
                (a) => a.staffId === s.id && a.date === iso(),
              )
              return (
                <div key={s.id} className="row" style={{ padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,.045)' }}>
                  <Avatar name={s.name} size="sm" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 550 }}>{s.name}</div>
                    <div className="tiny dim">{s.role} · {s.shift}</div>
                  </div>
                  {todayRec ? (
                    <Badge tone="green">Clocked {fmtTime(todayRec.in)}</Badge>
                  ) : (
                    <Badge tone="gray">Off</Badge>
                  )}
                </div>
              )
            })}
            <div className="row-between" style={{ marginTop: 12, fontSize: 10.5, color: 'var(--muted-2)' }}>
              <span>Monthly payroll estimate</span>
              <span className="mono" style={{ color: 'var(--text)' }}>{money(metrics.payroll)}</span>
            </div>
          </div>
        </div>
      </div>

      {receipt && <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />}
    </div>
  )
}
