import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgePercent,
  CalendarDays,
  Download,
  Eye,
  Plus,
  ReceiptIndianRupee,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Empty, Modal, PageHead, Tabs, Tilt } from '../components/ui'
import PaymentForm from '../components/PaymentForm'
import { ReceiptModal } from '../components/Receipt'
import { Donut } from '../components/charts'
import {
  cx,
  downloadFile,
  fmtDate,
  fmtShortDate,
  iso,
  money,
  monthKey,
  statusOf,
  toCSV,
} from '../lib/utils'

export default function Payments() {
  const store = useStore()
  const { payments, members, plans, metrics, deletePayment } = store
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const [method, setMethod] = useState('all')
  const [receipt, setReceipt] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const newOpen = searchParams.get('new') === '1'
  const filter = searchParams.get('filter')

  const filtered = useMemo(() => {
    let list = payments
    if (tab === 'month') list = list.filter((p) => monthKey(p.date) === monthKey())
    if (tab === 'membership') list = list.filter((p) => p.type === 'membership')
    if (tab === 'pt') list = list.filter((p) => p.type === 'pt')
    if (tab === 'addon') list = list.filter((p) => p.type === 'addon')
    if (filter === 'discounts') list = list.filter((p) => Number(p.discount) > 0)
    if (method !== 'all') list = list.filter((p) => p.method === method)
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter((p) => {
        const m = members.find((x) => x.id === p.memberId)
        return m?.name.toLowerCase().includes(q) || p.receiptNo.toLowerCase().includes(q)
      })
    }
    return list
  }, [payments, tab, filter, method, search, members])

  const methodData = useMemo(() => {
    const colors = { UPI: 'var(--accent)', Cash: 'var(--blue)', Card: 'var(--purple)', 'Bank transfer': 'var(--amber)' }
    const map = {}
    metrics.monthPayments.forEach((p) => {
      map[p.method] = (map[p.method] || 0) + Number(p.amount)
    })
    return Object.entries(map).map(([label, value]) => ({ label, value, color: colors[label] || 'var(--muted)' }))
  }, [metrics.monthPayments])

  const setNew = (v) => {
    const next = new URLSearchParams(searchParams)
    if (v) next.set('new', '1')
    else next.delete('new')
    setSearchParams(next)
  }

  const exportCsv = () => {
    const rows = filtered.map((p) => {
      const m = members.find((x) => x.id === p.memberId)
      return [p.receiptNo, m?.name, p.type, p.method, fmtDate(p.date), p.amount, p.discount, m?.dues ?? 0]
    })
    downloadFile(
      `payments-${iso()}.csv`,
      toCSV(rows, ['Receipt', 'Member', 'For', 'Method', 'Date', 'Amount', 'Discount', 'Member dues']),
      'text/csv;charset=utf-8',
    )
    store.toast(`${rows.length} payments exported`)
  }

  const typeLabel = (t) => (t === 'membership' ? 'Membership' : t === 'pt' ? 'PT package' : 'Add-on')

  return (
    <div>
      <PageHead
        eyebrow="Members & money"
        title="Payments"
        sub={`${money(metrics.monthRevenue)} collected this month across ${metrics.collectionCount} receipts`}
        actions={
          <>
            <button className="btn btn--ghost" onClick={exportCsv}>
              <Download /> Export
            </button>
            <button className="btn btn--primary" onClick={() => setNew(true)} data-cursor-label="Payment">
              <Plus /> Record payment
            </button>
          </>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat">
          <div className="stat__label">Collected this month</div>
          <div className="stat__value amount-in">{money(metrics.monthRevenue)}</div>
          <div className="stat__sub">
            <span className={cx('kpi__delta', metrics.revenueDelta < 0 && 'down')} style={{ fontSize: 9.5 }}>
              {metrics.revenueDelta < 0 ? <ArrowDownRight size={10} /> : <ArrowUpRight size={10} />}
              {Math.abs(metrics.revenueDelta)}% vs last month
            </span>
          </div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Receipts issued</div>
          <div className="stat__value">{metrics.collectionCount}</div>
          <div className="stat__sub">Avg ticket {money(metrics.avgTicket)}</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Outstanding dues</div>
          <div className="stat__value amount-out">{money(metrics.duesTotal)}</div>
          <div className="stat__sub">{metrics.withDues.length} members to follow up</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Discounts given</div>
          <div className="stat__value">{money(metrics.monthDiscounts)}</div>
          <div className="stat__sub">{metrics.monthPayments.filter((p) => p.discount > 0).length} discounted payments</div>
        </Tilt>
      </div>

      <div className="dash-grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 300px' }}>
        <div className="panel">
          <div className="panel__head" style={{ flexWrap: 'wrap' }}>
            <Tabs
              tabs={[
                { id: 'all', label: 'All' },
                { id: 'month', label: 'This month' },
                { id: 'membership', label: 'Membership' },
                { id: 'pt', label: 'PT' },
                { id: 'addon', label: 'Add-ons' },
              ]}
              value={tab}
              onChange={(t) => {
                setTab(t)
                if (filter) {
                  const next = new URLSearchParams(searchParams)
                  next.delete('filter')
                  setSearchParams(next)
                }
              }}
            />
          </div>
          <div className="toolbar" style={{ padding: '11px 16px', marginBottom: 0 }}>
            <div className="input-icon toolbar__search">
              <Search />
              <input className="input" placeholder="Search member or receipt no…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="select" style={{ width: 145 }} value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="all">All methods</option>
              <option>UPI</option>
              <option>Cash</option>
              <option>Card</option>
              <option>Bank transfer</option>
            </select>
            <div className="toolbar__spacer" />
            <span className="tiny dim">{filtered.length} receipts</span>
          </div>
          {filter === 'discounts' && (
            <div style={{ padding: '0 16px 10px' }}>
              <Badge tone="amber">Showing discounted payments only</Badge>
            </div>
          )}
          {filtered.length ? (
            <div className="table-wrap" style={{ maxHeight: 650, overflowY: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Member</th>
                    <th>For</th>
                    <th>Method</th>
                    <th>Date</th>
                    <th className="num">Amount</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const m = members.find((x) => x.id === p.memberId)
                    return (
                      <tr key={p.id} className="clickable" onClick={() => setReceipt(p)}>
                        <td className="mono" style={{ fontSize: 10.5, color: 'var(--muted)' }}>{p.receiptNo}</td>
                        <td>
                          <div className="member-cell">
                            <Avatar name={m?.name} size="sm" />
                            <div>
                              <div className="member-cell__name">{m?.name || 'Deleted member'}</div>
                              <div className="member-cell__meta">{plans.find((x) => x.id === p.planId)?.name} · {statusOf(m || {})}</div>
                            </div>
                          </div>
                        </td>
                        <td><span className="method">{typeLabel(p.type)}</span></td>
                        <td className="muted">{p.method}</td>
                        <td className="muted">{fmtShortDate(p.date)}</td>
                        <td className="num amount-in">+{money(p.amount)}</td>
                        <td>
                          <div className="row-actions">
                            <button className="icon-btn" title="View receipt" onClick={(e) => { e.stopPropagation(); setReceipt(p) }}>
                              <Eye />
                            </button>
                            <button className="icon-btn" title="Delete payment" onClick={(e) => { e.stopPropagation(); setConfirmDelete(p) }}>
                              <Trash2 />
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
            <Empty icon={ReceiptIndianRupee} title="No payments match" text="Try another filter or record a new payment." />
          )}
        </div>

        <div className="dash-col">
          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">How people pay</div>
                <div className="card__sub">This month · {money(metrics.monthRevenue)}</div>
              </div>
            </div>
            <div className="card__body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
              <Donut
                data={methodData}
                centerValue={metrics.monthPayments.length}
                centerLabel="receipts"
                size={148}
                thickness={15}
              />
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {methodData.map((d) => (
                  <div key={d.label} className="row-between" style={{ fontSize: 11 }}>
                    <span className="row" style={{ gap: 6 }}>
                      <span style={{ width: 7, height: 7, borderRadius: 2, background: d.color }} /> {d.label}
                    </span>
                    <span className="mono dim">{money(d.value)}</span>
                  </div>
                ))}
                {!methodData.length && <div className="tiny dim">No payments this month yet.</div>}
              </div>
            </div>
          </div>

          <div className="card card--pad">
            <div className="row-between">
              <div>
                <div className="card__title">Dues to collect</div>
                <div className="card__sub">{metrics.withDues.length} members</div>
              </div>
              <Wallet size={18} style={{ color: 'var(--red)' }} />
            </div>
            <div className="col mt-2" style={{ gap: 8 }}>
              {metrics.withDues.slice(0, 4).map((m) => (
                <button
                  key={m.id}
                  className="row-between"
                  style={{ background: 'none', border: 0, padding: '6px 0', borderBottom: '1px solid var(--line)', cursor: 'pointer', textAlign: 'left' }}
                  onClick={() => setNew(true)}
                >
                  <span className="row" style={{ gap: 7 }}>
                    <Avatar name={m.name} size="sm" />
                    <span style={{ fontSize: 11 }}>{m.name}</span>
                  </span>
                  <span className="mono amount-out" style={{ fontSize: 10.5 }}>{money(m.dues)}</span>
                </button>
              ))}
              {!metrics.withDues.length && <div className="tiny dim">Nothing pending. Beautiful.</div>}
            </div>
          </div>
        </div>
      </div>

      <PaymentForm open={newOpen} onClose={() => setNew(false)} />

      {receipt && <ReceiptModal payment={receipt} onClose={() => setReceipt(null)} />}

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete this payment?"
        sub="The receipt will disappear from your books. This cannot be undone."
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                deletePayment(confirmDelete.id)
                setConfirmDelete(null)
              }}
            >
              <Trash2 /> Delete payment
            </button>
          </>
        }
      >
        <div className="row-between">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>{confirmDelete?.receiptNo}</div>
            <div className="tiny dim">{fmtDate(confirmDelete?.date)} · {confirmDelete?.method}</div>
          </div>
          <div className="amount-in mono">{money(confirmDelete?.amount || 0)}</div>
        </div>
      </Modal>
    </div>
  )
}
