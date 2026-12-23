import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  DoorOpen,
  Fingerprint,
  LogOut,
  QrCode,
  ScanLine,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Empty, Modal, PageHead, Tabs, Tilt } from '../components/ui'
import { cx, fmtDate, fmtShortDate, fmtTime, iso, money, statusOf, daysLeft } from '../lib/utils'

function useClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(t)
  }, [])
  return now
}

export default function Attendance() {
  const store = useStore()
  const { memberAttendance, members, checkIn, checkOut, metrics } = store
  const [tab, setTab] = useState('today')
  const [scanOpen, setScanOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('QR')
  const now = useClock()

  const today = iso()
  const todayRecords = useMemo(
    () => memberAttendance.filter((a) => a.date === today).sort((a, b) => new Date(b.checkIn) - new Date(a.checkIn)),
    [memberAttendance, today],
  )
  const inGym = todayRecords.filter((a) => !a.checkOut)

  const memberOf = (id) => members.find((m) => m.id === id)

  const filtered = members
    .filter((m) => m.status !== 'inactive')
    .filter((m) => {
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return m.name.toLowerCase().includes(q) || m.phone.includes(q)
    })

  const weekly = metrics.attendanceSeries
  const maxWeek = Math.max(...weekly.map((w) => w.value), 1)
  const avgDuration = useMemo(() => {
    const done = todayRecords.filter((a) => a.checkOut)
    if (!done.length) return 0
    const mins = done.reduce((acc, a) => acc + (new Date(a.checkOut) - new Date(a.checkIn)) / 60000, 0) / done.length
    return Math.round(mins)
  }, [todayRecords])

  const history = useMemo(
    () => [...memberAttendance].sort((a, b) => new Date(b.checkIn) - new Date(a.checkIn)).slice(0, 60),
    [memberAttendance],
  )

  const handleCheckIn = (member, src = 'QR') => {
    if (statusOf(member) === 'expired') {
      store.toast(`${member.name}'s membership expired ${Math.abs(daysLeft(member.expiry))} days ago — block at door`, 'error')
      return
    }
    if (statusOf(member) === 'frozen') {
      store.toast(`${member.name} is frozen — unfreeze first`, 'error')
      return
    }
    checkIn(member.id, { source: src })
    setScanOpen(false)
    setSearch('')
  }

  return (
    <div>
      <PageHead
        eyebrow="Members & money"
        title="Check-ins"
        sub={`${todayRecords.length} check-ins today · ${inGym.length} still training`}
        actions={
          <>
            <button className="btn btn--ghost" onClick={() => { setSource('Fingerprint'); setScanOpen(true) }}>
              <Fingerprint /> Fingerprint
            </button>
            <button className="btn btn--primary" onClick={() => { setSource('QR'); setScanOpen(true) }} data-cursor-label="Check in">
              <ScanLine /> Simulate scan
            </button>
          </>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat"><div className="stat__label">Checked in today</div><div className="stat__value">{todayRecords.length}</div><div className="stat__sub">{Math.round((todayRecords.length / Math.max(members.length, 1)) * 100)}% of members</div></Tilt>
        <Tilt className="stat"><div className="stat__label">In the gym now</div><div className="stat__value accent">{inGym.length}</div><div className="stat__sub">Live door feed</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Avg. session</div><div className="stat__value">{avgDuration} min</div><div className="stat__sub">Based on check-outs today</div></Tilt>
        <Tilt className="stat"><div className="stat__label">7-day total</div><div className="stat__value">{weekly.reduce((a, b) => a + b.value, 0)}</div><div className="stat__sub">Daily average {Math.round(weekly.reduce((a, b) => a + b.value, 0) / 7)}</div></Tilt>
      </div>

      <div className="attendance-layout">
        <div className="checkin-hero">
          <div className="row-between">
            <span className="badge badge--green"><span className="pulse-dot" /> Door is live</span>
            <Badge tone="gray">Entrance</Badge>
          </div>
          <div className="live-clock">
            {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }).replace(' ', '')}
            <span style={{ fontSize: 15, color: 'var(--muted-2)' }}>
              :{String(now.getSeconds()).padStart(2, '0')}
            </span>
          </div>
          <div className="live-date">{now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <div className="qr-frame">
            <div className="qr-frame__inner">GL</div>
          </div>
          <div className="qr-frame__caption">Members scan this at the door · gym QR</div>
          <button className="btn btn--primary btn--block" onClick={() => setScanOpen(true)}>
            <QrCode /> Simulate a member scan
          </button>
          <div className="row" style={{ justifyContent: 'center', gap: 12, marginTop: 12, fontSize: 9.5, color: 'var(--muted-2)' }}>
            <span className="row" style={{ gap: 4 }}><Fingerprint size={11} /> eSSL K40 online</span>
            <span className="row" style={{ gap: 4 }}><ShieldAlert size={11} /> Expired blocked</span>
          </div>
        </div>

        <div className="panel">
          <div className="panel__head">
            <div className="panel__title">Live today <span className="panel__count">{inGym.length} in gym</span></div>
            <button className="btn btn--ghost btn--sm" onClick={() => setScanOpen(true)}>
              <QrCode /> New check-in
            </button>
          </div>
          <div className="attendance-list" style={{ maxHeight: 520, overflowY: 'auto' }}>
            {todayRecords.map((a) => {
              const m = memberOf(a.memberId)
              return (
                <div className="attendance-row" key={a.id}>
                  <Avatar name={m?.name} size="sm" />
                  <div className="attendance-row__main">
                    <div className="attendance-row__name">{m?.name || 'Deleted member'}</div>
                    <div className="attendance-row__meta">
                      <span>{a.source}</span> · <span>in {fmtTime(a.checkIn)}</span>
                      {a.checkOut && <span>· out {fmtTime(a.checkOut)}</span>}
                    </div>
                  </div>
                  {a.checkOut ? (
                    <Badge tone="gray">Done</Badge>
                  ) : (
                    <>
                      <span className="row" style={{ gap: 4, fontSize: 9.5, color: 'var(--accent)' }}>
                        <span className="pulse-dot" /> training
                      </span>
                      <button className="btn btn--ghost btn--sm" onClick={() => checkOut(a.id)}>
                        <LogOut /> Out
                      </button>
                    </>
                  )}
                </div>
              )
            })}
            {!todayRecords.length && (
              <Empty icon={QrCode} title="No check-ins yet" text="Simulate a scan to see the live feed." action={<button className="btn btn--primary btn--sm" onClick={() => setScanOpen(true)}>Simulate scan</button>} />
            )}
          </div>
        </div>
      </div>

      <div className="dash-grid dash-grid--even mt-3">
        <div className="card">
          <div className="card__head">
            <div>
              <div className="card__title">Last 7 days</div>
              <div className="card__sub">Footfall at the door</div>
            </div>
            <Badge tone="green">{weekly.reduce((a, b) => a + b.value, 0)} visits</Badge>
          </div>
          <div className="card__body">
            <div className="week-bars">
              {weekly.map((w) => (
                <div className="week-bar" key={w.key} title={`${w.label}: ${w.value}`}>
                  <span className="week-bar__value">{w.value}</span>
                  <div className="week-bar__fill" style={{ height: `${Math.max(6, (w.value / maxWeek) * 72)}%` }} />
                  <span className="week-bar__label">{w.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="card card--pad">
          <div className="card__title">Door rules</div>
          <div className="card__sub">What happens when someone scans</div>
          <div className="col mt-2" style={{ gap: 0 }}>
            <div className="detail-row"><span className="detail-row__label"><CheckCircle2 size={13} /> Active member</span><Badge tone="green">Door opens</Badge></div>
            <div className="detail-row"><span className="detail-row__label"><ShieldAlert size={13} /> Expired member</span><Badge tone="red">Blocked</Badge></div>
            <div className="detail-row"><span className="detail-row__label"><ShieldAlert size={13} /> Frozen member</span><Badge tone="amber">Blocked</Badge></div>
            <div className="detail-row"><span className="detail-row__label"><Clock size={13} /> Forgotten checkout</span><span className="tiny dim">Auto after 2h</span></div>
            <div className="detail-row"><span className="detail-row__label"><Fingerprint size={13} /> Fingerprint machine</span><Badge tone="blue">Synced</Badge></div>
          </div>
        </div>
      </div>

      <div className="panel mt-3">
        <div className="panel__head">
          <Tabs
            tabs={[
              { id: 'today', label: 'Today', count: todayRecords.length },
              { id: 'history', label: 'History', count: memberAttendance.length },
            ]}
            value={tab}
            onChange={setTab}
          />
          <span className="tiny dim">Source: QR + fingerprint</span>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Date</th>
                <th>Check-in</th>
                <th>Check-out</th>
                <th>Source</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(tab === 'today' ? todayRecords : history).map((a) => {
                const m = memberOf(a.memberId)
                const duration = a.checkOut ? Math.round((new Date(a.checkOut) - new Date(a.checkIn)) / 60000) : null
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="member-cell">
                        <Avatar name={m?.name} size="sm" />
                        <span className="member-cell__name">{m?.name || 'Deleted member'}</span>
                      </div>
                    </td>
                    <td className="muted">{fmtShortDate(a.date)}</td>
                    <td className="mono" style={{ fontSize: 11 }}>{fmtTime(a.checkIn)}</td>
                    <td className="mono" style={{ fontSize: 11 }}>{a.checkOut ? fmtTime(a.checkOut) : '—'}</td>
                    <td><span className="method">{a.source}</span></td>
                    <td>
                      {a.checkOut ? <Badge tone="gray">{duration} min</Badge> : <Badge tone="green">In gym</Badge>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        title={source === 'Fingerprint' ? 'Fingerprint check-in' : 'Simulate a QR scan'}
        sub={source === 'Fingerprint' ? 'Pick the member who placed a finger on the machine' : 'Choose a member to simulate scanning the gym QR'}
        footer={<button className="btn btn--ghost" onClick={() => setScanOpen(false)}>Close</button>}
      >
        <div className="input-icon mb-2">
          <Search />
          <input
            className="input"
            autoFocus
            placeholder="Search a member by name or phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="col" style={{ gap: 4, maxHeight: 340, overflowY: 'auto' }}>
          {filtered.map((m) => {
            const status = statusOf(m)
            const already = todayRecords.some((a) => a.memberId === m.id)
            return (
              <button
                key={m.id}
                className="row-between"
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: 9,
                  border: '1px solid var(--line)',
                  background: 'rgba(255,255,255,.02)',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
                onClick={() => handleCheckIn(m, source)}
              >
                <span className="row" style={{ gap: 9 }}>
                  <Avatar name={m.name} size="sm" />
                  <span>
                    <span style={{ display: 'block', fontSize: 11.5 }}>{m.name}</span>
                    <span className="tiny dim">{m.phone}</span>
                  </span>
                </span>
                {already ? (
                  <Badge tone="gray">Already in</Badge>
                ) : status === 'expired' ? (
                  <Badge tone="red">Expired</Badge>
                ) : status === 'frozen' ? (
                  <Badge tone="blue">Frozen</Badge>
                ) : (
                  <Badge tone="green">Check in</Badge>
                )}
              </button>
            )
          })}
          {!filtered.length && <div className="tiny dim center" style={{ padding: 20 }}>No members match that search.</div>}
        </div>
        <div className="hint mt-2">
          Demo: this simulates the door scanner. Real QR and fingerprint data flows in from the devices page.
        </div>
      </Modal>
    </div>
  )
}
