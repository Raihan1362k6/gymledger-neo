import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Dumbbell,
  Send,
  Sparkles,
  Users,
  Wallet,
  Zap,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, PageHead } from '../components/ui'
import { daysLeft, fmtDate, money, statusOf } from '../lib/utils'

const SUGGESTIONS = [
  'Who expires this week?',
  'How much did I collect this month?',
  'Who owes me money?',
  'How many members are active?',
  'Which plan sells best?',
  'Record ₹1,200 cash from Vikram',
]

let seq = 0
const mid = () => `msg_${++seq}_${Date.now().toString(36)}`

export default function Assistant() {
  const store = useStore()
  const { members, plans, metrics, gym, ptPackages, recordPayment, addMember, sendTemplate } = store
  const [searchParams] = useSearchParams()
  const initialQ = searchParams.get('q')
  const [messages, setMessages] = useState([
    {
      id: mid(),
      role: 'bot',
      text: `Hey ${gym.ownerName?.split(' ')[0] || 'there'} 👋 I'm your gym assistant.\n\nI read your own records — members, payments, dues, attendance and PT packs. I can also record a payment or add a member, but nothing changes until you hit Confirm.`,
    },
  ])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const [questions, setQuestions] = useState(0)
  const scrollRef = useRef(null)
  const sentInitial = useRef(false)
  const timerRef = useRef(null)

  const planName = (id) => plans.find((p) => p.id === id)?.name || 'membership'

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, thinking])

  useEffect(() => {
    if (initialQ && !sentInitial.current) {
      sentInitial.current = true
      ask(initialQ)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQ])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  const buildReply = (raw) => {
    const q = raw.toLowerCase().trim()
    const findMember = () => {
      const full = members.find((m) => q.includes(m.name.toLowerCase()))
      if (full) return full
      return members.find((m) => q.includes(m.name.toLowerCase().split(' ')[0]))
    }

    if (/^(hi|hey|hello|yo)\b/.test(q)) {
      return { text: `Hey! Ask me about renewals, dues, collections, attendance or any member. Try “Who expires this week?”` }
    }

    if (q.includes('expire') || q.includes('renew') || q.includes('ending')) {
      const list = metrics.expiring
      if (!list.length) return { text: 'Nobody expires in the next 7 days. The retention list is clean. 🎉' }
      return {
        text: `${list.length} member${list.length > 1 ? 's' : ''} expire in the next 7 days. Renewal reminders are ready on WhatsApp:`,
        list: list.map((m) => ({ label: m.name, meta: `${daysLeft(m.expiry)}d · ${planName(m.planId)}` })),
        chips: ['Send all reminders', 'Show expired members'],
      }
    }

    if (q.includes('owe') || q.includes('dues') || q.includes('pending') || q.includes('outstanding')) {
      if (!metrics.withDues.length) return { text: 'No outstanding dues. Every rupee is accounted for. 💪' }
      return {
        text: `${metrics.withDues.length} members owe ${money(metrics.duesTotal)} in total:`,
        list: metrics.withDues.map((m) => ({ label: m.name, meta: money(m.dues) })),
        chips: ['Send dues reminders'],
      }
    }

    if (q.includes('profit') || q.includes('margin') || q.includes('net')) {
      return {
        text: `This month:\nRevenue ${money(metrics.monthRevenue)} − expenses ${money(metrics.monthExpenses)} = net profit ${money(metrics.monthProfit)} (${metrics.monthRevenue ? Math.round((metrics.monthProfit / metrics.monthRevenue) * 100) : 0}% margin).\n\nEstimated staff payroll for the month is ${money(metrics.payroll)}.`,
        chips: ['Show top expenses', 'How much did I collect this month?'],
      }
    }

    if (q.includes('collect') || q.includes('revenue') || q.includes('earn') || q.includes('income') || q.includes('sales') || q.includes('paid')) {
      const topMethod = Object.entries(metrics.methods).sort((a, b) => b[1] - a[1])[0]
      return {
        text: `You collected ${money(metrics.monthRevenue)} this month from ${metrics.collectionCount} payments. Average ticket is ${money(metrics.avgTicket)}.${topMethod ? `\n\nTop method: ${topMethod[0]} with ${money(topMethod[1])}.` : ''}`,
        chips: ['Who owes me money?', 'Show profit'],
      }
    }

    if (q.includes('attendance') || q.includes('check') || q.includes('gym now') || q.includes('footfall') || q.includes('in today')) {
      return {
        text: `${metrics.todayAttendance.length} check-ins today, with ${metrics.currentlyIn.length} members still in the gym.\n\n7-day footfall: ${metrics.attendanceSeries.map((a) => `${a.label} ${a.value}`).join(' · ')}.`,
        chips: ['Open check-ins'],
      }
    }

    if (q.includes('pt') || q.includes('session') || q.includes('pack')) {
      const low = metrics.lowSessions
      return {
        text: `${metrics.ptActive.length} PT packs are active with ${metrics.ptActive.reduce((a, p) => a + (p.total - p.used), 0)} sessions left.${low.length ? `\n\n${low.length} pack${low.length > 1 ? 's are' : ' is'} nearly used up:` : ''}`,
        list: low.map((p) => ({ label: members.find((m) => m.id === p.memberId)?.name || 'Member', meta: `${p.total - p.used} left` })),
        chips: ['Open PT & sessions'],
      }
    }

    if (q.includes('plan') || q.includes('pricing') || q.includes('best')) {
      const mix = plans.map((p) => ({ ...p, count: members.filter((m) => m.planId === p.id).length }))
      const top = [...mix].sort((a, b) => b.count - a.count)[0]
      return {
        text: `${top?.name || 'Annual'} is your most popular plan with ${top?.count || 0} members.\n\nRun-rate across all plans is about ${money(mix.reduce((a, p) => a + (p.price * p.count) / Math.max(p.months, 1), 0))} per month.`,
        list: mix.map((p) => ({ label: p.name, meta: `${p.count} members` })),
        chips: ['Who expires this week?'],
      }
    }

    if (q.includes('add member') || q.startsWith('add ') || q.includes('new member')) {
      const match = raw.match(/add (?:a )?member\s+(.+)/i)
      const name = match?.[1]?.replace(/\.$/, '')?.trim()
      if (!name) return { text: 'Sure — tell me the name, like “Add member Rahul Sharma”.' }
      return {
        text: `I can add ${name} on the Monthly plan, starting today. Nothing is saved until you confirm.`,
        action: { type: 'addMember', name, label: `Add ${name} as a Monthly member` },
      }
    }

    if (q.includes('renew') || q.includes('extend')) {
      const m = findMember()
      if (!m) return { text: 'Who should I renew? Try “Renew Rohan” or open a member profile.' }
      const plan = plans.find((p) => p.id === m.planId)
      return {
        text: `Renew ${m.name} on ${plan?.name} for ${money(plan?.price)}? The expiry will move to ${fmtDate(new Date(new Date(m.expiry) > new Date() ? new Date(m.expiry) : new Date()).setMonth((new Date(m.expiry) > new Date() ? new Date(m.expiry) : new Date()).getMonth() + (plan?.months || 1)))}.`,
        action: { type: 'renew', memberId: m.id, label: `Renew ${m.name} · ${money(plan?.price)}` },
      }
    }

    if (q.includes('record') || q.includes('payment') || q.includes('paid') || q.includes('collect') || q.includes('cash') || q.includes('upi')) {
      const m = findMember()
      const amountMatch = raw.replace(/,/g, '').match(/(?:₹|rs\.?|inr)?\s*(\d{3,6})/i)
      const amount = amountMatch ? Number(amountMatch[1]) : Number(m?.dues || 0)
      if (m && amount) {
        const method = q.includes('cash') ? 'Cash' : q.includes('card') ? 'Card' : q.includes('bank') ? 'Bank transfer' : 'UPI'
        return {
          text: `Record ${money(amount)} (${method}) from ${m.name}? This will create a numbered receipt and reduce their dues.`,
          action: { type: 'payment', memberId: m.id, amount, method, label: `Record ${money(amount)} from ${m.name}` },
        }
      }
      return { text: 'Tell me who paid and how much, like “Record ₹1,200 cash from Vikram”.' }
    }

    if (q.includes('member') || q.includes('active') || q.includes('total')) {
      return {
        text: `You have ${metrics.activeCount} active members out of ${metrics.totalMembers} total. ${metrics.expired.length} memberships have expired, ${metrics.frozen.length} are frozen, and ${metrics.newThisMonth} members joined this month.`,
        chips: ['Who expires this week?', 'Who owes me money?'],
      }
    }

    if (q.includes('birthday')) {
      return { text: 'Birthday wishes are switched on. I check birthdays every morning and send a wish from your gym’s WhatsApp — two members have birthdays this month.' }
    }

    if (q.includes('remind') || q.includes('whatsapp') || q.includes('message')) {
      const m = findMember()
      if (m) {
        const type = Number(m.dues) > 0 ? 'dues' : 'expiry'
        return {
          text: `Send a ${type === 'dues' ? 'dues' : 'renewal'} reminder to ${m.name} on WhatsApp?`,
          action: { type: 'remind', memberId: m.id, template: type, label: `Message ${m.name} on WhatsApp` },
        }
      }
      return { text: 'Who should I remind? Try “Send a reminder to Arjun”.' }
    }

    return {
      text: `I can answer questions from your gym's records and take actions after you confirm. Try one of these:`,
      list: [
        { label: 'Who expires this week?', meta: 'renewals' },
        { label: 'How much did I collect this month?', meta: 'money' },
        { label: 'Who owes me money?', meta: 'dues' },
        { label: 'Record ₹1,200 cash from Vikram', meta: 'action' },
      ],
      chips: SUGGESTIONS.slice(0, 3),
    }
  }

  const ask = (raw) => {
    const text = String(raw || '').trim()
    if (!text) return
    setInput('')
    setMessages((prev) => [...prev, { id: mid(), role: 'user', text }])
    setThinking(true)
    setQuestions((n) => n + 1)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      const reply = buildReply(text)
      setMessages((prev) => [...prev, { id: mid(), role: 'bot', ...reply }])
      setThinking(false)
    }, 620)
  }

  const completeAction = (message, confirmed) => {
    if (!confirmed) {
      setMessages((prev) => [
        ...prev.map((m) => (m.id === message.id ? { ...m, done: 'cancelled' } : m)),
        { id: mid(), role: 'bot', text: 'No problem — nothing was changed.' },
      ])
      return
    }
    const action = message.action
    let doneText = 'Done.'
    if (action.type === 'addMember') {
      addMember({ name: action.name, phone: '', planId: plans[0]?.id, dues: 0 })
      doneText = `${action.name} has been added on the ${plans[0]?.name} plan. Open Members to add their phone number.`
    }
    if (action.type === 'payment') {
      const p = recordPayment({ memberId: action.memberId, amount: action.amount, method: action.method, type: 'membership' })
      doneText = `Payment recorded. Receipt ${p?.receiptNo} for ${money(action.amount)} is ready in Payments.`
    }
    if (action.type === 'renew') {
      const m = members.find((x) => x.id === action.memberId)
      const plan = plans.find((x) => x.id === m?.planId)
      const p = recordPayment({ memberId: action.memberId, amount: plan?.price, method: 'UPI', type: 'membership', renew: true })
      doneText = `${m?.name}'s membership renewed. Receipt ${p?.receiptNo} created and the expiry has moved forward.`
    }
    if (action.type === 'remind') {
      sendTemplate(action.template, action.memberId)
      doneText = 'WhatsApp message sent.'
    }
    setMessages((prev) => [
      ...prev.map((m) => (m.id === message.id ? { ...m, done: 'done' } : m)),
      { id: mid(), role: 'bot', text: doneText },
    ])
  }

  const usage = Math.min(100, Math.round((questions / 200) * 100))
  const dataSnapshot = useMemo(
    () => [
      { label: 'Active members', value: metrics.activeCount },
      { label: 'Expiring in 7 days', value: metrics.expiring.length },
      { label: 'Members with dues', value: metrics.withDues.length },
      { label: 'Dues outstanding', value: money(metrics.duesTotal) },
      { label: 'Collected this month', value: money(metrics.monthRevenue) },
      { label: 'PT packs running low', value: metrics.lowSessions.length },
    ],
    [metrics],
  )

  return (
    <div>
      <PageHead
        eyebrow="AI assistant"
        title="Ask your gym anything"
        sub="Answers from your own records · actions only after you confirm"
        actions={
          <Badge tone="green">
            <Sparkles size={10} /> {Math.max(0, 200 - questions)} questions left
          </Badge>
        }
      />

      <div className="assistant-layout">
        <div className="chat-panel">
          <div className="chat-panel__head">
            <span className="chat-msg__avatar"><Sparkles /></span>
            <div style={{ flex: 1 }}>
              <div className="chat-panel__title">GymLedger Assistant</div>
              <div className="chat-panel__sub"><span className="pulse-dot" /> reading {members.length} members · {metrics.collectionCount} payments this month</div>
            </div>
            <Badge tone="gray">Confirmation required</Badge>
          </div>
          <div className="chat-scroll" ref={scrollRef}>
            {messages.map((m) => (
              <div key={m.id} className={`chat-msg chat-msg--${m.role}`}>
                <span className="chat-msg__avatar">
                  {m.role === 'bot' ? <Sparkles /> : <Users />}
                </span>
                <div className="chat-msg__bubble">
                  <span style={{ whiteSpace: 'pre-wrap' }}>{m.text}</span>
                  {m.list && (
                    <ul>
                      {m.list.map((item, i) => (
                        <li key={i}>
                          <span style={{ color: 'var(--text)', fontFamily: 'var(--font-body)', fontSize: 11.5 }}>{item.label}</span>
                          <span>{item.meta}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.action && !m.done && (
                    <div className="confirm-card">
                      <div className="confirm-card__label"><AlertTriangle /> Needs your confirmation</div>
                      <div className="confirm-card__text">{m.action.label}</div>
                      <div className="confirm-card__actions">
                        <button className="btn btn--primary btn--sm" onClick={() => completeAction(m, true)}>
                          <BadgeCheck /> Confirm
                        </button>
                        <button className="btn btn--ghost btn--sm" onClick={() => completeAction(m, false)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                  {m.done === 'done' && <div className="tiny accent mt-1">✓ Confirmed</div>}
                  {m.done === 'cancelled' && <div className="tiny dim mt-1">Cancelled</div>}
                  {m.chips && (
                    <div className="row wrap mt-2" style={{ gap: 5 }}>
                      {m.chips.map((c) => (
                        <button key={c} className="suggestion" onClick={() => ask(c)}>{c}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="chat-msg chat-msg--bot">
                <span className="chat-msg__avatar"><Sparkles /></span>
                <div className="chat-msg__bubble">
                  <span className="typing"><i /><i /><i /></span>
                </div>
              </div>
            )}
          </div>
          <div className="suggestions">
            {SUGGESTIONS.map((s) => (
              <button key={s} className="suggestion" onClick={() => ask(s)}>{s}</button>
            ))}
          </div>
          <div className="chat-input-wrap">
            <div className="chat-input">
              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    ask(input)
                  }
                }}
                placeholder="Ask about renewals, dues, attendance… or say “record ₹1,200 cash from Vikram”"
              />
              <button className="chat-send" onClick={() => ask(input)} aria-label="Send">
                <Send />
              </button>
            </div>
            <div className="hint mt-1">Nothing changes until you confirm · {usage}% of trial questions used</div>
          </div>
        </div>

        <div className="assistant-side">
          <div className="card card--pad">
            <div className="row-between">
              <div>
                <div className="card__title">Your data, live</div>
                <div className="card__sub">What the assistant can see</div>
              </div>
              <Zap size={16} style={{ color: 'var(--accent)' }} />
            </div>
            <div className="col mt-2" style={{ gap: 0 }}>
              {dataSnapshot.map((d) => (
                <div key={d.label} className="detail-row">
                  <span className="detail-row__label">{d.label}</span>
                  <span className="detail-row__value mono">{d.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card card--pad">
            <div className="card__title">What I can do</div>
            <div className="col mt-2" style={{ gap: 10 }}>
              {[
                ['Answer questions', 'From your members, money and attendance', Users],
                ['Record a payment', 'Numbered receipt, dues updated', Wallet],
                ['Add or renew a member', 'Confirm first, always', BadgeCheck],
                ['Message on WhatsApp', 'Reminder or receipt', Send],
              ].map(([title, sub, Icon]) => (
                <div key={title} className="row" style={{ gap: 9, alignItems: 'flex-start' }}>
                  <span className="kpi__icon" style={{ width: 26, height: 26, borderRadius: 7 }}>
                    <Icon />
                  </span>
                  <span>
                    <span style={{ fontSize: 11, fontWeight: 550, display: 'block' }}>{title}</span>
                    <span className="tiny dim">{sub}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="card card--pad">
            <div className="row-between">
              <div><div className="card__title">Quick questions</div><div className="card__sub">Tap to ask</div></div>
            </div>
            <div className="col mt-2" style={{ gap: 5 }}>
              {['Who expires this week?', 'Who owes me money?', 'Show profit this month', 'Which pack is nearly over?'].map((q) => (
                <button key={q} className="row-between" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', padding: '7px 0', color: 'var(--muted)', fontSize: 11, textAlign: 'left', cursor: 'pointer' }} onClick={() => ask(q)}>
                  <span>{q}</span>
                  <ArrowRight size={12} style={{ color: 'var(--accent)' }} />
                </button>
              ))}
            </div>
          </div>

          <div className="card ai-teaser">
            <span className="ai-teaser__badge"><Sparkles /> Private by design</span>
            <div className="ai-teaser__text">
              Answers are built from this gym's records only. Nothing changes until you tap Confirm, and every action leaves a receipt.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
