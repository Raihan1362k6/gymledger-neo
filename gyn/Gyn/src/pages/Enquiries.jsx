import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Empty, Field, Modal, PageHead, Tilt } from '../components/ui'
import { cx, fmtShortDate, iso, money } from '../lib/utils'

const STATUS_TONES = { new: 'blue', contacted: 'amber', trial: 'purple', converted: 'green', lost: 'red' }
const STATUS_LABELS = { new: 'New', contacted: 'Contacted', trial: 'Trial', converted: 'Converted', lost: 'Lost' }

export default function Enquiries() {
  const store = useStore()
  const { enquiries, plans, addEnquiry, updateEnquiry, deleteEnquiry, convertEnquiry } = store
  const [searchParams, setSearchParams] = useSearchParams()
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null)
  const [converting, setConverting] = useState(null)
  const [convertPlan, setConvertPlan] = useState(plans[0]?.id || '')
  const [confirmDelete, setConfirmDelete] = useState(null)

  const newOpen = searchParams.get('new') === '1'
  const setNew = (v) => {
    const next = new URLSearchParams(searchParams)
    if (v) next.set('new', '1')
    else next.delete('new')
    setSearchParams(next)
  }

  const counts = useMemo(() => {
    const c = { all: enquiries.length, new: 0, contacted: 0, trial: 0, converted: 0, lost: 0 }
    enquiries.forEach((q) => {
      c[q.status] = (c[q.status] || 0) + 1
    })
    return c
  }, [enquiries])

  const visible = useMemo(() => {
    let list = enquiries
    if (filter !== 'all') list = list.filter((q) => q.status === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((e) => e.name.toLowerCase().includes(q) || e.phone.includes(q) || e.source?.toLowerCase().includes(q))
    }
    return [...list].sort((a, b) => new Date(a.followUp || 0) - new Date(b.followUp || 0))
  }, [enquiries, filter, search])

  const openNew = () => setEditing({
    name: '',
    phone: '',
    interest: plans[0]?.name || 'Monthly',
    source: 'Walk-in',
    followUp: iso(new Date(Date.now() + 2 * 86400000)),
    status: 'new',
    note: '',
  })

  const overdue = (date) => date && new Date(date) < new Date(iso())
  const todayFollowups = enquiries.filter((q) => q.followUp === iso() && q.status !== 'converted' && q.status !== 'lost')

  return (
    <div>
      <PageHead
        eyebrow="Operations"
        title="Enquiries"
        sub="Every walk-in, trial and follow-up — converted into members"
        actions={
          <button className="btn btn--primary" onClick={openNew}>
            <Plus /> New enquiry
          </button>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat"><div className="stat__label">Open pipeline</div><div className="stat__value">{counts.new + counts.contacted + counts.trial}</div><div className="stat__sub">{counts.new} new this week</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Follow-ups today</div><div className="stat__value">{todayFollowups.length}</div><div className="stat__sub">A quick call wins them</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Trials running</div><div className="stat__value">{counts.trial}</div><div className="stat__sub">Convert after the session</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Converted</div><div className="stat__value">{counts.converted}</div><div className="stat__sub">{counts.lost} lost this month</div></Tilt>
      </div>

      <div className="toolbar">
        <div className="input-icon toolbar__search">
          <Search />
          <input className="input" placeholder="Search name, phone or source…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="toolbar__spacer" />
        <div className="filter-chips">
          {[
            ['all', 'All'],
            ['new', 'New'],
            ['contacted', 'Contacted'],
            ['trial', 'Trial'],
            ['converted', 'Converted'],
            ['lost', 'Lost'],
          ].map(([key, label]) => (
            <button key={key} className={cx('chip', filter === key && 'active')} onClick={() => setFilter(key)}>
              {label} <span className="num">{counts[key] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length ? (
        <div className="panel">
          <div className="panel__head">
            <div className="panel__title">Enquiry pipeline <span className="panel__count">{visible.length} leads</span></div>
            <span className="tiny dim">Follow-up dates are sorted oldest first</span>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Interested in</th>
                  <th>Source</th>
                  <th>Follow-up</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((q) => (
                  <tr key={q.id}>
                    <td>
                      <div className="member-cell">
                        <Avatar name={q.name} size="sm" />
                        <div>
                          <div className="member-cell__name">{q.name}</div>
                          <div className="member-cell__meta">{q.note || 'No notes'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: 11 }}>{q.phone}</td>
                    <td><span className="method">{q.interest}</span></td>
                    <td className="muted">{q.source}</td>
                    <td>
                      <span className={cx('row', 'nowrap')} style={{ fontSize: 11, gap: 5, color: overdue(q.followUp) && q.status !== 'converted' && q.status !== 'lost' ? 'var(--red)' : 'var(--muted)' }}>
                        <CalendarClock size={12} /> {q.followUp ? fmtShortDate(q.followUp) : '—'}
                        {overdue(q.followUp) && q.status !== 'converted' && q.status !== 'lost' && <span className="tiny">overdue</span>}
                      </span>
                    </td>
                    <td><Badge tone={STATUS_TONES[q.status]}>{STATUS_LABELS[q.status]}</Badge></td>
                    <td>
                      <div className="row-actions">
                        {q.status !== 'converted' && q.status !== 'lost' && (
                          <button
                            className="icon-btn"
                            title="Mark contact made"
                            onClick={() => updateEnquiry(q.id, { status: q.status === 'new' ? 'contacted' : 'trial' })}
                          >
                            <Phone />
                          </button>
                        )}
                        {q.status !== 'converted' && (
                          <button
                            className="icon-btn"
                            title="Convert to member"
                            onClick={() => {
                              setConverting(q)
                              setConvertPlan(plans[0]?.id || '')
                            }}
                          >
                            <UserPlus />
                          </button>
                        )}
                        <button className="icon-btn" title="Edit" onClick={() => setEditing(q)}>
                          <ArrowRight />
                        </button>
                        <button className="icon-btn" title="Delete" onClick={() => setConfirmDelete(q)}>
                          <Trash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <Empty icon={UserPlus} title="No enquiries here" text="Log a walk-in or lead to start the pipeline." action={<button className="btn btn--primary btn--sm" onClick={openNew}>New enquiry</button>} />
      )}

      <div className="grid-3 mt-3">
        <div className="card card--pad">
          <div className="row-between">
            <div><div className="card__title">Today's calls</div><div className="card__sub">{todayFollowups.length} follow-ups due today</div></div>
            <CalendarDays size={17} style={{ color: 'var(--accent)' }} />
          </div>
          <div className="col mt-2" style={{ gap: 6 }}>
            {todayFollowups.map((q) => (
              <div key={q.id} className="row-between" style={{ fontSize: 11, padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                <span className="row" style={{ gap: 6 }}><Avatar name={q.name} size="sm" /> {q.name}</span>
                <a className="btn btn--ghost btn--sm" href={`tel:${q.phone.replace(/\s/g, '')}`}><Phone /> Call</a>
              </div>
            ))}
            {!todayFollowups.length && <div className="tiny dim">No calls scheduled. Enjoy the quiet.</div>}
          </div>
        </div>

        <div className="card card--pad">
          <div className="card__title">Sources</div>
          <div className="card__sub">Where leads come from</div>
          <div className="col mt-2" style={{ gap: 9 }}>
            {Object.entries(
              enquiries.reduce((acc, q) => {
                acc[q.source] = (acc[q.source] || 0) + 1
                return acc
              }, {}),
            ).map(([source, count]) => (
              <div key={source}>
                <div className="row-between" style={{ fontSize: 10.5, marginBottom: 4 }}><span>{source}</span><span className="mono dim">{count}</span></div>
                <div className="progress"><span style={{ width: `${(count / Math.max(enquiries.length, 1)) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="card ai-teaser">
          <span className="ai-teaser__badge"><MessageCircle /> WhatsApp follow-up</span>
          <div className="ai-teaser__title">Turn trials into members</div>
          <div className="ai-teaser__text">
            Send a warm follow-up after the trial session. Members who get a message within 24 hours convert twice as often.
          </div>
          <button
            className="btn btn--outline btn--sm mt-2"
            onClick={() => store.toast('Follow-up template queued in WhatsApp — open Messages to send', 'info')}
          >
            Queue follow-up <ArrowRight />
          </button>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit enquiry' : 'New enquiry'}
        sub="Note the lead now, convert them when they are ready"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                if (!editing.name?.trim() || !editing.phone?.trim()) {
                  store.toast('Name and phone are required', 'error')
                  return
                }
                if (editing.id) updateEnquiry(editing.id, editing)
                else addEnquiry(editing)
                setEditing(null)
                setNew(false)
              }}
            >
              <UserPlus /> {editing?.id ? 'Save changes' : 'Add enquiry'}
            </button>
          </>
        }
      >
        {editing && (
          <div className="form-grid">
            <Field label="Name">
              <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Full name" />
            </Field>
            <Field label="Phone">
              <input className="input" value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} placeholder="+91…" />
            </Field>
            <Field label="Interested in">
              <select className="select" value={editing.interest} onChange={(e) => setEditing({ ...editing, interest: e.target.value })}>
                {plans.map((p) => <option key={p.id} value={p.name}>{p.name} · {money(p.price)}</option>)}
                <option value="PT package">PT package</option>
              </select>
            </Field>
            <Field label="Source">
              <select className="select" value={editing.source} onChange={(e) => setEditing({ ...editing, source: e.target.value })}>
                {['Walk-in', 'Instagram', 'Google', 'Referral', 'WhatsApp', 'Facebook', 'Other'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Follow-up date">
              <input className="input" type="date" value={editing.followUp || ''} onChange={(e) => setEditing({ ...editing, followUp: e.target.value })} />
            </Field>
            <Field label="Status">
              <select className="select" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label="Notes" className="span-2">
              <textarea className="textarea" value={editing.note || ''} onChange={(e) => setEditing({ ...editing, note: e.target.value })} placeholder="What did they ask for?" />
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(converting)}
        onClose={() => setConverting(null)}
        title="Convert to member"
        sub={`${converting?.name || 'This lead'} · choose a plan to start the membership`}
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConverting(null)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                convertEnquiry(converting.id, convertPlan)
                setConverting(null)
                setFilter('converted')
              }}
            >
              <CheckCircle2 /> Convert & add member
            </button>
          </>
        }
      >
        <Field label="Membership plan">
          <select className="select" value={convertPlan} onChange={(e) => setConvertPlan(e.target.value)}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>{p.name} · {money(p.price)} · {p.months} months</option>
            ))}
          </select>
        </Field>
        <div className="hint mt-2">
          The membership starts today. The plan price is added to their dues so you can collect it with a receipt.
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete enquiry?"
        sub="This removes the lead from your pipeline."
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                deleteEnquiry(confirmDelete.id)
                setConfirmDelete(null)
              }}
            >
              <Trash2 /> Delete
            </button>
          </>
        }
      >
        <div className="row" style={{ gap: 10 }}>
          <Avatar name={confirmDelete?.name} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>{confirmDelete?.name}</div>
            <div className="tiny dim">{confirmDelete?.phone}</div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
