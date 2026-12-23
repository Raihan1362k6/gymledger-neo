import { useEffect, useMemo, useState } from 'react'
import { IndianRupee, ReceiptIndianRupee, RotateCw, Wallet } from 'lucide-react'
import { useStore } from '../store'
import { Field, Modal } from './ui'
import { ReceiptModal } from './Receipt'
import { fmtShortDate, iso, money, statusOf } from '../lib/utils'

export default function PaymentForm({
  open,
  onClose,
  presetMemberId = '',
  defaultRenew = false,
  defaultType = 'membership',
  defaultAmount = null,
}) {
  const store = useStore()
  const { members, plans } = store
  const [receipt, setReceipt] = useState(null)
  const [memberId, setMemberId] = useState(presetMemberId)
  const [type, setType] = useState(defaultType)
  const [planId, setPlanId] = useState('')
  const [amount, setAmount] = useState('')
  const [discount, setDiscount] = useState('')
  const [method, setMethod] = useState('UPI')
  const [date, setDate] = useState(iso())
  const [note, setNote] = useState('')
  const [renew, setRenew] = useState(defaultRenew)

  const member = useMemo(() => members.find((m) => m.id === memberId), [members, memberId])
  const plan = useMemo(() => plans.find((p) => p.id === (planId || member?.planId)) || plans[0], [plans, planId, member])

  useEffect(() => {
    if (!open) return
    setReceipt(null)
    const m = members.find((x) => x.id === presetMemberId) || members[0]
    setMemberId(presetMemberId || m?.id || '')
    setType(defaultType)
    setPlanId(m?.planId || plans[0]?.id)
    setAmount(String(defaultAmount ?? plans.find((p) => p.id === (m?.planId || plans[0]?.id))?.price ?? ''))
    setDiscount('')
    setMethod('UPI')
    setDate(iso())
    setNote('')
    setRenew(defaultRenew || statusOf(m || {}) === 'expired')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetMemberId])

  const pickMember = (id) => {
    setMemberId(id)
    const m = members.find((x) => x.id === id)
    if (m) {
      setPlanId(m.planId)
      if (type === 'membership') setAmount(String(plans.find((p) => p.id === m.planId)?.price ?? ''))
      setRenew(statusOf(m) === 'expired')
    }
  }

  const pickType = (next) => {
    setType(next)
    if (next === 'membership') setAmount(String(plan?.price ?? 1200))
    if (next === 'pt') setAmount('8000')
    if (next === 'addon') setAmount('800')
  }

  const pickPlan = (id) => {
    setPlanId(id)
    if (type === 'membership') setAmount(String(plans.find((p) => p.id === id)?.price ?? ''))
  }

  const save = () => {
    if (!memberId || !Number(amount)) return
    const payment = store.recordPayment({
      memberId,
      planId,
      amount: Number(amount),
      discount: Number(discount) || 0,
      method,
      type,
      date,
      note,
      renew: type === 'membership' && renew,
    })
    if (payment) setReceipt(payment)
  }

  if (receipt) {
    return (
      <ReceiptModal
        payment={receipt}
        onClose={() => {
          setReceipt(null)
          onClose?.()
        }}
      />
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record a payment"
      sub="Cash, UPI, card or bank transfer — receipt included"
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn--primary" onClick={save} disabled={!memberId || !Number(amount)}>
            <ReceiptIndianRupee /> Save & view receipt
          </button>
        </>
      }
    >
      <div className="form-grid">
        <Field label="Member" className="span-2">
          <select className="select" value={memberId} onChange={(e) => pickMember(e.target.value)}>
            <option value="">Select a member</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {plans.find((p) => p.id === m.planId)?.name} · exp {fmtShortDate(m.expiry)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Payment for">
          <select className="select" value={type} onChange={(e) => pickType(e.target.value)}>
            <option value="membership">Membership</option>
            <option value="pt">PT package</option>
            <option value="addon">Add-on / locker</option>
          </select>
        </Field>
        <Field label="Plan">
          <select className="select" value={planId || plan?.id || ''} onChange={(e) => pickPlan(e.target.value)} disabled={type !== 'membership'}>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {money(p.price)}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Amount received" hint={member?.dues > 0 ? `${member.name} has ${money(member.dues)} in dues` : 'INR'}>
          <div className="input-icon">
            <IndianRupee />
            <input
              className="input"
              type="number"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
            />
          </div>
        </Field>
        <Field label="Discount (optional)">
          <div className="input-icon">
            <IndianRupee />
            <input
              className="input"
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="0"
            />
          </div>
        </Field>

        <Field label="Method">
          <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option>UPI</option>
            <option>Cash</option>
            <option>Card</option>
            <option>Bank transfer</option>
          </select>
        </Field>
        <Field label="Payment date">
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>

        <Field label="Note" className="span-2">
          <input
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional · e.g. part payment, renewal, referral discount"
          />
        </Field>
      </div>

      {type === 'membership' && (
        <button
          type="button"
          className="settings-row"
          style={{ width: '100%', background: 'none', border: '0', borderTop: '1px solid var(--line)', textAlign: 'left', marginTop: 14, cursor: 'pointer' }}
          onClick={() => setRenew((r) => !r)}
        >
          <span>
            <span className="settings-row__title row" style={{ gap: 6 }}>
              <RotateCw size={13} style={{ color: 'var(--accent)' }} /> Extend the membership
            </span>
            <span className="settings-row__sub">
              {member
                ? `New expiry: ${fmtShortDate(
                    (() => {
                      const d = new Date(member.expiry)
                      const base = d > new Date() ? d : new Date()
                      base.setMonth(base.getMonth() + Number(plan?.months || 1))
                      return base
                    })(),
                  )}`
                : 'Calculated from the plan duration'}
            </span>
          </span>
          <span className={`switch ${renew ? 'on' : ''}`} />
        </button>
      )}

      {member?.dues > 0 && (
        <button
          type="button"
          className="row-between"
          style={{
            width: '100%',
            marginTop: 10,
            padding: '9px 11px',
            borderRadius: 9,
            border: '1px solid rgba(var(--red-rgb),.25)',
            background: 'rgba(var(--red-rgb),.06)',
            color: 'var(--red)',
            fontSize: 11,
            cursor: 'pointer',
            textAlign: 'left',
          }}
          onClick={() => {
            setAmount(String(member.dues))
            setNote('Outstanding dues cleared')
            setRenew(false)
          }}
        >
          <span className="row" style={{ gap: 6 }}>
            <Wallet size={13} /> Clear outstanding dues · {money(member.dues)}
          </span>
          <span className="tiny">Autofill</span>
        </button>
      )}
    </Modal>
  )
}
