import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Download,
  Plus,
  Receipt,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { Badge, Empty, Field, Modal, PageHead, Tilt } from '../components/ui'
import { AreaChart, Donut } from '../components/charts'
import { cx, downloadFile, fmtDate, iso, money, monthKey, toCSV } from '../lib/utils'

const CATEGORIES = ['Rent', 'Payroll', 'Utilities', 'Maintenance', 'Equipment', 'Marketing', 'Other']
const COLORS = ['#3dffa2', '#4fa8ff', '#c39bff', '#ffc95c', '#ff7182', '#22d3ee', '#93a7a2']

export default function Expenses() {
  const store = useStore()
  const { expenses, addExpense, deleteExpense, metrics, payments } = store
  const [searchParams, setSearchParams] = useSearchParams()
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const newOpen = searchParams.get('new') === '1'
  const setNew = (v) => {
    const next = new URLSearchParams(searchParams)
    if (v) next.set('new', '1')
    else next.delete('new')
    setSearchParams(next)
  }

  const openNew = () => {
    setForm({
      title: '',
      category: 'Rent',
      amount: '',
      date: iso(),
      note: '',
    })
    setNew(true)
  }

  const visible = useMemo(() => {
    let list = expenses
    if (category !== 'all') list = list.filter((e) => e.category === category)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((e) => e.title.toLowerCase().includes(q) || e.note?.toLowerCase().includes(q))
    }
    return [...list].sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [expenses, category, search])

  const monthExpenses = useMemo(() => expenses.filter((e) => monthKey(e.date) === monthKey()), [expenses])
  const byCategory = useMemo(() => {
    const map = {}
    monthExpenses.forEach((e) => {
      map[e.category] = (map[e.category] || 0) + Number(e.amount)
    })
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], i) => ({ label, value, color: COLORS[i % COLORS.length] }))
  }, [monthExpenses])

  const topCategory = byCategory[0]

  const exportCsv = () => {
    const rows = visible.map((e) => [fmtDate(e.date), e.title, e.category, e.amount, e.note])
    downloadFile(`expenses-${iso()}.csv`, toCSV(rows, ['Date', 'Title', 'Category', 'Amount', 'Note']), 'text/csv;charset=utf-8')
    store.toast('Expenses exported')
  }

  const save = () => {
    if (!form.title?.trim() || !Number(form.amount)) {
      store.toast('Add a title and amount', 'error')
      return
    }
    addExpense(form)
    setForm(null)
    setNew(false)
  }

  return (
    <div>
      <PageHead
        eyebrow="Operations"
        title="Expenses & profit"
        sub="Know what you earned, not just what came in"
        actions={
          <>
            <button className="btn btn--ghost" onClick={exportCsv}>
              <Download /> Export
            </button>
            <button className="btn btn--primary" onClick={openNew}>
              <Plus /> Add expense
            </button>
          </>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat">
          <div className="stat__label">Revenue this month</div>
          <div className="stat__value amount-in">{money(metrics.monthRevenue)}</div>
          <div className="stat__sub">{metrics.collectionCount} receipts</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Expenses this month</div>
          <div className="stat__value amount-out">{money(metrics.monthExpenses)}</div>
          <div className="stat__sub">{monthExpenses.length} entries</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Net profit</div>
          <div className="stat__value" style={{ color: metrics.monthProfit >= 0 ? 'var(--accent)' : 'var(--red)' }}>
            {money(metrics.monthProfit)}
          </div>
          <div className="stat__sub">{metrics.monthRevenue ? Math.round((metrics.monthProfit / metrics.monthRevenue) * 100) : 0}% margin</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Biggest cost</div>
          <div className="stat__value">{topCategory ? money(topCategory.value) : '—'}</div>
          <div className="stat__sub">{topCategory?.label || 'No expenses yet'}</div>
        </Tilt>
      </div>

      <div className="dash-grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 320px' }}>
        <div className="panel">
          <div className="panel__head">
            <div className="panel__title">Expense book <span className="panel__count">{visible.length}</span></div>
            <div className="row" style={{ gap: 7 }}>
              <div className="input-icon" style={{ width: 180 }}>
                <Search />
                <input className="input" style={{ height: 32 }} placeholder="Search expenses…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <select className="select" style={{ width: 135, height: 32 }} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          {visible.length ? (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Expense</th><th>Category</th><th>Date</th><th className="num">Amount</th><th /></tr>
                </thead>
                <tbody>
                  {visible.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <div className="member-cell">
                          <span className="avatar avatar--sm" style={{ background: 'rgba(var(--red-rgb),.12)', color: 'var(--red)' }}>
                            <Receipt size={13} />
                          </span>
                          <div>
                            <div className="member-cell__name">{e.title}</div>
                            <div className="member-cell__meta">{e.note || 'No note'}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="method">{e.category}</span></td>
                      <td className="muted">{fmtDate(e.date)}</td>
                      <td className="num amount-out">-{money(e.amount)}</td>
                      <td>
                        <div className="row-actions">
                          <button className="icon-btn" title="Delete" onClick={() => setConfirmDelete(e)}><Trash2 /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={Wallet} title="No expenses match" text="Log rent, utilities, repairs or marketing." action={<button className="btn btn--primary btn--sm" onClick={openNew}>Add expense</button>} />
          )}
        </div>

        <div className="dash-col">
          <div className="card">
            <div className="card__head">
              <div><div className="card__title">Where money goes</div><div className="card__sub">This month by category</div></div>
            </div>
            <div className="card__body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 15 }}>
              <Donut data={byCategory} centerValue={money(metrics.monthExpenses)} centerLabel="spent" size={150} thickness={15} />
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 7 }}>
                {byCategory.map((c) => (
                  <div key={c.label} className="row-between" style={{ fontSize: 11 }}>
                    <span className="row" style={{ gap: 6 }}><span style={{ width: 7, height: 7, borderRadius: 2, background: c.color }} /> {c.label}</span>
                    <span className="mono dim">{money(c.value)}</span>
                  </div>
                ))}
                {!byCategory.length && <div className="tiny dim">No expenses this month yet.</div>}
              </div>
            </div>
          </div>

          <div className="card card--pad">
            <div className="card__title">Profit pulse</div>
            <div className="card__sub">Last 6 months</div>
            <div style={{ marginTop: 8 }}>
              <AreaChart data={metrics.revenueSeries} height={160} showExpenses />
            </div>
            <div className="row-between mt-2" style={{ fontSize: 10.5 }}>
              <span className="dim">Best month</span>
              <span className="mono">
                {money(Math.max(...metrics.revenueSeries.map((m) => m.revenue)))}
              </span>
            </div>
          </div>

          <div className="card card--pad">
            <div className="row-between">
              <div><div className="card__title">Spend check</div><div className="card__sub">Salary + rent = {Math.round(((metrics.monthExpenses || 1) / (metrics.monthRevenue || 1)) * 100)}% of revenue</div></div>
              <TrendingDown size={17} style={{ color: 'var(--amber)' }} />
            </div>
            <div className="progress mt-2" style={{ height: 8 }}>
              <span style={{ width: `${Math.min(100, ((metrics.monthExpenses || 0) / (metrics.monthRevenue || 1)) * 100)}%`, background: 'linear-gradient(90deg, var(--amber), var(--red))' }} />
            </div>
            <div className="tiny dim mt-1">A healthy gym keeps expenses under 70% of collections.</div>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(form)}
        onClose={() => { setForm(null); setNew(false) }}
        title="Add an expense"
        sub="Rent, salaries, electricity, repairs — it all counts"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => { setForm(null); setNew(false) }}>Cancel</button>
            <button className="btn btn--primary" onClick={save}><Plus /> Log expense</button>
          </>
        }
      >
        {form && (
          <div className="form-grid">
            <Field label="What was it for?" className="span-2">
              <input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. December rent" />
            </Field>
            <Field label="Category">
              <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Amount (INR)">
              <input className="input" type="number" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </Field>
            <Field label="Date">
              <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </Field>
            <Field label="Note (optional)">
              <input className="input" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Paid by UPI, landlord…" />
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete expense?"
        sub="This changes your profit calculation."
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                deleteExpense(confirmDelete.id)
                setConfirmDelete(null)
              }}
            >
              <Trash2 /> Delete
            </button>
          </>
        }
      >
        <div className="row-between">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>{confirmDelete?.title}</div>
            <div className="tiny dim">{confirmDelete?.category} · {fmtDate(confirmDelete?.date)}</div>
          </div>
          <span className="amount-out mono">{money(confirmDelete?.amount || 0)}</span>
        </div>
      </Modal>
    </div>
  )
}
