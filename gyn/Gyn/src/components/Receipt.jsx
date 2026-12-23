import { Copy, Download, Printer, Share2 } from 'lucide-react'
import { Modal } from './ui'
import { useStore } from '../store'
import { downloadFile, fmtDate, money, statusOf } from '../lib/utils'

const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

function twoDigits(n) {
  if (n < 20) return ones[n]
  return `${tens[Math.floor(n / 10)]}${n % 10 ? `-${ones[n % 10]}` : ''}`
}

function amountWords(num) {
  const n = Math.round(Number(num) || 0)
  if (!n) return 'Zero rupees'
  const parts = []
  const crore = Math.floor(n / 10000000)
  const lakh = Math.floor((n % 10000000) / 100000)
  const thousand = Math.floor((n % 100000) / 1000)
  const hundred = Math.floor((n % 1000) / 100)
  const rest = n % 100
  if (crore) parts.push(`${twoDigits(crore)} crore`)
  if (lakh) parts.push(`${twoDigits(lakh)} lakh`)
  if (thousand) parts.push(`${twoDigits(thousand)} thousand`)
  if (hundred) parts.push(`${ones[hundred]} hundred`)
  if (rest) parts.push(twoDigits(rest))
  return `${parts.join(' ')} rupees`
}

export function ReceiptContent({ payment, member, gym, plan }) {
  if (!payment) return null
  const total = Number(payment.amount) || 0
  const discount = Number(payment.discount) || 0
  const base = total + discount
  return (
    <div className="receipt" id="print-receipt">
      <div className="receipt__head">
        <div>
          <div className="receipt__logo">{gym.name}</div>
          <div className="receipt__gym">
            {gym.address}
            <br />
            {gym.phone} · {gym.email}
            {gym.gstin ? <><br />GSTIN: {gym.gstin}</> : null}
          </div>
        </div>
        <div className="receipt__no">
          RECEIPT
          <b>#{payment.receiptNo}</b>
          {fmtDate(payment.date)}
        </div>
      </div>
      <div className="receipt__meta">
        <div>
          <div className="receipt__label">Received from</div>
          <div className="receipt__value">{member?.name || 'Member'}</div>
          <div style={{ fontSize: 9.5, color: '#607a6e' }}>{member?.phone}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="receipt__label">Payment method</div>
          <div className="receipt__value">{payment.method}</div>
          <div style={{ fontSize: 9.5, color: '#607a6e' }}>Paid · {statusOf(member || {}) === 'expired' ? 'Renewal due' : 'Active'}</div>
        </div>
      </div>
      <table className="receipt__table">
        <thead>
          <tr>
            <th>Description</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              {payment.type === 'pt' ? 'Personal training package' : payment.type === 'addon' ? 'Add-on / locker' : plan ? `${plan.name} membership` : 'Membership'}
              <div style={{ fontSize: 8.5, color: '#7c9187' }}>
                {payment.type === 'membership' ? `Valid till ${fmtDate(member?.expiry)}` : 'One-time purchase'}
              </div>
            </td>
            <td>{money(base)}</td>
          </tr>
          {discount > 0 && (
            <tr>
              <td style={{ color: '#4f7a64' }}>Discount{payment.note ? ` · ${payment.note}` : ''}</td>
              <td style={{ color: '#1f8f5f' }}>-{money(discount)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <div className="receipt__total">
        Total paid
        <b>{money(total)}</b>
      </div>
      <div className="receipt__total" style={{ paddingTop: 2, justifyContent: 'space-between' }}>
        <span style={{ textTransform: 'capitalize' }}>{amountWords(total)} only</span>
        <span>Balance dues: {money(member?.dues || 0)}</span>
      </div>
      <div className="receipt__foot">
        Thank you for training with us. This is a computer-generated receipt.
        <br />
        {gym.name} · Made with GymLedger Neo
      </div>
    </div>
  )
}

export function ReceiptModal({ payment, onClose, member: memberProp, gym: gymProp, plan: planProp }) {
  const store = useStore()
  const member = memberProp || store.members.find((m) => m.id === payment?.memberId)
  const plan = planProp || store.plans.find((p) => p.id === (payment?.planId || member?.planId))
  const gym = gymProp || store.gym

  if (!payment) return null

  const text = `Receipt ${payment.receiptNo}\n${gym.name}\n${fmtDate(payment.date)}\nMember: ${member?.name}\nAmount: ${money(payment.amount)} (${payment.method})\nPlan: ${plan?.name || payment.type}`

  return (
    <Modal
      open
      onClose={onClose}
      title="Payment receipt"
      sub={`${payment.receiptNo} · ${fmtDate(payment.date)}`}
      footer={
        <>
          <button
            className="btn btn--ghost"
            onClick={() => {
              navigator.clipboard?.writeText(text)
              store.toast('Receipt copied to clipboard', 'info')
            }}
          >
            <Copy /> Copy
          </button>
          <button
            className="btn btn--ghost"
            onClick={() => downloadFile(`${payment.receiptNo}.txt`, text)}
          >
            <Download /> Download
          </button>
          <button className="btn btn--primary" onClick={() => window.print()}>
            <Printer /> Print / PDF
          </button>
        </>
      }
    >
      <ReceiptContent payment={payment} member={member} gym={gym} plan={plan} />
      <div className="row no-print" style={{ marginTop: 12, justifyContent: 'center', color: 'var(--muted-2)', fontSize: 10.5 }}>
        <Share2 size={12} /> Tip: Print → “Save as PDF” gives you a shareable receipt.
      </div>
    </Modal>
  )
}
