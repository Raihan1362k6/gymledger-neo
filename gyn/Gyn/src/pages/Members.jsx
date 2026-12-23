import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Cake,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Download,
  Dumbbell,
  IdCard,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Snowflake,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import {
  Avatar,
  Badge,
  Drawer,
  Empty,
  Field,
  MemberStatus,
  Modal,
  PageHead,
  Progress,
  Tabs,
  Tilt,
} from '../components/ui'
import PaymentForm from '../components/PaymentForm'
import { ReceiptModal } from '../components/Receipt'
import {
  addDays,
  addMonths,
  cx,
  daysBetween,
  daysLeft,
  downloadFile,
  fmtDate,
  fmtShortDate,
  iso,
  money,
  parseCSV,
  statusOf,
  toCSV,
} from '../lib/utils'

function MemberForm({ open, onClose, member }) {
  const { plans, addMember, updateMember, toast } = useStore()
  const editing = Boolean(member)
  const [form, setForm] = useState({})
  const [expiry, setExpiry] = useState('')

  useEffect(() => {
    if (!open) return
    const base = member || {
      name: '',
      phone: '',
      email: '',
      planId: plans[0]?.id || '',
      startDate: iso(),
      dues: 0,
      notes: '',
      gender: 'other',
      dob: '',
      address: '',
      emergency: '',
    }
    setForm(base)
    setExpiry(member?.expiry || addMonths(plans.find((p) => p.id === base.planId)?.months || 1, new Date()))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, member?.id])

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const recomputeExpiry = (planId, startDate) => {
    const plan = plans.find((p) => p.id === planId)
    setExpiry(addMonths(plan?.months || 1, new Date(`${startDate}T00:00:00`)))
  }

  const save = () => {
    if (!form.name?.trim()) {
      toast('Add the member’s name first', 'error')
      return
    }
    if (editing) {
      updateMember(member.id, { ...form, expiry })
      toast('Member details updated')
    } else {
      addMember({ ...form, expiry })
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit member' : 'Add a member'}
      sub={editing ? member.name : 'Takes less than a minute · membership starts today'}
      size="wide"
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" onClick={save}>
            {editing ? <CheckCircle2 /> : <UserPlus />} {editing ? 'Save changes' : 'Add member'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Full name">
          <input className="input" value={form.name || ''} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Rohan Mehta" />
        </Field>
        <Field label="Phone">
          <input className="input" value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98xxx xxxxx" />
        </Field>
        <Field label="Email (optional)">
          <input className="input" type="email" value={form.email || ''} onChange={(e) => set('email', e.target.value)} placeholder="member@email.com" />
        </Field>
        <Field label="Date of birth (optional)">
          <input className="input" type="date" value={form.dob || ''} onChange={(e) => set('dob', e.target.value)} />
        </Field>
        <Field label="Plan">
          <select
            className="select"
            value={form.planId || ''}
            onChange={(e) => {
              set('planId', e.target.value)
              recomputeExpiry(e.target.value, form.startDate || iso())
            }}
          >
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {money(p.price)} · {p.months} mo
              </option>
            ))}
          </select>
        </Field>
        <Field label="Membership start">
          <input
            className="input"
            type="date"
            value={form.startDate || iso()}
            onChange={(e) => {
              set('startDate', e.target.value)
              recomputeExpiry(form.planId, e.target.value)
            }}
          />
        </Field>
        <Field label="Expiry date" hint="Auto-calculated from the plan — change it if needed">
          <input className="input" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
        </Field>
        <Field label="Opening dues">
          <input className="input" type="number" min="0" value={form.dues || 0} onChange={(e) => set('dues', e.target.value)} />
        </Field>
        <Field label="Gender">
          <select className="select" value={form.gender || 'other'} onChange={(e) => set('gender', e.target.value)}>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Prefer not to say</option>
          </select>
        </Field>
        <Field label="Emergency contact">
          <input className="input" value={form.emergency || ''} onChange={(e) => set('emergency', e.target.value)} placeholder="+91…" />
        </Field>
        <Field label="Address" className="span-2">
          <input className="input" value={form.address || ''} onChange={(e) => set('address', e.target.value)} placeholder="Area, city" />
        </Field>
        <Field label="Notes" className="span-2">
          <textarea className="textarea" value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} placeholder="Injuries, preferences, anything the front desk should know" />
        </Field>
      </div>
    </Modal>
  )
}

