import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  MapPin,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Progress } from '../components/ui'
import { fmtDate, fmtDateTime, fmtTime, greeting, iso, money } from '../lib/utils'

const TABS = [
  { key: 'home', label: 'Home', icon: LayoutDashboard },
  { key: 'clients', label: 'My clients', icon: Users },
  { key: 'checkin', label: 'Check-in desk', icon: QrCode },
  { key: 'profile', label: 'Profile', icon: User },
]

export default function TrainerPortal() {
  const {
    auth,
    gym,
    staff,
    members,
    ptPackages,
    ptSessions,
    memberAttendance,
    checkIn,
    logSession,
    logout,
  } = useStore()
  const [tab, setTab] = useState('home')
  const [query, setQuery] = useState('')
  const navigate = useNavigate()

  const trainer = useMemo(() => {
    const list = staff || []
    return (
      list.find((s) => s.id === auth?.staffId) ||
      list.find((s) => /trainer/i.test(s.role || '')) ||
      list[0]
    )
  }, [staff, auth])

  const myPacks = ptPackages.filter((p) => trainer && p.trainer === trainer.name)
  const clientIds = [...new Set(myPacks.map((p) => p.memberId))]
  const clients = clientIds
    .map((id) => ({
      member: members.find((m) => m.id === id),
      packs: myPacks.filter((p) => p.memberId === id),
    }))
    .filter((c) => c.member)
  const mySessions = (ptSessions || []).filter((s) => s.trainer === trainer?.name)
  const weekSessions = mySessions.filter((s) => Date.now() - new Date(s.date).getTime() < 7 * 864e5)
  const sessionsLeft = myPacks.reduce((sum, p) => sum + Math.max(0, p.total - p.used), 0)
  const todayCheckins = memberAttendance
    .filter((a) => a.date === iso())
    .sort((a, b) => new Date(b.checkIn) - new Date(a.checkIn))
  const checkedInToday = new Set(todayCheckins.map((a) => a.memberId))
  const q = query.trim().toLowerCase()
  const visibleMembers = members.filter(
    (m) => !q || m.name.toLowerCase().includes(q) || (m.phone || '').includes(q),
  )
  const firstName = (trainer?.name || 'Trainer').split(' ')[0]
  const trainerName = trainer?.name || ''

  const checkInMember = (member) => {
    checkIn(member.id, { source: 'Trainer desk' })
  }

  return (
    <div className="portal">
      <header className="portal__top">
        <span className="portal__brand">
          <span className="portal__brand-mark">GL</span>
          <span>{gym.name}</span>
        </span>
        <span className="row" style={{ gap: 8 }}>
          <span className="portal__role"><Dumbbell size={11} /> Trainer</span>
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

      <nav className="portal__tabs" aria-label="Trainer pages">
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
              <div className="portal__hello">{greeting()}, {firstName}.</div>
              <div className="portal__sub">Your clients and sessions at {gym.name}.</div>
            </div>

            <div className="portal__grid">
              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">My clients</span>
                  <Users size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2">{clients.length}</div>
                <div className="portal__sub">members on your PT packs</div>
              </div>

              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Sessions left</span>
                  <Dumbbell size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2">{sessionsLeft}</div>
                <div className="portal__sub">across {myPacks.length} active packs</div>
              </div>

              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Sessions this week</span>
                  <CalendarDays size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2">{weekSessions.length}</div>
                <div className="portal__sub">logged in the last 7 days</div>
              </div>

              <div className="card card--pad">
                <div className="row-between">
                  <span className="card__title">Check-ins today</span>
                  <QrCode size={15} style={{ color: 'var(--accent)' }} />
                </div>
                <div className="portal__value mt-2">{todayCheckins.length}</div>
                <div className="portal__sub">members in the gym today</div>
                <button className="btn btn--ghost btn--block mt-2" onClick={() => setTab('checkin')}>
                  Open check-in desk
                </button>
              </div>
            </div>

            <div className="card card--pad mt-3">
              <div className="card__title">My clients</div>
              <div className="portal__sub mb-2">Log a session when you finish training a client.</div>
              {clients.map(({ member, packs }) =>
                packs.map((pack) => {
                  const left = Math.max(0, pack.total - pack.used)
                  const done = left === 0
                  return (
                    <div className="portal__row" key={pack.id}>
                      <Avatar name={member.name} size="sm" />
                      <span className="portal__row-main">
                        <span className="portal__row-title">{member.name}</span>
                        <span className="portal__row-sub">
                          {pack.name} · {left} of {pack.total} left · ends {fmtDate(pack.expiry)}
                        </span>
                        <Progress value={pack.used} max={pack.total} className="mt-1" />
                      </span>
                      <button
                        className="btn btn--primary btn--sm"
                        disabled={done}
                        onClick={() => logSession(pack.id)}
                      >
                        {done ? 'Done' : 'Log session'}
                      </button>
                    </div>
                  )
                }),
              )}
              {!clients.length && <div className="portal__sub">No PT clients yet. The gym owner adds PT packs.</div>}
            </div>

            {mySessions.length > 0 && (
              <div className="card card--pad mt-3">
                <div className="card__title">Recent sessions</div>
                {mySessions.slice(0, 6).map((s) => {
                  const m = members.find((x) => x.id === s.memberId)
                  return (
                    <div className="portal__row" key={s.id}>
                      <span className="portal__row-main">
                        <span className="portal__row-title">{m?.name || 'Member'}</span>
                        <span className="portal__row-sub">
                          {fmtDateTime(s.date)}
                          {s.note ? ` · ${s.note}` : ''}
                        </span>
                      </span>
                      <CheckCircle2 size={14} style={{ color: 'var(--accent)' }} />
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {tab === 'clients' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">My clients.</div>
              <div className="portal__sub">Members who train with you, and their packs.</div>
            </div>
            {clients.map(({ member, packs }) => (
              <div className="card card--pad mb-2" key={member.id}>
                <div className="row" style={{ gap: 11 }}>
                  <Avatar name={member.name} size="sm" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="card__title">{member.name}</div>
                    <div className="card__sub">{member.phone}</div>
                  </div>
                  <Badge tone={checkedInToday.has(member.id) ? 'green' : 'gray'}>
                    {checkedInToday.has(member.id) ? 'In gym today' : 'Not in today'}
                  </Badge>
                </div>
                {packs.map((pack) => {
                  const left = Math.max(0, pack.total - pack.used)
                  const done = left === 0
                  return (
                    <div key={pack.id} style={{ marginTop: 12 }}>
                      <div className="row-between wrap" style={{ gap: 8 }}>
                        <div>
                          <div className="portal__row-title">{pack.name}</div>
                          <div className="portal__row-sub">
                            {left} of {pack.total} sessions left · valid to {fmtDate(pack.expiry)}
                          </div>
                        </div>
                        <button
                          className="btn btn--primary btn--sm"
                          disabled={done}
                          onClick={() => logSession(pack.id)}
                        >
                          {done ? 'Pack done' : 'Log session'}
                        </button>
                      </div>
                      <Progress value={pack.used} max={pack.total} className="mt-1" />
                    </div>
                  )
                })}
              </div>
            ))}
            {!clients.length && (
              <div className="card card--pad">
                <div className="card__sub">No PT clients yet. The gym owner adds PT packs to members.</div>
              </div>
            )}
          </>
        )}

        {tab === 'checkin' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">Check-in desk.</div>
              <div className="portal__sub">{todayCheckins.length} members checked in today.</div>
            </div>
            <div className="card card--pad mb-3">
              <div className="input-icon">
                <Search />
                <input
                  className="input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search member by name or phone…"
                />
              </div>
              <div style={{ marginTop: 10 }}>
                {visibleMembers.slice(0, 8).map((m) => {
                  const inToday = checkedInToday.has(m.id)
                  const visit = todayCheckins.find((a) => a.memberId === m.id)
                  return (
                    <div className="portal__row" key={m.id}>
                      <Avatar name={m.name} size="sm" />
                      <span className="portal__row-main">
                        <span className="portal__row-title">{m.name}</span>
                        <span className="portal__row-sub">
                          {m.phone}
                          {visit ? ` · in at ${fmtTime(visit.checkIn)}` : ''}
                        </span>
                      </span>
                      <button
                        className="btn btn--outline btn--sm"
                        disabled={inToday}
                        onClick={() => checkInMember(m)}
                      >
                        {inToday ? 'Checked in' : 'Check in'}
                      </button>
                    </div>
                  )
                })}
                {!visibleMembers.length && <div className="portal__sub mt-2">No member matches that search.</div>}
              </div>
            </div>

            <div className="card card--pad">
              <div className="card__title">Today&apos;s check-ins</div>
              {todayCheckins.map((a) => {
                const m = members.find((x) => x.id === a.memberId)
                return (
                  <div className="portal__row" key={a.id}>
                    <span className="portal__row-main">
                      <span className="portal__row-title">{m?.name || 'Member'}</span>
                      <span className="portal__row-sub">
                        {fmtTime(a.checkIn)} · {a.source}
                      </span>
                    </span>
                    {!a.checkOut ? (
                      <Badge tone="green">In gym</Badge>
                    ) : (
                      <span className="portal__row-sub"><Clock size={11} /> out {fmtTime(a.checkOut)}</span>
                    )}
                  </div>
                )
              })}
              {!todayCheckins.length && <div className="portal__sub mt-2">No check-ins yet today.</div>}
            </div>
          </>
        )}

        {tab === 'profile' && (
          <>
            <div className="portal__hero">
              <div className="portal__hello">Your profile.</div>
              <div className="portal__sub">Trainer details from {gym.name}.</div>
            </div>
            <div className="card card--pad">
              <div className="row" style={{ gap: 12 }}>
                <Avatar name={trainerName} />
                <div>
                  <div className="card__title">{trainerName}</div>
                  <div className="card__sub">{trainer?.role || 'Trainer'} · {trainer?.shift || 'Shift not set'}</div>
                </div>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Account email</span>
                <span>{auth?.email}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Phone</span>
                <span>{trainer?.phone || '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Shift</span>
                <span>{trainer?.shift || '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">Pay type</span>
                <span>
                  {trainer?.salaryType === 'per-session'
                    ? `${money(trainer.salary)} per session`
                    : trainer?.salaryType === 'fixed'
                      ? `${money(trainer.salary)} per month`
                      : trainer?.salaryType || '—'}
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-row__label">PT commission</span>
                <span>{trainer?.commission || 0}%</span>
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
    </div>
  )
}
