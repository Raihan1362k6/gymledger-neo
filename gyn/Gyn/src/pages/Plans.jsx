import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { gymApi } from '../lib/api'
import { ArrowUpRight, Layers, Pencil, Plus, Sparkles, Trash2, Users, Wallet, Zap } from 'lucide-react'
import { useStore } from '../store'
import { Badge, Empty, Field, Modal, PageHead, Tilt } from '../components/ui'
import { Donut } from '../components/charts'
import { cx, money, statusOf } from '../lib/utils'

const COLORS = ['#3dffa2', '#4fa8ff', '#c39bff', '#ffc95c', '#ff7182', '#22d3ee']

export default function Plans() {
  const store = useStore()
  const { plans, members, savePlan, deletePlan, payments } = store
  const isOwner = store.auth?.app_metadata?.role === 'owner' && store.auth?.app_metadata?.workspace_approved === true
  const syncingRef = useRef(false)
  const loadedRef = useRef(false)
  const navigate = useNavigate()
  useEffect(() => {
    if (!isOwner) return
    let alive = true
    ;(async () => {
      try {
        const r = await gymApi('plans')
        if (!alive) return
        if (Array.isArray(r.plans) && r.plans.length) {
          syncingRef.current = true
          store.setPlans(r.plans.map((p) => ({ id: p.id, name: p.name, months: Number(p.months) || 1, price: Number(p.price) || 0, note: p.note || '', color: p.color || '#3dffa2', active: p.active !== false })))
          syncingRef.current = false
        }
        loadedRef.current = true
      } catch {
        loadedRef.current = true
      }
    })()
    return () => { alive = false }
  }, [isOwner])
  useEffect(() => {
    if (!isOwner || !loadedRef.current || syncingRef.current) return
    const t = setTimeout(() => {
      gymApi('plans', { method: 'POST', body: { plans } }).catch(() => {})
    }, 500)
    return () => clearTimeout(t)
  }, [plans, isOwner])
  const [editing, setEditing] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const openNew = () =>
    setEditing({
      name: '',
      months: 1,
      price: 1000,
      note: '',
      active: true,
      color: COLORS[plans.length % COLORS.length],
    })

  const counts = plans.map((p) => ({
    ...p,
    count: members.filter((m) => m.planId === p.id).length,
    activeCount: members.filter((m) => m.planId === p.id && statusOf(m) === 'active').length,
    revenue: payments.filter((p2) => p2.planId === p.id).reduce((a, b) => a + b.amount, 0),
  }))

  const totalMembers = members.length || 1
  const donut = counts
    .filter((p) => p.count > 0)
    .map((p) => ({ label: p.name, value: p.count, color: p.color }))

  const potential = counts.reduce((a, b) => a + (b.price * b.count) / Math.max(b.months, 1), 0)

  return (
    <div>
      <PageHead
        eyebrow="Members & money"
        title="Membership plans"
        sub="One place for durations, prices and what each plan earns you"
        actions={
          <button className="btn btn--primary" onClick={openNew}>
            <Plus /> New plan
          </button>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat">
          <div className="stat__label">Plans live</div>
          <div className="stat__value">{plans.filter((p) => p.active).length}</div>
          <div className="stat__sub">{plans.length} total</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Members on plans</div>
          <div className="stat__value">{members.length}</div>
          <div className="stat__sub">Unlimited on every plan</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Monthly run-rate</div>
          <div className="stat__value amount-in">{money(Math.round(potential))}</div>
          <div className="stat__sub">If everyone renews today</div>
        </Tilt>
        <Tilt className="stat">
          <div className="stat__label">Lifetime plan revenue</div>
          <div className="stat__value">{money(payments.reduce((a, b) => a + b.amount, 0))}</div>
          <div className="stat__sub">Across all receipts</div>
        </Tilt>
      </div>

      <div className="dash-grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 290px' }}>
        <div>
          {counts.length ? (
            <div className="plan-grid">
              {counts.map((p) => (
                <div key={p.id} className={cx('plan-card', !p.active && 'plan-card--off')}>
                  <div className="plan-card__top">
                    <div>
                      <div className="plan-card__name">
                        <span style={{ color: p.color }}>●</span> {p.name}
                      </div>
                      <div className="plan-card__months">{p.months} month{p.months > 1 ? 's' : ''} · {p.active ? 'Active' : 'Paused'}</div>
                    </div>
                    <div className="row" style={{ gap: 4 }}>
                      <button className="icon-btn" onClick={() => setEditing(p)} title="Edit plan">
                        <Pencil />
                      </button>
                      <button className="icon-btn" onClick={() => savePlan({ ...p, active: !p.active })} title={p.active ? 'Pause plan' : 'Activate plan'}>
                        <Zap style={{ color: p.active ? 'var(--accent)' : 'inherit' }} />
                      </button>
                    </div>
                  </div>
                  <div className="plan-card__price">
                    {money(p.price)}
                    <span> / {p.months === 1 ? 'month' : `${p.months} mo`}</span>
                  </div>
                  <div className="plan-card__per">{money(Math.round(p.price / p.months))} per month</div>
                  <div className="plan-card__note">{p.note || 'No description yet.'}</div>
                  <div className="plan-card__foot">
                    <span className="plan-card__count">
                      <b>{p.count}</b> members · {p.activeCount} active
                    </span>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() => navigate('/members')}
                      title="See members on this plan"
                    >
                      <Users />
                    </button>
                  </div>
                  <button
                    className="btn btn--ghost btn--sm"
                    style={{ marginTop: 8, width: '100%' }}
                    onClick={() => setConfirmDelete(p)}
                  >
                    <Trash2 /> Delete plan
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={Layers} title="No plans yet" text="Create your first membership plan." />
          )}
        </div>

        <div className="dash-col">
          <div className="card">
            <div className="card__head">
              <div>
                <div className="card__title">Plan mix</div>
                <div className="card__sub">Where your members sit</div>
              </div>
            </div>
            <div className="card__body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <Donut data={donut} centerValue={members.length} centerLabel="members" size={150} thickness={15} />
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 7 }}>
                {counts.map((p) => (
                  <div key={p.id} className="row-between" style={{ fontSize: 11 }}>
                    <span className="row" style={{ gap: 6 }}>
                      <span style={{ width: 7, height: 7, borderRadius: 2, background: p.color }} /> {p.name}
                    </span>
                    <span className="mono dim">{p.count} · {Math.round((p.count / totalMembers) * 100)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card ai-teaser">
            <span className="ai-teaser__badge">
              <Sparkles /> Pricing tip
            </span>
            <div className="ai-teaser__title">Annual plans keep members 2.4× longer</div>
            <div className="ai-teaser__text">
              Nudge monthly members to a 12-month plan with 2 months free. Barbellio tracks the expiry and the receipts for you.
            </div>
            <button className="btn btn--outline btn--sm mt-2" onClick={() => navigate('/assistant?q=Which%20plan%20sells%20best%3F')}>
              Ask the assistant <ArrowUpRight />
            </button>
          </div>

          <div className="card card--pad">
            <div className="row-between">
              <div>
                <div className="card__title">Plan health</div>
                <div className="card__sub">Membership readiness</div>
              </div>
              <Wallet size={17} style={{ color: 'var(--accent)' }} />
            </div>
            <div className="col mt-2" style={{ gap: 8 }}>
              <div className="row-between" style={{ fontSize: 10.5 }}>
                <span className="dim">Active</span>
                <Badge tone="green">{store.metrics.activeCount}</Badge>
              </div>
              <div className="row-between" style={{ fontSize: 10.5 }}>
                <span className="dim">Expiring in 7 days</span>
                <Badge tone="amber">{store.metrics.expiring.length}</Badge>
              </div>
              <div className="row-between" style={{ fontSize: 10.5 }}>
                <span className="dim">Expired</span>
                <Badge tone="red">{store.metrics.expired.length}</Badge>
              </div>
              <div className="row-between" style={{ fontSize: 10.5 }}>
                <span className="dim">Frozen</span>
                <Badge tone="blue">{store.metrics.frozen.length}</Badge>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit plan' : 'Create a plan'}
        sub="Duration sets the expiry automatically when you renew a member"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                if (!editing.name?.trim() || !Number(editing.price) || !Number(editing.months)) {
                  store.toast('Name, duration and price are required', 'error')
                  return
                }
                savePlan({ ...editing, months: Number(editing.months), price: Number(editing.price) })
                setEditing(null)
              }}
            >
              <Layers /> {editing?.id ? 'Save plan' : 'Create plan'}
            </button>
          </>
        }
      >
        {editing && (
          <div className="form-grid">
            <Field label="Plan name" className="span-2">
              <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Quarterly" />
            </Field>
            <Field label="Duration (months)">
              <input className="input" type="number" min="1" value={editing.months} onChange={(e) => setEditing({ ...editing, months: e.target.value })} />
            </Field>
            <Field label="Price (INR)">
              <input className="input" type="number" min="0" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
            </Field>
            <Field label="Description" className="span-2">
              <input className="input" value={editing.note || ''} onChange={(e) => setEditing({ ...editing, note: e.target.value })} placeholder="Who is this plan for?" />
            </Field>
            <Field label="Accent colour" className="span-2">
              <div className="theme-swatches">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={cx('theme-swatch', editing.color === c && 'active')}
                    style={{ '--swatch': c, width: 46 }}
                    onClick={() => setEditing({ ...editing, color: c })}
                  >
                    <span className="theme-swatch__dot" />
                  </button>
                ))}
              </div>
            </Field>
            <button
              type="button"
              className="settings-row span-2"
              style={{ width: '100%', background: 'none', border: '0', borderTop: '1px solid var(--line)', textAlign: 'left', cursor: 'pointer' }}
              onClick={() => setEditing({ ...editing, active: !editing.active })}
            >
              <span>
                <span className="settings-row__title">Available for new members</span>
                <span className="settings-row__sub">Paused plans stay on existing memberships</span>
              </span>
              <span className={`switch ${editing.active ? 'on' : ''}`} />
            </button>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Delete plan?"
        sub={confirmDelete && members.some((m) => m.planId === confirmDelete.id) ? 'This plan is in use. Pause it instead to keep member history intact.' : 'This cannot be undone.'}
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                const ok = deletePlan(confirmDelete.id)
                if (ok) setConfirmDelete(null)
              }}
            >
              <Trash2 /> Delete
            </button>
          </>
        }
      >
        <div className="row-between">
          <span style={{ fontSize: 12, fontWeight: 600 }}>{confirmDelete?.name}</span>
          <span className="mono">{money(confirmDelete?.price || 0)}</span>
        </div>
      </Modal>
    </div>
  )
}
