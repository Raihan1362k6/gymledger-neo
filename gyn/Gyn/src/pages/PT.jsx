import { useMemo, useState } from 'react'
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  Dumbbell,
  History,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Empty, Field, Modal, PageHead, Tabs, Tilt } from '../components/ui'
import { cx, daysLeft, fmtDate, fmtDateTime, iso, money, statusOf } from '../lib/utils'

const TEMPLATES = [
  { name: 'Strength · 12 sessions', total: 12, price: 8000, duration: '45 min', tag: 'Most popular' },
  { name: 'Fat loss · 12 sessions', total: 12, price: 9000, duration: '45 min', tag: 'Best results' },
  { name: 'Yoga · 8 sessions', total: 8, price: 5200, duration: '60 min', tag: 'Recovery' },
  { name: 'Mobility · 6 sessions', total: 6, price: 3600, duration: '30 min', tag: 'Beginner' },
  { name: 'Couple pack · 10 sessions', total: 10, price: 12000, duration: '50 min', tag: '2 people' },
]

export default function PT() {
  const store = useStore()
  const { ptPackages, ptSessions = [], members, staff, payments, plans, addPtPackage, logSession, deletePtPackage } = store
  const [tab, setTab] = useState('packages')
  const [sellOpen, setSellOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [form, setForm] = useState(null)

  const active = ptPackages.filter((p) => p.used < p.total)
  const sessionsLeft = active.reduce((a, p) => a + (p.total - p.used), 0)
  const low = active.filter((p) => p.total - p.used <= 2)
  const ptRevenue = payments.filter((p) => p.type === 'pt').reduce((a, b) => a + Number(b.amount), 0)
  const trainers = staff.filter((s) => s.role === 'Trainer' || s.role === 'Manager')

  const openSell = (tpl) => {
    setForm({
      memberId: members[0]?.id || '',
      name: tpl?.name || 'Personal training · 8 sessions',
      total: tpl?.total || 8,
      used: 0,
      price: tpl?.price || 5200,
      trainer: trainers[0]?.name || '',
      expiry: iso(new Date(Date.now() + 60 * 86400000)),
    })
    setSellOpen(true)
  }

  const memberName = (id) => members.find((m) => m.id === id)?.name || 'Deleted member'
  const packageName = (id) => ptPackages.find((p) => p.id === id)?.name || 'PT package'

  const byTrainer = useMemo(() => {
    const map = {}
    ptSessions.forEach((s) => {
      map[s.trainer] = (map[s.trainer] || 0) + 1
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1])
  }, [ptSessions])

  return (
    <div>
      <PageHead
        eyebrow="Members & money"
        title="PT & sessions"
        sub="Sell packs, log sessions and never lose track of what's left"
        actions={
          <button className="btn btn--primary" onClick={() => openSell(null)}>
            <Plus /> Sell a pack
          </button>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat">
          <div className="stat__label">Active PT packs</div>
          <div className="stat__value">{active.length}</div>
          <div className="stat__sub">{ptPackages.length} sold in total</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Sessions remaining</div>
          <div className="stat__value">{sessionsLeft}</div>
          <div className="stat__sub">Across all members</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">PT revenue</div>
          <div className="stat__value amount-in">{money(ptRevenue)}</div>
          <div className="stat__sub">All time, from receipts</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Packs running low</div>
          <div className="stat__value">{low.length}</div>
          <div className="stat__sub">2 sessions or fewer left</div>
        </Tilt>
      </div>

      <div className="toolbar">
        <Tabs
          tabs={[
            { id: 'packages', label: 'Packages', count: ptPackages.length, icon: <Dumbbell size={13} /> },
            { id: 'log', label: 'Session log', count: ptSessions.length, icon: <History size={13} /> },
            { id: 'templates', label: 'Templates', icon: <Sparkles size={13} /> },
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="toolbar__spacer" />
        <button className="btn btn--ghost btn--sm" onClick={() => openSell(null)}>
          <Plus /> Sell pack
        </button>
      </div>

      {tab === 'packages' &&
        (ptPackages.length ? (
          <div className="pt-grid">
            {ptPackages.map((p) => {
              const m = members.find((x) => x.id === p.memberId)
              const left = Math.max(0, p.total - p.used)
              const isLow = left <= 2
              return (
                <div className="pt-card" key={p.id}>
                  <div className="pt-card__head">
                    <div className="row" style={{ gap: 9 }}>
                      <Avatar name={m?.name} size="sm" />
                      <div>
                        <div className="pt-card__title">{m?.name || 'Deleted member'}</div>
                        <div className="pt-card__trainer">{p.trainer || 'No trainer'} · {p.name}</div>
                      </div>
                    </div>
                    <span className="pt-card__price">{money(p.price)}</span>
                  </div>
                  <div className="session-dots">
                    {Array.from({ length: p.total }).map((_, i) => (
                      <span key={i} className={cx('session-dot', i < p.used && 'used', isLow && i >= p.used && 'low')} />
                    ))}
                  </div>
                  <div className="pt-card__meta">
                    <span className={cx(isLow && 'amount-out')}>{left} of {p.total} left</span>
                    <span>expires <b>{fmtDate(p.expiry)}</b></span>
                  </div>
                  <div className="pt-card__foot">
                    <button className="btn btn--primary btn--sm" style={{ flex: 1 }} onClick={() => logSession(p.id)} disabled={p.used >= p.total}>
                      <CheckCircle2 /> Log session
                    </button>
                    <button className="icon-btn" title="Delete pack" onClick={() => setConfirmDelete(p)}>
                      <Trash2 />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <Empty icon={Dumbbell} title="No PT packs yet" text="Sell your first personal-training package." action={<button className="btn btn--primary btn--sm" onClick={() => openSell(null)}>Sell a pack</button>} />
        ))}

      {tab === 'log' && (
        <div className="panel">
          <div className="panel__head">
            <div className="panel__title">Recent sessions <span className="panel__count">{ptSessions.length}</span></div>
            <span className="tiny dim">Every log updates the sessions-left counter</span>
          </div>
          {ptSessions.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Package</th>
                    <th>Trainer</th>
                    <th>When</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {ptSessions.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="member-cell">
                          <Avatar name={memberName(s.memberId)} size="sm" />
                          <span className="member-cell__name">{memberName(s.memberId)}</span>
                        </div>
                      </td>
                      <td className="muted">{packageName(s.packageId)}</td>
                      <td><span className="method">{s.trainer}</span></td>
                      <td className="muted">{fmtDateTime(s.date)}</td>
                      <td className="dim">{s.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={History} title="No sessions logged" text="Log a session from any pack to see it here." />
          )}
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid-3">
          {TEMPLATES.map((t) => (
            <div key={t.name} className="card card--pad">
              <div className="row-between">
                <div className="kpi__icon">
                  <Dumbbell />
                </div>
                <Badge tone="gray">{t.tag}</Badge>
              </div>
              <div className="card__title mt-2">{t.name}</div>
              <div className="tiny dim">{t.total} sessions · {t.duration} each</div>
              <div className="row-between" style={{ marginTop: 14 }}>
                <span className="plan-card__price" style={{ margin: 0, fontSize: 22 }}>{money(t.price)}</span>
                <button className="btn btn--outline btn--sm" onClick={() => openSell(t)}>
                  <Plus /> Sell
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="dash-grid dash-grid--even mt-3">
        <div className="card card--pad">
          <div className="row-between">
            <div>
              <div className="card__title">Sessions by trainer</div>
              <div className="card__sub">Logged sessions, all time</div>
            </div>
            <UserCheck size={17} style={{ color: 'var(--accent)' }} />
          </div>
          <div className="col mt-2" style={{ gap: 9 }}>
            {byTrainer.map(([name, count]) => (
              <div key={name}>
                <div className="row-between" style={{ fontSize: 11, marginBottom: 4 }}>
                  <span className="row" style={{ gap: 7 }}>
                    <Avatar name={name} size="sm" /> {name}
                  </span>
                  <span className="mono dim">{count} sessions</span>
                </div>
                <div className="progress"><span style={{ width: `${Math.min(100, (count / Math.max(...byTrainer.map((b) => b[1]))) * 100)}%` }} /></div>
              </div>
            ))}
            {!byTrainer.length && <div className="tiny dim">Log a session to see trainer stats.</div>}
          </div>
        </div>

        <div className="card card--pad">
          <div className="row-between">
            <div>
              <div className="card__title">Low on sessions</div>
              <div className="card__sub">Perfect moment to sell the next pack</div>
            </div>
            <Badge tone="amber">{low.length}</Badge>
          </div>
          <div className="col mt-2" style={{ gap: 8 }}>
            {low.map((p) => (
              <div key={p.id} className="row-between" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)' }}>
                <span className="row" style={{ gap: 7 }}>
                  <Avatar name={memberName(p.memberId)} size="sm" />
                  <span>
                    <span style={{ fontSize: 11, display: 'block' }}>{memberName(p.memberId)}</span>
                    <span className="tiny dim">{p.name}</span>
                  </span>
                </span>
                <button className="btn btn--outline btn--sm" onClick={() => openSell(null)}>Sell next</button>
              </div>
            ))}
            {!low.length && <div className="tiny dim">Everyone has sessions to spare.</div>}
          </div>
        </div>
      </div>

      <Modal
        open={sellOpen}
        onClose={() => setSellOpen(false)}
        title="Sell a PT pack"
        sub="Sessions-left updates automatically when you log a session"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setSellOpen(false)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                if (!form?.memberId || !form.name || !Number(form.total)) {
                  store.toast('Pick a member, name and session count', 'error')
                  return
                }
                addPtPackage({
                  ...form,
                  total: Number(form.total),
                  used: Number(form.used) || 0,
                  price: Number(form.price) || 0,
                })
                store.recordPayment({
                  memberId: form.memberId,
                  amount: Number(form.price) || 0,
                  method: 'UPI',
                  type: 'pt',
                  date: iso(),
                  note: form.name,
                })
                setSellOpen(false)
              }}
            >
              <Dumbbell /> Sell & receipt
            </button>
          </>
        }
      >
        {form && (
          <div className="form-grid">
            <Field label="Member" className="span-2">
              <select className="select" value={form.memberId} onChange={(e) => setForm({ ...form, memberId: e.target.value })}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} · {plans.find((p) => p.id === m.planId)?.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Package name" className="span-2">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Total sessions">
              <input className="input" type="number" min="1" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
            </Field>
            <Field label="Sessions used">
              <input className="input" type="number" min="0" value={form.used} onChange={(e) => setForm({ ...form, used: e.target.value })} />
            </Field>
            <Field label="Price (INR)">
              <input className="input" type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </Field>
            <Field label="Trainer">
              <select className="select" value={form.trainer} onChange={(e) => setForm({ ...form, trainer: e.target.value })}>
                {trainers.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
              </select>
            </Field>
            <Field label="Package expires" className="span-2">
              <input className="input" type="date" value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete PT package?"
        sub="Session history will remain, but the sessions-left counter will be gone."
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                deletePtPackage(confirmDelete.id)
                setConfirmDelete(null)
              }}
            >
              <Trash2 /> Delete pack
            </button>
          </>
        }
      >
        <div className="row-between">
          <span style={{ fontSize: 12 }}>{confirmDelete?.name}</span>
          <span className="mono">{money(confirmDelete?.price || 0)}</span>
        </div>
      </Modal>
    </div>
  )
}
