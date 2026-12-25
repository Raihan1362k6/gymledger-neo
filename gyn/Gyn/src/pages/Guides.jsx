import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Dumbbell,
  Fingerprint,
  MessageCircle,
  ReceiptIndianRupee,
  Search,
  Sparkles,
  Upload,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { PageHead } from '../components/ui'
import { cx } from '../lib/utils'

const GUIDES = [
  {
    category: 'Members',
    icon: UserPlus,
    items: [
      {
        title: 'Add a member in under a minute',
        steps: [
          'Open Members and tap Add member.',
          'Enter the name and phone, then choose a plan. The expiry is calculated from the plan duration.',
          'Set the start date and any opening dues, then save.',
          'Tap the member row to open their profile: renew, collect dues, freeze or message them from there.',
        ],
      },
      {
        title: 'Import members from Excel or Google Sheets',
        steps: [
          'Save your sheet as a .csv file with columns: name, phone, plan, expiry, dues.',
          'In Members, choose Import and paste the rows or use the sample CSV.',
          'Check the detected row count, then tap Import members.',
          'Unknown plan names fall back to Monthly. Create plans first to get expiries right.',
        ],
      },
      {
        title: 'Renew, freeze or unfreeze a membership',
        steps: [
          'Open the member profile and tap Renew plan.',
          'The new expiry is worked out from the existing expiry (or today if it has passed).',
          'Freezing stops the clock; unfreezing moves the expiry forward by the exact days frozen.',
          'Every renewal creates a numbered receipt automatically.',
        ],
      },
    ],
  },
  {
    category: 'Payments',
    icon: ReceiptIndianRupee,
    items: [
      {
        title: 'Record a payment and send a receipt',
        steps: [
          'Tap Record payment from the dashboard, Payments page or a member profile.',
          'Choose the member, what they are paying for, the amount and the method.',
          'Add a discount with a reason if needed. The balance stays as dues.',
          'Save to create a numbered receipt. Print it, save as PDF or copy the text for WhatsApp.',
        ],
      },
      {
        title: 'Collect outstanding dues',
        steps: [
          'Filter Members by Has dues, or open the dues card on Payments.',
          'Open the member and tap Collect dues. The amount is prefilled.',
          'Record the payment; dues reduce automatically.',
          'Send a dues reminder on WhatsApp before calling — it works.',
        ],
      },
      {
        title: 'Edit or delete a payment',
        steps: [
          'Open Payments and find the receipt.',
          'Tap the eye icon to view, or the bin icon to delete.',
          'Deleting a receipt removes it from your books. Prefer recording a refund entry for audits.',
        ],
      },
    ],
  },
  {
    category: 'Attendance',
    icon: Fingerprint,
    items: [
      {
        title: 'Check members in with the gym QR',
        steps: [
          'Open Check-ins and simulate a scan, or share the door QR with members.',
          'Expired and frozen members are blocked at the door.',
          'Forgotten check-outs close automatically after two hours.',
          'Use the Out button on the live feed to close a session manually.',
        ],
      },
      {
        title: 'Connect an eSSL or ZKTeco fingerprint machine',
        steps: [
          'Go to Devices and add the machine with its model and serial number.',
          'Set the Cloud Server (ADMS) address on the machine to the URL shown in Settings.',
          'Tap Sync now. Every punch becomes a check-in.',
          'Turn on door blocking to keep expired members out.',
        ],
      },
    ],
  },
  {
    category: 'Staff & payroll',
    icon: Users,
    items: [
      {
        title: 'Add staff and set how they are paid',
        steps: [
          'Go to Staff and tap Add staff.',
          'Choose fixed monthly, hourly or per-session pay.',
          'Add a PT commission percentage if the trainer earns a share of packages.',
          'Staff clock in with their own QR or the fingerprint machine.',
        ],
      },
      {
        title: 'Run payroll',
        steps: [
          'Open Staff → Payroll.',
          'Base pay and PT commission are calculated automatically.',
          'Review the totals, then tap Mark all paid.',
          'Print the sheet or export it as CSV for your accountant.',
        ],
      },
    ],
  },
  {
    category: 'WhatsApp & AI',
    icon: MessageCircle,
    items: [
      {
        title: 'Turn on WhatsApp reminders',
        steps: [
          'Open WhatsApp → Settings.',
          'Switch on the templates you want: expiry, receipts, dues, birthdays, PT packs and welcome messages.',
          'Messages go from GymLedger’s verified number and always name your gym.',
          'Member replies land in the Inbox. Reply there or mark them read.',
        ],
      },
      {
        title: 'Use the AI assistant safely',
        steps: [
          'Open AI Assistant and ask in plain words: “Who expires this week?” or “How much did I collect this month?”',
          'The assistant reads your own records only.',
          'For actions, it shows a confirmation card. Nothing changes until you tap Confirm.',
          'You get 200 questions during the trial and 1,000 on a paid plan.',
        ],
      },
      {
        title: 'Send an announcement',
        steps: [
          'Open WhatsApp and tap Send announcement.',
          'Write the message and choose the audience.',
          'Every message counts toward your monthly limit.',
          'Members can reply STOP to opt out at any time.',
        ],
      },
    ],
  },
  {
    category: 'Plans & expenses',
    icon: Wallet,
    items: [
      {
        title: 'Create membership plans',
        steps: [
          'Open Plans and tap New plan.',
          'Set the name, duration in months and price.',
          'Pick an accent colour so the plan is easy to spot.',
          'Pause a plan to stop selling it without breaking existing memberships.',
        ],
      },
      {
        title: 'Log expenses and see profit',
        steps: [
          'Open Expenses and tap Add expense.',
          'Pick a category — rent, payroll, utilities, maintenance, equipment or marketing.',
          'Net profit is revenue minus logged expenses for the month.',
          'Export the expense book as CSV any time.',
        ],
      },
      {
        title: 'Back up or move your data',
        steps: [
          'Open Settings → Data.',
          'Download a full JSON backup of members, payments, plans, staff and settings.',
          'Restore it on another device with Import backup.',
          'Member, payment and payroll CSVs are available on their pages.',
        ],
      },
    ],
  },
]

