import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BadgeCheck,
  CreditCard,
  Database,
  Download,
  Palette,
  QrCode,
  Save,
  ShieldCheck,
  Upload,
  User,
  Wallet,
  Zap,
} from 'lucide-react'
import { useStore } from '../store'
import { gymApi } from '../lib/api'
import { Badge, Field, PageHead } from '../components/ui'
import { cx, daysLeft, fmtDate, fmtShortDate, money } from '../lib/utils'

const THEMES = [
  { id: 'green', label: 'Neon green', color: '#3dffa2' },
  { id: 'blue', label: 'Electric blue', color: '#54a6ff' },
  { id: 'violet', label: 'Ultra violet', color: '#b98cff' },
  { id: 'amber', label: 'Solar amber', color: '#ffcf6b' },
]

const NAV = [
  { id: 'profile', label: 'Gym profile', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'whatsapp', label: 'WhatsApp', icon: Wallet },
  { id: 'member-payments', label: 'Member payments', icon: QrCode, ownerOnly: true },
  { id: 'workspace-billing', label: 'Workspace billing', icon: Wallet, ownerOnly: true },
  { id: 'data', label: 'Data & backup', icon: Database },
]

export default function Settings() {
  const store = useStore()
  const { gym, setTheme, updateGym, exportData, importData } = store
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab') || 'profile'
  const navItems = NAV.filter((n) => !n.ownerOnly || store.auth?.role === 'owner')
  const tab = navItems.some((n) => n.id === rawTab) ? rawTab : 'profile'
  const [form, setForm] = useState({
    name: gym.name,
    ownerName: gym.ownerName,
    phone: gym.phone,
    email: gym.email,
    address: gym.address,
    gstin: gym.gstin,
  })

  const setTab = (id) => {
    const next = new URLSearchParams(searchParams)
    if (id === 'profile') next.delete('tab')
    else next.set('tab', id)
    setSearchParams(next)
  }

  const planDays = Math.max(0, daysLeft(gym.planEnds))
  const isOwner = store.auth?.role === 'owner'
  const [ownerUpi, setOwnerUpi] = useState('')
  const [ownerQr, setOwnerQr] = useState('')
  const [workspace, setWorkspace] = useState(null)
  const [platform, setPlatform] = useState(null)
  const [memberPayments, setMemberPayments] = useState([])
  const [workspacePayments, setWorkspacePayments] = useState([])
  const [payTxn, setPayTxn] = useState('')
  const [payPlan, setPayPlan] = useState('yearly')
  const [payAmount, setPayAmount] = useState('')
  const [savingPay, setSavingPay] = useState(false)
  useEffect(() => {
    if (tab !== 'member-payments' && tab !== 'workspace-billing') return
    let alive = true
    ;(async () => {
      try {
        const [w, p, mp, wp] = await Promise.all([
          gymApi('workspace'),
          gymApi('platform'),
          gymApi('member-payments'),
          gymApi('workspace-payments'),
        ])
        if (!alive) return
        setWorkspace(w.workspace)
        setOwnerUpi(w.workspace?.owner_upi || '')
        setOwnerQr(w.workspace?.owner_qr || '')
        setPlatform(p.settings)
        const chosenPlan = w.workspace?.plan || store.auth?.plan || 'yearly'
        setPayPlan(chosenPlan)
        const price = chosenPlan === 'monthly' ? p.settings?.price_monthly : chosenPlan === 'quarterly' ? p.settings?.price_quarterly : p.settings?.price_yearly
        setPayAmount(String(price || p.settings?.owner_price || ''))
        setMemberPayments(mp.payments || [])
        setWorkspacePayments(wp.payments || [])
      } catch {}
    })()
    return () => { alive = false }
  }, [tab])

  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => importData(String(reader.result))
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div>
      <PageHead
        eyebrow="System"
        title="Settings"
        sub={`${gym.name} · ${gym.plan} plan · ${planDays} days remaining`}
        actions={
          <Badge tone="green"><ShieldCheck size={10} /> Data stored in India</Badge>
        }
      />

      <div className="settings-layout">
        <div className="settings-nav">
          {navItems.map((n) => {
            const Icon = n.icon
            return (
              <button key={n.id} className={cx('settings-nav__item', tab === n.id && 'active')} onClick={() => setTab(n.id)}>
                <Icon /> {n.label}
              </button>
            )
          })}
        </div>

        <div>
          {tab === 'profile' && (
            <>
              <div className="card card--pad settings-section">
                <div className="settings-section__title">Gym profile</div>
                <div className="settings-section__sub">This shows on receipts and WhatsApp messages.</div>
                <div className="form-grid">
                  <Field label="Gym name">
                    <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  </Field>
                  <Field label="Owner name">
                    <input className="input" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} />
                  </Field>
                  <Field label="Phone">
                    <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </Field>
                  <Field label="Email">
                    <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </Field>
                  <Field label="Address" className="span-2">
                    <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                  </Field>
                  <Field label="GSTIN (optional)" className="span-2">
                    <input className="input" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
                  </Field>
                </div>
                <div className="row mt-3">
                  <button
                    className="btn btn--primary"
                    onClick={() => {
                      updateGym(form)
                      store.toast('Gym profile saved')
                    }}
                  >
                    <Save /> Save profile
                  </button>
                  <button className="btn btn--ghost" onClick={() => setForm({
                    name: gym.name,
                    ownerName: gym.ownerName,
                    phone: gym.phone,
                    email: gym.email,
                    address: gym.address,
                    gstin: gym.gstin,
                  })}>
                    Cancel
                  </button>
                </div>
              </div>

              <div className="card card--pad settings-section">
                <div className="settings-section__title">Workspace</div>
                <div className="settings-section__sub">Small preferences that change how the app feels.</div>
                <div className="settings-row">
                  <div><div className="settings-row__title">24-hour time</div><div className="settings-row__sub">Show check-ins as 18:42 instead of 6:42 pm</div></div>
                  <span className="switch" />
                </div>
                <div className="settings-row">
                  <div><div className="settings-row__title">Compact tables</div><div className="settings-row__sub">Fit more rows on a laptop screen</div></div>
                  <span className="switch" />
                </div>
                <div className="settings-row">
                  <div><div className="settings-row__title">Birthday wishes</div><div className="settings-row__sub">Send an automatic WhatsApp on the member's birthday</div></div>
                  <span className={`switch ${gym.whatsapp.templates.birthday.on ? 'on' : ''}`} onClick={() => store.toggleTemplate('birthday')} />
                </div>
              </div>
            </>
          )}

          {tab === 'appearance' && (
            <div className="card card--pad settings-section">
              <div className="settings-section__title">Appearance</div>
              <div className="settings-section__sub">Pick the accent. The base stays deep black — easy on the eyes at 6am.</div>
              <div className="theme-swatches">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    className={cx('theme-swatch', gym.theme === t.id && 'active')}
                    style={{ '--swatch': t.color }}
                    onClick={() => {
                      setTheme(t.id)
                      store.toast(`${t.label} applied`, 'info')
                    }}
                  >
                    <span className="theme-swatch__dot" />
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="divider" />
              <div className="settings-row">
                <div><div className="settings-row__title">3D cursor</div><div className="settings-row__sub">The wireframe cube follows your mouse. Hidden on touch devices and reduced motion.</div></div>
                <Badge tone="green">Always on</Badge>
              </div>
              <div className="settings-row">
                <div><div className="settings-row__title">Card tilt</div><div className="settings-row__sub">Cards lean toward the pointer with a soft glare</div></div>
                <Badge tone="green">Enabled</Badge>
              </div>
              <div className="settings-row">
                <div><div className="settings-row__title">Background grid</div><div className="settings-row__sub">Subtle blueprint grid behind the content</div></div>
                <Badge tone="green">Enabled</Badge>
              </div>
              <div className="mt-3">
                <div className="card ai-teaser" style={{ maxWidth: 420 }}>
                  <span className="ai-teaser__badge"><Palette /> Theme preview</span>
                  <div className="ai-teaser__title">This is your accent.</div>
                  <div className="ai-teaser__text">Buttons, charts, glows and the cursor cube all follow the accent colour.</div>
                  <div className="row mt-2" style={{ gap: 7 }}>
                    <button className="btn btn--primary btn--sm">Primary</button>
                    <button className="btn btn--outline btn--sm">Outline</button>
                    <span className="badge badge--green">Active</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'whatsapp' && (
            <>
              <div className="card card--pad settings-section">
                <div className="row-between">
                  <div>
                    <div className="settings-section__title">WhatsApp Business</div>
                    <div className="settings-section__sub">Included with your plan · no per-message charge</div>
                  </div>
                  <Badge tone="green">Connected</Badge>
                </div>
                <div className="detail-row"><span className="detail-row__label">Business number</span><span className="detail-row__value mono">{gym.whatsapp.number}</span></div>
                <div className="detail-row"><span className="detail-row__label">Monthly messages used</span><span className="detail-row__value">{gym.whatsapp.used} / {gym.whatsapp.monthlyLimit}</span></div>
                <div className="progress mt-2"><span style={{ width: `${Math.min(100, (gym.whatsapp.used / gym.whatsapp.monthlyLimit) * 100)}%` }} /></div>
              </div>
              <div className="card card--pad settings-section">
                <div className="settings-section__title">Automatic messages</div>
                <div className="settings-section__sub">Switch off anything you would rather send yourself.</div>
                {Object.entries(gym.whatsapp.templates).map(([key, t]) => (
                  <div className="settings-row" key={key}>
                    <div><div className="settings-row__title">{t.label}</div><div className="settings-row__sub">{t.text.slice(0, 86)}…</div></div>
                    <button className={cx('switch', t.on && 'on')} onClick={() => store.toggleTemplate(key)} aria-label={`Toggle ${t.label}`} />
                  </div>
                ))}
              </div>
              <div className="card card--pad settings-section">
                <div className="settings-section__title">Chat support</div>
                <div className="settings-section__sub">A real person answers from the team.</div>
                <div className="row-between">
                  <div className="tiny dim">Mon–Sat, 10am–7pm IST</div>
                  <button className="btn btn--outline btn--sm" onClick={() => window.open('https://wa.me/919707997114', '_blank')}>
                    Open WhatsApp
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'billing' && (
            <>
              <div className="card ai-teaser settings-section" style={{ padding: 22 }}>
                <span className="ai-teaser__badge"><Zap /> Current plan</span>
                <div className="row-between wrap" style={{ marginTop: 10, alignItems: 'flex-end' }}>
                  <div>
                    <div className="plan-card__name" style={{ fontSize: 22 }}>{gym.plan} · everything unlocked</div>
                    <div className="tiny dim">Renews on {fmtDate(gym.planEnds)} · {planDays} days left</div>
                    <div className="row mt-2" style={{ gap: 6 }}>
                      <Badge tone="green">Unlimited members</Badge>
                      <Badge tone="green">WhatsApp included</Badge>
                      <Badge tone="green">AI assistant</Badge>
                    </div>
                  </div>
                  <div className="plan-card__price" style={{ margin: 0 }}>
                    {money(9999)}<span> / year</span>
                  </div>
                </div>
                <div className="row mt-3" style={{ gap: 8 }}>
                  <button className="btn btn--primary" onClick={() => store.toast('Billing portal is not connected yet.', 'info')}>
                    <CreditCard /> Manage billing
                  </button>
                  <button className="btn btn--ghost" onClick={() => setTab('data')}>
                    <Download /> Download invoices
                  </button>
                </div>
              </div>

              <div className="card card--pad settings-section">
                <div className="settings-section__title">Invoices</div>
                <div className="settings-section__sub">Every plan is billed in INR, taxes included.</div>
                {[
                  { id: 'INV-2026-014', date: gym.planEnds, amount: 9999, status: 'Upcoming' },
                  { id: 'INV-2025-014', date: fmtDate(new Date(new Date(gym.planEnds).setFullYear(new Date(gym.planEnds).getFullYear() - 1))), amount: 9999, status: 'Paid' },
                  { id: 'INV-2024-014', date: '12 Dec 2024', amount: 4999, status: 'Paid' },
                ].map((inv) => (
                  <div className="settings-row" key={inv.id}>
                    <div>
                      <div className="settings-row__title mono" style={{ fontSize: 11 }}>{inv.id}</div>
                      <div className="settings-row__sub">{inv.date}</div>
                    </div>
                    <div className="row" style={{ gap: 10 }}>
                      <span className="mono" style={{ fontSize: 11.5 }}>{money(inv.amount)}</span>
                      <Badge tone={inv.status === 'Paid' ? 'green' : 'amber'}>{inv.status}</Badge>
                      <button className="btn btn--ghost btn--sm" onClick={() => store.toast('Invoice download is not ready yet.', 'info')}>
                        <Download />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="card card--pad">
                <div className="settings-section__title">Payment method</div>
                <div className="settings-section__sub">No auto-renewal. Nothing to cancel.</div>
                <div className="row-between">
                  <div className="row" style={{ gap: 9 }}>
                    <span className="kpi__icon"><CreditCard /></span>
                    <div>
                      <div style={{ fontSize: 12 }}>UPI · raihan@okhdfcbank</div>
                      <div className="tiny dim">Used for the last renewal</div>
                    </div>
                  </div>
                  <button className="btn btn--ghost btn--sm" onClick={() => store.toast('Payment method is mocked', 'info')}>Update</button>
                </div>
              </div>
            </>
          )}

          {(tab === 'member-payments' || tab === 'workspace-billing') && (
            <>
              {isOwner && tab === 'member-payments' && (
                <>
                  <div className="card card--pad settings-section">
                    <div className="settings-section__title">Your payment details (for members)</div>
                    <div className="settings-section__sub">Members use this to pay you. Save your UPI ID or a QR image link.</div>
                    <Field label="UPI ID"><input className="input" value={ownerUpi} onChange={(e) => setOwnerUpi(e.target.value)} placeholder="name@bank" /></Field>
                    <Field label="QR image URL"><input className="input" value={ownerQr} onChange={(e) => setOwnerQr(e.target.value)} placeholder="https://..." /></Field>
                    {ownerQr && <img src={ownerQr} alt="QR" style={{ maxWidth: 160, marginTop: 8 }} />}
                    <div className="row mt-2">
                      <button className="btn btn--primary" onClick={async () => { try { const r = await gymApi('workspace', { method: 'POST', body: { owner_upi: ownerUpi, owner_qr: ownerQr } }); setWorkspace(r.workspace); store.toast('Payment details saved') } catch (e) { store.toast(e.message, 'error') } }}>Save</button>
                    </div>
                    <div className="tiny dim mt-2">Gym code for members: <b>{workspace?.join_code}</b></div>
                  </div>

                  <div className="card card--pad settings-section">
                    <div className="settings-section__title">Member payments to verify</div>
                    <div className="settings-section__sub">Members pay you. Check the transaction ID, then approve.</div>
                    {memberPayments.filter((p) => p.status === 'pending').length === 0 && <div className="tiny dim">No pending member payments.</div>}
                    {memberPayments.filter((p) => p.status === 'pending').map((p) => (
                      <div className="settings-row" key={p.id}>
                        <div>
                          <div className="settings-row__title">{money(p.amount)}</div>
                          <div className="settings-row__sub">Txn: {p.txn_id} � {p.created_at?.slice(0, 10)}</div>
                        </div>
                        <div className="row" style={{ gap: 6 }}>
                          <button className="btn btn--primary btn--sm" onClick={async () => { try { await gymApi('member-payment-approve', { method: 'POST', body: { id: p.id } }); store.toast('Payment approved'); const mp = await gymApi('member-payments'); setMemberPayments(mp.payments || []) } catch (e) { store.toast(e.message, 'error') } }}>Approve</button>
                          <button className="btn btn--ghost btn--sm" onClick={async () => { try { await gymApi('member-payment-reject', { method: 'POST', body: { id: p.id } }); store.toast('Payment rejected', 'info'); const mp = await gymApi('member-payments'); setMemberPayments(mp.payments || []) } catch (e) { store.toast(e.message, 'error') } }}>Reject</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
{isOwner && tab === 'workspace-billing' && (
                <div className="card card--pad settings-section">
                    <div className="settings-section__title">Workspace billing (pay the admin)</div>
                    <div className="settings-section__sub">Prices set by admin: Monthly {money(platform?.price_monthly || 0)} · Quarterly {money(platform?.price_quarterly || 0)} · Yearly {money(platform?.price_yearly || 0)}. Paid until: {workspace?.paid_until || 'not paid'}.</div>
                    {platform?.admin_qr && <img src={platform.admin_qr} alt="Admin QR" style={{ maxWidth: 160 }} />}
                    {platform?.admin_upi && <div className="tiny">Admin UPI: {platform.admin_upi}</div>}
                    <Field label="Plan">
                      <select className="input" value={payPlan} onChange={(e) => {
                        const v = e.target.value
                        setPayPlan(v)
                        const price = v === 'monthly' ? platform?.price_monthly : v === 'quarterly' ? platform?.price_quarterly : platform?.price_yearly
                        if (price) setPayAmount(String(price))
                      }}>
                        <option value="monthly">Monthly — {money(platform?.price_monthly || 0)}</option>
                        <option value="quarterly">Quarterly — {money(platform?.price_quarterly || 0)}</option>
                        <option value="yearly">Yearly — {money(platform?.price_yearly || 0)}</option>
                      </select>
                    </Field>
                    <Field label="Transaction ID"><input className="input" value={payTxn} onChange={(e) => setPayTxn(e.target.value)} placeholder="UPI transaction ID" /></Field>
                    <Field label="Amount (INR)"><input className="input" type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></Field>
                    <button className="btn btn--primary" disabled={savingPay} onClick={async () => {
                      setSavingPay(true)
                      try {
                        await gymApi('workspace-payment', { method: 'POST', body: { txn_id: payTxn, amount: Number(payAmount), plan: payPlan } })
                        setPayTxn('')
                        store.toast('Payment submitted. Waiting for admin approval.')
                        const wp = await gymApi('workspace-payments'); setWorkspacePayments(wp.payments || [])
                      } catch (e) { store.toast(e.message, 'error') }
                      finally { setSavingPay(false) }
                    }}>Submit payment</button>
                    <div className="settings-section__title mt-3" style={{ fontSize: 13 }}>Your workspace payments</div>
                    {workspacePayments.length === 0 ? <div className="tiny dim">No payments yet.</div> : workspacePayments.map((p) => (
                      <div className="settings-row" key={p.id}>
                        <div><div className="settings-row__title mono" style={{ fontSize: 11 }}>{p.txn_id}</div><div className="settings-row__sub">{p.created_at?.slice(0, 10)} � {money(p.amount)}</div></div>
                        <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>{p.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}

              {store.auth?.role === 'admin' && tab === 'workspace-billing' && (
                <>
                  <div className="card card--pad settings-section">
                    <div className="settings-section__title">Workspace billing price (owners pay you)</div>
                    <div className="settings-section__sub">Set the price owners pay for their gym workspace. Owners see this and pay via QR.</div>
                    <Field label="Monthly price (INR)"><input className="input" type="number" value={platform?.price_monthly ?? ''} onChange={(e) => setPlatform({ ...platform, price_monthly: Number(e.target.value) })} /></Field>
                    <Field label="Quarterly price (INR)"><input className="input" type="number" value={platform?.price_quarterly ?? ''} onChange={(e) => setPlatform({ ...platform, price_quarterly: Number(e.target.value) })} /></Field>
                    <Field label="Yearly price (INR)"><input className="input" type="number" value={platform?.price_yearly ?? ''} onChange={(e) => setPlatform({ ...platform, price_yearly: Number(e.target.value) })} /></Field>
                    <Field label="Admin UPI ID"><input className="input" value={platform?.admin_upi || ''} onChange={(e) => setPlatform({ ...platform, admin_upi: e.target.value })} placeholder="name@bank" /></Field>
                    <Field label="Admin QR image URL"><input className="input" value={platform?.admin_qr || ''} onChange={(e) => setPlatform({ ...platform, admin_qr: e.target.value })} placeholder="https://..." /></Field>
                    {platform?.admin_qr && <img src={platform.admin_qr} alt="Admin QR" style={{ maxWidth: 160, marginTop: 8 }} />}
                    <div className="row mt-2">
                      <button className="btn btn--primary" onClick={async () => { try { const r = await gymApi('platform', { method: 'POST', body: { price_monthly: platform.price_monthly, price_quarterly: platform.price_quarterly, price_yearly: platform.price_yearly, admin_upi: platform.admin_upi, admin_qr: platform.admin_qr } }); setPlatform(r.settings); store.toast('Platform billing saved') } catch (e) { store.toast(e.message, 'error') } }}>Save</button>
                    </div>
                  </div>

                  <div className="card card--pad settings-section">
                    <div className="settings-section__title">Owner payments to verify</div>
                    <div className="settings-section__sub">Owners pay you for their workspace. Check the transaction ID, then approve.</div>
                    {workspacePayments.filter((p) => p.status === 'pending').length === 0 && <div className="tiny dim">No pending owner payments.</div>}
                    {workspacePayments.filter((p) => p.status === 'pending').map((p) => (
                      <div className="settings-row" key={p.id}>
                        <div>
                          <div className="settings-row__title">{money(p.amount)}</div>
                          <div className="settings-row__sub">Txn: {p.txn_id} · {p.created_at?.slice(0, 10)} · workspace {String(p.workspace_id).slice(0, 8)}</div>
                        </div>
                        <div className="row" style={{ gap: 6 }}>
                          <button className="btn btn--primary btn--sm" onClick={async () => { try { await gymApi('workspace-payment-approve', { method: 'POST', body: { id: p.id } }); store.toast('Payment approved'); const wp = await gymApi('workspace-payments'); setWorkspacePayments(wp.payments || []) } catch (e) { store.toast(e.message, 'error') } }}>Approve</button>
                          <button className="btn btn--ghost btn--sm" onClick={async () => { try { await gymApi('workspace-payment-reject', { method: 'POST', body: { id: p.id } }); store.toast('Payment rejected', 'info'); const wp = await gymApi('workspace-payments'); setWorkspacePayments(wp.payments || []) } catch (e) { store.toast(e.message, 'error') } }}>Reject</button>
                        </div>
                      </div>
                    ))}
                    <div className="settings-section__title mt-3" style={{ fontSize: 13 }}>All owner payments</div>
                    {workspacePayments.map((p) => (
                      <div className="settings-row" key={p.id}>
                        <div className="settings-row__title mono" style={{ fontSize: 11 }}>{p.txn_id}</div>
                        <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'amber'}>{p.status}</Badge>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}

          {tab === 'data' && (
            <>
              <div className="card card--pad settings-section">
                <div className="settings-section__title">Backup & restore</div>
                <div className="settings-section__sub">Your gym data lives in this browser. Download a backup before clearing site data.</div>
                <div className="row wrap">
                  <button className="btn btn--primary" onClick={exportData}>
                    <Download /> Download JSON backup
                  </button>
                  <label className="btn btn--ghost" style={{ cursor: 'pointer' }}>
                    <Upload /> Import backup
                    <input type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={handleFile} />
                  </label>
                  <button className="btn btn--ghost" onClick={() => store.toast('Members, payments and payroll CSVs are on their pages', 'info')}>
                    <Database /> CSV exports
                  </button>
                </div>
                <div className="hint mt-2">The backup includes members, payments, expenses, staff, attendance, enquiries, PT packs, devices and settings.</div>
              </div>

              <div className="card card--pad settings-section">
                <div className="settings-section__title">Storage</div>
                <div className="settings-section__sub">Where the app keeps your gym data.</div>
                <div className="detail-row"><span className="detail-row__label">Browser storage</span><span className="detail-row__value">{Math.round(JSON.stringify(store).length / 1024)} KB</span></div>
                <div className="detail-row"><span className="detail-row__label">Members</span><span className="detail-row__value">{store.members.length}</span></div>
                <div className="detail-row"><span className="detail-row__label">Payments</span><span className="detail-row__value">{store.payments.length}</span></div>
                <div className="detail-row"><span className="detail-row__label">Attendance records</span><span className="detail-row__value">{store.memberAttendance.length}</span></div>
              </div>

            </>
          )}
        </div>
      </div>
    </div>
  )
}
