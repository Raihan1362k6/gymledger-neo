import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  CalendarDays,
  Clock,
  Download,
  Fingerprint,
  Pencil,
  Plus,
  Printer,
  Trash2,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Empty, Field, Modal, PageHead, Tabs, Tilt } from '../components/ui'
import { cx, downloadFile, fmtDate, fmtShortDate, fmtTime, iso, money, toCSV } from '../lib/utils'

const ROLES = ['Manager', 'Trainer', 'Receptionist', 'Cleaner', 'Nutritionist']

export default function Staff() {
  const store = useStore()
  const { staff, staffAttendance, ptPackages, saveStaff, deleteStaff, markPayrollPaid, staffCheckIn, staffCheckOut } = store
  const [searchParams, setSearchParams] = useSearchParams()
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const tab = searchParams.get('tab') || 'team'
  const setTab = (t) => {
    const next = new URLSearchParams(searchParams)
    if (t === 'team') next.delete('tab')
    else next.set('tab', t)
    setSearchParams(next)
  }

  const today = iso()

  const payrollRows = useMemo(
    () =>
      staff.map((s) => {
        const base =
          s.salaryType === 'fixed'
            ? Number(s.salary)
            : s.salaryType === 'hourly'
              ? Number(s.salary) * 8 * 22
              : Number(s.salary) * 22
        const commission = Number(s.commission)
          ? ptPackages
              .filter((p) => p.trainer === s.name)
              .reduce((a, p) => a + (Number(p.price) * Number(s.commission)) / 100, 0)
          : 0
        return { ...s, base, commission, total: base + commission }
      }),
    [staff, ptPackages],
  )

  const totalPayroll = payrollRows.reduce((a, s) => a + s.total, 0)
  const presentToday = staffAttendance.filter((a) => a.date === today).length
  const trainers = staff.filter((s) => s.role === 'Trainer').length

  const openNew = () =>
    setEditing({
      name: '',
      role: 'Trainer',
      phone: '',
      salaryType: 'fixed',
      salary: 18000,
      commission: 0,
      shift: '6 AM – 2 PM',
      status: 'active',
    })

  const attendanceFor = (staffId) => staffAttendance.find((a) => a.staffId === staffId && a.date === today)

  const exportPayroll = () => {
    const rows = payrollRows.map((s) => [s.name, s.role, s.salaryType, s.base, Math.round(s.commission), s.total, fmtDate(s.lastPaid)])
    downloadFile(
      `payroll-${iso()}.csv`,
      toCSV(rows, ['Name', 'Role', 'Pay type', 'Base', 'Commission', 'Total', 'Last paid']),
      'text/csv;charset=utf-8',
    )
    store.toast('Payroll exported')
  }

  return (
    <div>
      <PageHead
        eyebrow="Operations"
        title="Staff & payroll"
        sub={`${staff.length} people · ${trainers} trainers · ${money(totalPayroll)} monthly payroll`}
        actions={
          <>
            <button className="btn btn--ghost" onClick={exportPayroll}>
              <Download /> Export payroll
            </button>
            <button className="btn btn--primary" onClick={openNew}>
              <Plus /> Add staff
            </button>
          </>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat"><div className="stat__label">Team size</div><div className="stat__value">{staff.length}</div><div className="stat__sub">{trainers} trainers · {staff.length - trainers} support</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Present today</div><div className="stat__value">{presentToday} <span style={{ fontSize: 12, color: 'var(--muted-2)' }}>/ {staff.length}</span></div><div className="stat__sub">Clock-ins from QR + fingerprint</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Monthly payroll</div><div className="stat__value">{money(totalPayroll)}</div><div className="stat__sub">Salary + PT commission</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Last payroll run</div><div className="stat__value">{fmtShortDate(staff[0]?.lastPaid)}</div><div className="stat__sub">{staff.every((s) => s.lastPaid) ? 'All marked paid' : 'Some pending'}</div></Tilt>
      </div>

      <div className="toolbar">
        <Tabs
          tabs={[
            { id: 'team', label: 'Team', count: staff.length, icon: <Users size={13} /> },
            { id: 'attendance', label: 'Attendance', icon: <Fingerprint size={13} /> },
            { id: 'payroll', label: 'Payroll', icon: <Banknote size={13} /> },
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="toolbar__spacer" />
        <span className="tiny dim">Clock-ins use staff QR or biometric machines</span>
      </div>

      {tab === 'team' && (
        <div className="staff-grid">
          {staff.map((s) => {
            const row = payrollRows.find((r) => r.id === s.id)
            const rec = attendanceFor(s.id)
            return (
              <div className="staff-card" key={s.id}>
                <div className="staff-card__head">
                  <Avatar name={s.name} size="lg" />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="staff-card__name">{s.name}</div>
                    <div className="staff-card__role">{s.role} · {s.shift}</div>
                  </div>
                  <Badge tone={rec ? 'green' : 'gray'}>{rec ? 'In' : 'Off'}</Badge>
                </div>
                <div className="staff-card__stats">
                  <div className="staff-mini">
                    <div className="staff-mini__label">{s.salaryType === 'fixed' ? 'Fixed salary' : s.salaryType === 'hourly' ? 'Hourly rate' : 'Per session'}</div>
                    <div className="staff-mini__value">{money(s.salary)}</div>
                  </div>
                  <div className="staff-mini">
                    <div className="staff-mini__label">Monthly pay</div>
                    <div className="staff-mini__value">{money(row?.total || 0)}</div>
                  </div>
                </div>
                <div className="row-between" style={{ marginTop: 10, fontSize: 10 }}>
                  <span className="dim">{s.phone}</span>
                  <span className="dim">Joined {fmtShortDate(s.joinDate)}</span>
                </div>
                <div className="staff-card__foot">
                  {rec && rec.out === null ? (
                    <button className="btn btn--ghost btn--sm" style={{ flex: 1 }} onClick={() => staffCheckOut(rec.id)}>
                      <Clock /> Clock out
                    </button>
                  ) : !rec ? (
                    <button className="btn btn--outline btn--sm" style={{ flex: 1 }} onClick={() => staffCheckIn(s.id)}>
                      <Clock /> Clock in
                    </button>
                  ) : (
                    <span className="tiny dim" style={{ flex: 1 }}>In {fmtTime(rec.in)} · Out {fmtTime(rec.out)}</span>
                  )}
                  <button className="icon-btn" onClick={() => setEditing(s)} title="Edit staff">
                    <Pencil />
                  </button>
                  <button className="icon-btn" onClick={() => setConfirmDelete(s)} title="Delete staff">
                    <Trash2 />
                  </button>
                </div>
              </div>
            )
          })}
          {!staff.length && <Empty icon={UserCog} title="No staff yet" text="Add your first team member." />}
        </div>
      )}

      {tab === 'attendance' && (
        <>
          <div className="panel">
            <div className="panel__head">
              <div className="panel__title">Today's attendance <span className="panel__count">{presentToday} present</span></div>
              <Badge tone="gray">{fmtDate(today)}</Badge>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Role</th>
                    <th>Clock in</th>
                    <th>Clock out</th>
                    <th>Hours</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {staff.map((s) => {
                    const rec = attendanceFor(s.id)
                    const hours = rec?.out ? ((new Date(rec.out) - new Date(rec.in)) / 3600000).toFixed(1) : rec ? '—' : '0'
                    return (
                      <tr key={s.id}>
                        <td>
                          <div className="member-cell">
                            <Avatar name={s.name} size="sm" />
                            <span className="member-cell__name">{s.name}</span>
                          </div>
                        </td>
                        <td className="muted">{s.role}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{rec ? fmtTime(rec.in) : '—'}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{rec?.out ? fmtTime(rec.out) : '—'}</td>
                        <td className="mono" style={{ fontSize: 11 }}>{hours}</td>
                        <td>
                          {!rec ? (
                            <button className="btn btn--outline btn--sm" onClick={() => staffCheckIn(s.id)}>
                              <Clock /> Clock in
                            </button>
                          ) : !rec.out ? (
                            <button className="btn btn--ghost btn--sm" onClick={() => staffCheckOut(rec.id)}>
                              Clock out
                            </button>
                          ) : (
                            <Badge tone="green">Present</Badge>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel mt-3">
            <div className="panel__head">
              <div className="panel__title">Recent clock-ins</div>
              <span className="tiny dim">Last 30 records</span>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Staff</th><th>Date</th><th>In</th><th>Out</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {[...staffAttendance]
                    .sort((a, b) => new Date(b.date) - new Date(a.date))
                    .slice(0, 30)
                    .map((a) => {
                      const s = staff.find((x) => x.id === a.staffId)
                      return (
                        <tr key={a.id}>
                          <td>
                            <div className="member-cell">
                              <Avatar name={s?.name} size="sm" />
                              <span className="member-cell__name">{s?.name || 'Removed'}</span>
                            </div>
                          </td>
                          <td className="muted">{fmtShortDate(a.date)}</td>
                          <td className="mono" style={{ fontSize: 11 }}>{fmtTime(a.in)}</td>
                          <td className="mono" style={{ fontSize: 11 }}>{a.out ? fmtTime(a.out) : '—'}</td>
                          <td>{a.out ? <Badge tone="gray">Present</Badge> : <Badge tone="green">In</Badge>}</td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'payroll' && (
        <>
          <div className="panel">
            <div className="panel__head">
              <div className="panel__title">Payroll · {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>
              <div className="row" style={{ gap: 6 }}>
                <button className="btn btn--ghost btn--sm" onClick={() => window.print()}>
                  <Printer /> Print
                </button>
                <button className="btn btn--primary btn--sm" onClick={markPayrollPaid}>
                  <BadgeCheck /> Mark all paid
                </button>
              </div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Staff</th>
                    <th>Pay type</th>
                    <th className="num">Base</th>
                    <th className="num">PT commission</th>
                    <th className="num">Total</th>
                    <th>Last paid</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payrollRows.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div className="member-cell">
                          <Avatar name={s.name} size="sm" />
                          <div>
                            <div className="member-cell__name">{s.name}</div>
                            <div className="member-cell__meta">{s.role} · {s.shift}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="method">{s.salaryType === 'fixed' ? 'Fixed' : s.salaryType === 'hourly' ? 'Hourly' : 'Per session'}</span></td>
                      <td className="num">{money(s.base)}</td>
                      <td className="num">{money(s.commission)}</td>
                      <td className="num amount-in">{money(s.total)}</td>
                      <td className="muted">{s.lastPaid ? fmtShortDate(s.lastPaid) : '—'}</td>
                      <td>{s.lastPaid ? <Badge tone="green">Paid</Badge> : <Badge tone="amber">Pending</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'right', fontSize: 11, color: 'var(--muted)' }}>Total payroll</td>
                    <td className="num amount-in" style={{ fontSize: 14 }}>{money(totalPayroll)}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <div className="dash-grid dash-grid--even mt-3">
            <div className="card card--pad">
              <div className="card__title">How pay is calculated</div>
              <div className="card__sub">Transparent, month by month</div>
              <div className="col mt-2" style={{ gap: 0 }}>
                <div className="detail-row"><span className="detail-row__label"><UserCheck size={13} /> Fixed salary</span><span className="tiny dim">Same every month</span></div>
                <div className="detail-row"><span className="detail-row__label"><Clock size={13} /> Hourly</span><span className="tiny dim">Rate × 8h × 22 days</span></div>
                <div className="detail-row"><span className="detail-row__label"><Fingerprint size={13} /> Per session</span><span className="tiny dim">Rate × 22 sessions</span></div>
                <div className="detail-row"><span className="detail-row__label"><Wallet size={13} /> Commission</span><span className="tiny dim">% of trainer's PT packs</span></div>
              </div>
            </div>
            <div className="card card--pad">
              <div className="card__title">Payroll snapshot</div>
              <div className="card__sub">Where the money goes</div>
              <div className="col mt-2" style={{ gap: 10 }}>
                {payrollRows.map((s) => (
                  <div key={s.id}>
                    <div className="row-between" style={{ fontSize: 10.5, marginBottom: 4 }}>
                      <span>{s.name}</span>
                      <span className="mono dim">{money(s.total)}</span>
                    </div>
                    <div className="progress"><span style={{ width: `${(s.total / Math.max(totalPayroll, 1)) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit staff' : 'Add staff'}
        sub="Payroll is worked out from how each person is paid"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                if (!editing.name?.trim()) {
                  store.toast('Staff name is required', 'error')
                  return
                }
                saveStaff(editing)
                setEditing(null)
              }}
            >
              <UserCog /> {editing?.id ? 'Save changes' : 'Add to team'}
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
            <Field label="Role">
              <select className="select" value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })}>
                {ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Shift">
              <input className="input" value={editing.shift} onChange={(e) => setEditing({ ...editing, shift: e.target.value })} />
            </Field>
            <Field label="Pay type">
              <select className="select" value={editing.salaryType} onChange={(e) => setEditing({ ...editing, salaryType: e.target.value })}>
                <option value="fixed">Fixed monthly</option>
                <option value="hourly">Hourly</option>
                <option value="per-session">Per session</option>
              </select>
            </Field>
            <Field label={editing.salaryType === 'fixed' ? 'Monthly salary' : editing.salaryType === 'hourly' ? 'Hourly rate' : 'Per session rate'}>
              <input className="input" type="number" min="0" value={editing.salary} onChange={(e) => setEditing({ ...editing, salary: e.target.value })} />
            </Field>
            <Field label="PT commission %">
              <input className="input" type="number" min="0" value={editing.commission} onChange={(e) => setEditing({ ...editing, commission: e.target.value })} />
            </Field>
            <Field label="Status">
              <select className="select" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Remove staff member?"
        sub="Their attendance history will also be removed."
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                deleteStaff(confirmDelete.id)
                setConfirmDelete(null)
              }}
            >
              <Trash2 /> Remove
            </button>
          </>
        }
      >
        <div className="row" style={{ gap: 10 }}>
          <Avatar name={confirmDelete?.name} />
          <div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>{confirmDelete?.name}</div>
            <div className="tiny dim">{confirmDelete?.role}</div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