export default function Guides() {
  const navigate = useNavigate()
  const store = useStore()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState('Add a member in under a minute')

  const filtered = useMemo(() => {
    if (!query.trim()) return GUIDES
    const q = query.toLowerCase()
    return GUIDES.map((g) => ({
      ...g,
      items: g.items.filter((i) => i.title.toLowerCase().includes(q) || i.steps.some((s) => s.toLowerCase().includes(q))),
    })).filter((g) => g.items.length)
  }, [query])

  const resultCount = filtered.reduce((a, g) => a + g.items.length, 0)

  return (
    <div>
      <PageHead
        eyebrow="System"
        title="Guides & help"
        sub="Short, step-by-step answers for every task in GymLedger"
        actions={
          <button className="btn btn--primary" onClick={() => store.toast('Help chat opened — a real person replies on WhatsApp', 'info')}>
            <MessageCircle /> Chat with support
          </button>
        }
      />

      <div className="card ai-teaser mb-3">
        <div className="row-between wrap" style={{ gap: 16 }}>
          <div style={{ maxWidth: 520 }}>
            <span className="ai-teaser__badge"><BookOpen /> Help centre</span>
            <div className="ai-teaser__title" style={{ fontSize: 22 }}>Learn it once, run the day from one app.</div>
            <div className="ai-teaser__text">
              Every guide is written for a gym owner, not an accountant. Search below or ask the AI assistant.
            </div>
          </div>
          <div className="input-icon" style={{ width: 300, maxWidth: '100%' }}>
            <Search />
            <input className="input" placeholder="Search guides…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="dash-grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 290px' }}>
        <div>
          <div className="row-between mb-2">
            <span className="tiny dim">{resultCount} guides{query ? ` for “${query}”` : ''}</span>
            <span className="tiny dim">Updated today</span>
          </div>
          {filtered.map((group) => {
            const GroupIcon = group.icon
            return (
              <div key={group.category} style={{ marginBottom: 18 }}>
                <div className="section-title" style={{ marginBottom: 8 }}>
                  <GroupIcon /> {group.category}
                </div>
                {group.items.map((item) => (
                  <div key={item.title} className={cx('accordion', open === item.title && 'open')}>
                    <button
                      className="accordion__head"
                      onClick={() => setOpen(open === item.title ? null : item.title)}
                    >
                      {item.title}
                      <ChevronDown />
                    </button>
                    {open === item.title && (
                      <div className="accordion__body">
                        <ul>
                          {item.steps.map((step, i) => <li key={i}>{step}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )
          })}
          {!filtered.length && (
            <div className="empty">
              <CircleHelp />
              <div className="empty__title">No guides match “{query}”</div>
              <div className="small">Try “payment”, “WhatsApp” or “import”.</div>
            </div>
          )}
        </div>

        <div className="col" style={{ gap: 13 }}>
          <div className="card card--pad">
            <div className="card__title">Shortcuts</div>
            <div className="col mt-2" style={{ gap: 6 }}>
              {[
                ['Add a member', '/members?new=1'],
                ['Record a payment', '/payments?new=1'],
                ['Check someone in', '/attendance'],
                ['Add an expense', '/expenses?new=1'],
                ['Sell a PT pack', '/pt'],
                ['Send an announcement', '/messages'],
              ].map(([label, to]) => (
                <button key={to} className="row-between" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--line)', padding: '7px 0', fontSize: 11, color: 'var(--muted)', cursor: 'pointer' }} onClick={() => navigate(to)}>
                  {label} <ChevronDown size={12} style={{ transform: 'rotate(-90deg)', color: 'var(--accent)' }} />
                </button>
              ))}
            </div>
          </div>

          <div className="card card--pad">
            <div className="row-between">
              <div><div className="card__title">Need a human?</div><div className="card__sub">Support replies on WhatsApp</div></div>
              <MessageCircle size={17} style={{ color: 'var(--accent)' }} />
            </div>
            <div className="tiny dim mt-2">Mon–Sat · 10am–7pm IST</div>
            <div className="mono mt-1" style={{ fontSize: 11.5 }}>+91 97079 97114</div>
            <div className="tiny dim">support@gymledger.in</div>
            <button className="btn btn--outline btn--block mt-2" onClick={() => window.open('https://wa.me/919707997114', '_blank')}>
              <MessageCircle /> WhatsApp support
            </button>
          </div>

          <div className="card ai-teaser">
            <span className="ai-teaser__badge"><Sparkles /> Faster than a guide</span>
            <div className="ai-teaser__title">Ask the assistant</div>
            <div className="ai-teaser__text">It knows your gym's numbers and can do the task with you.</div>
            <button className="btn btn--primary btn--sm mt-2" onClick={() => navigate('/assistant')}>
              <Sparkles /> Ask anything
            </button>
          </div>

          <div className="card card--pad">
            <div className="card__title">GymLedger Neo</div>
            <div className="tiny dim mt-1">Everything from the reference app, rebuilt with a neon-dark UI and a 3D cursor. Your gym data lives in your browser.</div>
            <div className="row mt-2" style={{ gap: 6 }}>
              <span className="badge badge--green">Local data</span>
              <span className="badge badge--gray">No server</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