export default function Members() {
  const store = useStore()
  const { members, plans, payments, ptPackages, freezeMember, deleteMember, sendTemplate, logSession, metrics } = store
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [planFilter, setPlanFilter] = useState('all')
  const [sort, setSort] = useState('expiry')
  const [editMember, setEditMember] = useState(null)
  const [payment, setPayment] = useState(null)
  const [receipt, setReceipt] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [importText, setImportText] = useState('')

  const tab = searchParams.get('tab') || 'all'
  const filter = searchParams.get('filter') || 'all'
  const selectedId = searchParams.get('member')
  const newOpen = searchParams.get('new') === '1'
  const importOpen = searchParams.get('import') === '1'
  const selected = members.find((m) => m.id === selectedId) || null

  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value === null || value === undefined || value === '' || value === 'all') next.delete(key)
    else next.set(key, value)
    setSearchParams(next)
  }

  const visible = useMemo(() => {
    let list = members
    if (tab === 'expiries') {
      list = list.filter((m) => statusOf(m) !== 'frozen' && daysLeft(m.expiry) <= 30)
    }
    if (filter === 'active') list = list.filter((m) => statusOf(m) === 'active')
    if (filter === 'expiring') list = list.filter((m) => statusOf(m) === 'active' && daysLeft(m.expiry) >= 0 && daysLeft(m.expiry) <= 7)
    if (filter === 'expired') list = list.filter((m) => statusOf(m) === 'expired')
    if (filter === 'dues') list = list.filter((m) => Number(m.dues) > 0)
    if (filter === 'frozen') list = list.filter((m) => statusOf(m) === 'frozen')
    if (planFilter !== 'all') list = list.filter((m) => m.planId === planFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((m) => m.name.toLowerCase().includes(q) || m.phone.includes(q) || m.email?.toLowerCase().includes(q))
    }
    return [...list].sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name)
      if (sort === 'dues') return Number(b.dues) - Number(a.dues)
      if (sort === 'joined') return new Date(b.joinDate) - new Date(a.joinDate)
      return new Date(a.expiry) - new Date(b.expiry)
    })
  }, [members, tab, filter, planFilter, search, sort])

  const counts = {
    all: members.length,
    active: members.filter((m) => statusOf(m) === 'active').length,
    expiring: members.filter((m) => statusOf(m) === 'active' && daysLeft(m.expiry) >= 0 && daysLeft(m.expiry) <= 7).length,
    expired: members.filter((m) => statusOf(m) === 'expired').length,
    dues: members.filter((m) => Number(m.dues) > 0).length,
    frozen: members.filter((m) => statusOf(m) === 'frozen').length,
  }

  const exportCsv = () => {
    const rows = visible.map((m) => [
      m.name,
      m.phone,
      m.email,
      plans.find((p) => p.id === m.planId)?.name,
      fmtDate(m.startDate),
      fmtDate(m.expiry),
      m.dues,
      statusOf(m),
    ])
    downloadFile(
      `members-${iso()}.csv`,
      toCSV(rows, ['Name', 'Phone', 'Email', 'Plan', 'Start', 'Expiry', 'Dues', 'Status']),
      'text/csv;charset=utf-8',
    )
    store.toast(`${rows.length} members exported`)
  }

  const runImport = () => {
    const rows = parseCSV(importText)
    if (rows.length < 2) {
      store.toast('Paste a CSV with a header row and at least one member', 'error')
      return
    }
    const headers = rows[0].map((h) => h.toLowerCase().replace(/\s+/g, ''))
    const data = rows.slice(1).map((r) => {
      const obj = {}
      headers.forEach((h, i) => {
        obj[h] = r[i]
      })
      return obj
    })
    const clean = data.filter((r) => r.name)
    if (!clean.length) {
      store.toast('No rows with a name column found', 'error')
      return
    }
    store.bulkAddMembers(clean)
    setParam('import', null)
    setImportText('')
  }

  const timeline = selected
    ? payments.filter((p) => p.memberId === selected.id).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6)
    : []
  const memberPacks = selected ? ptPackages.filter((p) => p.memberId === selected.id) : []
  const lastCheckin = selected ? metrics.checkinsByMember[selected.id] : null
  const memberPlan = selected ? plans.find((p) => p.id === selected.planId) : null
  const totalDays = selected ? Math.max(1, daysBetween(selected.startDate, selected.expiry)) : 1
  const elapsed = selected ? Math.max(0, daysBetween(selected.startDate, new Date())) : 0
  const left = selected ? daysLeft(selected.expiry) : 0

  return (
    <div>
      <PageHead
        eyebrow="Members & money"
        title="Members"
        sub={`${store.metrics.activeCount} active · ${counts.expiring} expiring soon · ${money(store.metrics.duesTotal)} in dues`}
        actions={
          <>
            <button className="btn btn--ghost" onClick={() => setParam('import', '1')}>
              <Upload /> Import
            </button>
            <button className="btn btn--ghost" onClick={exportCsv}>
              <Download /> Export
            </button>
            <button className="btn btn--primary" onClick={() => setParam('new', '1')} data-cursor-label="Add member">
              <Plus /> Add member
            </button>
          </>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat"><div className="stat__label">Active members</div><div className="stat__value">{counts.active}</div><div className="stat__sub">{store.metrics.newThisMonth} new this month</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Expiring in 7 days</div><div className="stat__value">{counts.expiring}</div><div className="stat__sub">Send a WhatsApp nudge</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Expired</div><div className="stat__value">{counts.expired}</div><div className="stat__sub">Win them back</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Outstanding dues</div><div className="stat__value">{money(store.metrics.duesTotal)}</div><div className="stat__sub">{counts.dues} members owe</div></Tilt>
      </div>

      <div className="toolbar">
        <div className="tabs">
          <button className={cx('tab', tab === 'all' && 'active')} onClick={() => { setParam('tab', null); setParam('filter', null) }}>
            All members <span className="count">{counts.all}</span>
          </button>
          <button className={cx('tab', tab === 'expiries' && 'active')} onClick={() => setParam('tab', 'expiries')}>
            Expiries <span className="count">{members.filter((m) => daysLeft(m.expiry) <= 30).length}</span>
          </button>
        </div>
        <div className="toolbar__spacer" />
        <div className="input-icon toolbar__search">
          <Search />
          <input className="input" placeholder="Search name, phone or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 160 }} value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="all">All plans</option>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select className="select" style={{ width: 140 }} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="expiry">Expiry first</option>
          <option value="name">Name A–Z</option>
          <option value="dues">Highest dues</option>
          <option value="joined">Newest</option>
        </select>
      </div>

      <div className="filter-chips mb-2">
        {[
          ['all', 'All'],
          ['active', 'Active'],
          ['expiring', 'Expiring'],
          ['expired', 'Expired'],
          ['dues', 'Has dues'],
          ['frozen', 'Frozen'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={cx('chip', filter === key && 'active')}
            onClick={() => setParam('filter', key === 'all' ? null : key)}
          >
            {label} <span className="num">{counts[key] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="panel">
        <div className="panel__head">
          <div className="panel__title">
            {tab === 'expiries' ? 'Expiring memberships' : 'Member directory'}
            <span className="panel__count">{visible.length} shown</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <span className="tiny dim">Click a row to open the profile</span>
          </div>
        </div>
        {visible.length ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Plan</th>
                  <th>Expiry</th>
                  <th className="num">Dues</th>
                  <th>Status</th>
                  <th>Last seen</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((m) => {
                  const last = metrics.checkinsByMember[m.id]
                  return (
                    <tr key={m.id} className="clickable" onClick={() => setParam('member', m.id)}>
                      <td>
                        <div className="member-cell">
                          <Avatar name={m.name} />
                          <div style={{ minWidth: 0 }}>
                            <div className="member-cell__name">{m.name}</div>
                            <div className="member-cell__meta">{m.phone}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="method">{plans.find((p) => p.id === m.planId)?.name}</span>
                      </td>
                      <td>
                        <div style={{ fontSize: 11.5 }}>{fmtShortDate(m.expiry)}</div>
                        <div className="tiny dim">
                          {statusOf(m) === 'expired' ? `${Math.abs(leftOf(m))}d ago` : `${leftOf(m)} days left`}
                        </div>
                      </td>
                      <td className={cx('num', Number(m.dues) > 0 ? 'amount-out' : 'dim')}>
                        {Number(m.dues) > 0 ? money(m.dues) : '—'}
                      </td>
                      <td><MemberStatus member={m} /></td>
                      <td className="muted">{last ? fmtShortDate(last) : '—'}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="icon-btn"
                            title="Record payment"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPayment({ memberId: m.id, renew: statusOf(m) === 'expired', amount: m.dues || null })
                            }}
                          >
                            <Wallet />
                          </button>
                          <button
                            className="icon-btn"
                            title="Send WhatsApp reminder"
                            onClick={(e) => {
                              e.stopPropagation()
                              sendTemplate(Number(m.dues) > 0 ? 'dues' : 'expiry', m.id)
                            }}
                          >
                            <MessageCircle />
                          </button>
                          <button className="icon-btn" title="Open profile" onClick={(e) => { e.stopPropagation(); setParam('member', m.id) }}>
                            <ArrowUpRight />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            icon={Users}
            title="No members match these filters"
            text="Try clearing the search or switching filters."
            action={
              <button className="btn btn--primary btn--sm" onClick={() => { setSearch(''); setPlanFilter('all'); setSearchParams({}) }}>
                Clear filters
              </button>
            }
          />
        )}
      </div>

      <MemberForm
        open={newOpen}
        onClose={() => setParam('new', null)}
        member={null}
      />
      <MemberForm
        open={Boolean(editMember)}
        onClose={() => setEditMember(null)}
        member={editMember}
      />

      <PaymentForm
        open={Boolean(payment)}
        presetMemberId={payment?.memberId || ''}
        defaultRenew={Boolean(payment?.renew)}
        defaultAmount={payment?.amount ?? null}
        onClose={() => setPayment(null)}
      />

      <Modal
        open={importOpen}
        onClose={() => setParam('import', null)}
        title="Import members from CSV"
        sub="Paste rows exported from Excel or Google Sheets. Nothing is saved until you import."
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => { setParam('import', null); setImportText('') }}>Cancel</button>
            <button className="btn btn--primary" onClick={runImport} disabled={!importText.trim()}>
              <Upload /> Import members
            </button>
          </>
        }
      >
        <div className="row-between mb-2">
          <span className="tiny dim">Columns: name, phone, plan, expiry, dues</span>
          <button
            className="btn btn--ghost btn--sm"
            onClick={() =>
              downloadFile(
                'members-template.csv',
                'name,phone,plan,expiry,dues\nAarav Shah,9876543210,Monthly,2027-01-15,0\n',
                'text/csv;charset=utf-8',
              )
            }
          >
            <Download /> Sample CSV
          </button>
        </div>
        <textarea
          className="textarea"
          style={{ minHeight: 190, fontFamily: 'var(--font-mono)', fontSize: 11 }}
          placeholder={'name,phone,plan,expiry,dues\nAarav Shah,9876543210,Monthly,2027-01-15,0\nSara Khan,9812345678,Quarterly,2027-03-01,1200'}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
        />
        {importText.trim() && (
          <div className="hint mt-2">
            {Math.max(0, parseCSV(importText).length - 1)} member row(s) detected. Plans are matched by name; unknown plans use Monthly.
          </div>
        )}
      </Modal>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setParam('member', null)}
        title="Member profile"
        sub={selected ? `${selected.name} · joined ${fmtDate(selected.joinDate)}` : ''}
        footer={
          selected && (
            <>
              <button className="btn btn--ghost" style={{ flex: 1 }} onClick={() => setEditMember(selected)}>
                <Pencil /> Edit
              </button>
              <button className="btn btn--danger" onClick={() => setConfirmDelete(selected)}>
                <Trash2 /> Delete
              </button>
            </>
          )
        }
      >
        {selected && (
          <>
            <div className="member-profile">
              <Avatar name={selected.name} size="xl" />
              <div className="member-profile__info">
                <div className="member-profile__name">{selected.name}</div>
                <div className="member-profile__sub">
                  {selected.phone} · {selected.email || 'no email'}
                </div>
                <div className="row wrap" style={{ marginTop: 7, gap: 5 }}>
                  <MemberStatus member={selected} />
                  {Number(selected.dues) > 0 && <Badge tone="red">{money(selected.dues)} due</Badge>}
                  {selected.status === 'frozen' && <Badge tone="blue">Frozen</Badge>}
                </div>
              </div>
            </div>

            <div className="profile-stats">
              <div className="profile-stat">
                <div className="profile-stat__label">Plan</div>
                <div className="profile-stat__value">{memberPlan?.name || '—'}</div>
              </div>
              <div className="profile-stat">
                <div className="profile-stat__label">{left < 0 ? 'Expired' : 'Days left'}</div>
                <div className="profile-stat__value" style={{ color: left < 0 ? 'var(--red)' : left <= 7 ? 'var(--amber)' : 'var(--accent)' }}>
                  {left < 0 ? `${Math.abs(left)}d ago` : left}
                </div>
              </div>
              <div className="profile-stat">
                <div className="profile-stat__label">Lifetime paid</div>
                <div className="profile-stat__value">{money(payments.filter((p) => p.memberId === selected.id).reduce((a, b) => a + b.amount, 0))}</div>
              </div>
            </div>

            <div className="membership-meter">
              <div className="membership-meter__top">
                <span>{fmtShortDate(selected.startDate)} → {fmtShortDate(selected.expiry)}</span>
                <b>{Math.min(100, Math.max(0, Math.round((elapsed / totalDays) * 100)))}%</b>
              </div>
              <Progress value={Math.min(elapsed, totalDays)} max={totalDays} />
              <div className="tiny dim" style={{ marginTop: 6 }}>
                {selected.status === 'frozen' ? 'Membership frozen — expiry will move forward when unfrozen.' : lastCheckin ? `Last check-in ${fmtDate(lastCheckin)}` : 'No check-ins yet'}
              </div>
            </div>

            <div className="profile-actions">
              <button className="btn btn--primary" onClick={() => setPayment({ memberId: selected.id, renew: true })}>
                <RefreshCw /> Renew plan
              </button>
              <button
                className={cx('btn', Number(selected.dues) > 0 ? 'btn--outline' : 'btn--ghost')}
                onClick={() => setPayment({ memberId: selected.id, renew: false, amount: selected.dues || null })}
              >
                <Wallet /> {Number(selected.dues) > 0 ? 'Collect dues' : 'Record payment'}
              </button>
              <button className="btn btn--ghost" onClick={() => sendTemplate(Number(selected.dues) > 0 ? 'dues' : 'expiry', selected.id)}>
                <MessageCircle /> WhatsApp
              </button>
              <button className="btn btn--ghost" onClick={() => freezeMember(selected.id)}>
                <Snowflake /> {selected.status === 'frozen' ? 'Unfreeze' : 'Freeze'}
              </button>
            </div>

            <div className="section-head">
              <div className="section-title"><IdCard /> Details</div>
            </div>
            <div>
              <div className="detail-row"><span className="detail-row__label"><Phone /> Phone</span><span className="detail-row__value">{selected.phone || '—'}</span></div>
              <div className="detail-row"><span className="detail-row__label"><Mail /> Email</span><span className="detail-row__value">{selected.email || '—'}</span></div>
              <div className="detail-row"><span className="detail-row__label"><Calendar /> Expiry</span><span className="detail-row__value">{fmtDate(selected.expiry)}</span></div>
              <div className="detail-row"><span className="detail-row__label"><Cake /> Birthday</span><span className="detail-row__value">{selected.dob ? fmtDate(selected.dob, { year: false }) : '—'}</span></div>
              <div className="detail-row"><span className="detail-row__label"><MapPin /> Address</span><span className="detail-row__value">{selected.address || '—'}</span></div>
              <div className="detail-row"><span className="detail-row__label"><AlertTriangle /> Emergency</span><span className="detail-row__value">{selected.emergency || '—'}</span></div>
              {selected.notes && <div className="detail-row"><span className="detail-row__label"><MessageCircle /> Notes</span><span className="detail-row__value" style={{ maxWidth: 210 }}>{selected.notes}</span></div>}
            </div>

            <div className="section-head">
              <div className="section-title"><Dumbbell /> PT packages</div>
              <button className="btn btn--ghost btn--sm" onClick={() => store.toast('Open PT & Sessions to sell a pack')}>Sell pack</button>
            </div>
            {memberPacks.length ? (
              <div className="col" style={{ gap: 8 }}>
                {memberPacks.map((p) => (
                  <div key={p.id} className="card card--flat" style={{ padding: 11 }}>
                    <div className="row-between">
                      <div>
                        <div style={{ fontSize: 11.5, fontWeight: 550 }}>{p.name}</div>
                        <div className="tiny dim">{p.trainer} · expires {fmtShortDate(p.expiry)}</div>
                      </div>
                      <button className="btn btn--outline btn--sm" onClick={() => logSession(p.id)} disabled={p.used >= p.total}>
                        Log session
                      </button>
                    </div>
                    <div className="row-between" style={{ marginTop: 8 }}>
                      <div className="session-dots" style={{ margin: 0 }}>
                        {Array.from({ length: p.total }).map((_, i) => (
                          <span key={i} className={cx('session-dot', i < p.used && 'used')} />
                        ))}
                      </div>
                      <span className="tiny mono dim">{p.used}/{p.total}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="tiny dim">No PT packs. Sell one from PT & Sessions.</div>
            )}

            <div className="section-head">
              <div className="section-title"><Wallet /> Payment history</div>
              <button className="btn btn--ghost btn--sm" onClick={() => setPayment({ memberId: selected.id })}>
                <Plus /> Add
              </button>
            </div>
            {timeline.length ? (
              <div className="timeline">
                {timeline.map((p) => (
                  <button
                    key={p.id}
                    className="timeline__item timeline__item--accent"
                    style={{ background: 'none', borderTop: 0, borderRight: 0, borderBottom: 0, textAlign: 'left', cursor: 'pointer', width: '100%' }}
                    onClick={() => setReceipt(p)}
                  >
                    <div className="row-between">
                      <span className="timeline__title">{p.type === 'pt' ? 'PT package' : p.type === 'addon' ? 'Add-on' : 'Membership'} · {p.method}</span>
                      <span className="timeline__amount">+{money(p.amount)}</span>
                    </div>
                    <div className="timeline__meta">{fmtDate(p.date)} · {p.receiptNo} · tap for receipt</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="tiny dim">No payments recorded yet.</div>
            )}
          </>
        )}
      </Drawer>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete member?"
        sub="This removes attendance and PT packs too. Payments stay in your books for accounting."
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                deleteMember(confirmDelete.id)
                setConfirmDelete(null)
                setParam('member', null)
              }}
            >
              <Trash2 /> Delete member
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

      {receipt && <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />}
    </div>
  )
}

function leftOf(m) {
  return daysLeft(m.expiry)
}
