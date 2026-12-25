import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Cpu,
  CreditCard,
  Dumbbell,
  Fingerprint,
  Layers,
  LogOut,
  MessageCircle,
  Palette,
  QrCode,
  ReceiptIndianRupee,
  Settings2,
  Sparkles,
  UserCog,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { PageHead } from '../components/ui'
import { cx, money } from '../lib/utils'

const LINKS = [
  { to: '/members', title: 'Members', sub: 'Directory, renewals, dues', icon: Users },
  { to: '/payments', title: 'Payments', sub: 'Receipts and collections', icon: ReceiptIndianRupee },
  { to: '/attendance', title: 'Check-ins', sub: 'QR and fingerprint door', icon: QrCode },
  { to: '/plans', title: 'Plans', sub: 'Pricing and durations', icon: Layers },
  { to: '/pt', title: 'PT & Sessions', sub: 'Packages and session log', icon: Dumbbell },
  { to: '/staff', title: 'Staff & payroll', sub: 'Team, attendance, salary', icon: UserCog },
  { to: '/enquiries', title: 'Enquiries', sub: 'Walk-ins and follow-ups', icon: UserPlus },
  { to: '/expenses', title: 'Expenses', sub: 'Profit and category spend', icon: Wallet },
  { to: '/messages', title: 'WhatsApp', sub: 'Templates, inbox, announcements', icon: MessageCircle },
  { to: '/assistant', title: 'AI Assistant', sub: 'Ask about your gym', icon: Sparkles },
  { to: '/devices', title: 'Devices', sub: 'Biometric + door access', icon: Fingerprint },
  { to: '/guides', title: 'Guides', sub: 'Step-by-step help', icon: BookOpen },
  { to: '/settings', title: 'Settings', sub: 'Profile, theme, billing, data', icon: Settings2 },
  { to: '/settings?tab=billing', title: 'Billing', sub: 'Annual plan and invoices', icon: CreditCard },
]

export default function More() {
  const { gym, setTheme, logout, metrics } = useStore()
  const navigate = useNavigate()

  return (
    <div>
      <PageHead
        eyebrow="System"
        title="More"
        sub="Everything else, plus your account"
        actions={<span className="badge badge--green">{metrics.activeCount} active members</span>}
      />

      <div className="card ai-teaser mb-3">
        <div className="row-between wrap" style={{ gap: 18 }}>
          <div>
            <span className="ai-teaser__badge"><Sparkles /> GymLedger Neo</span>
            <div className="ai-teaser__title" style={{ fontSize: 21 }}>{gym.name}</div>
            <div className="ai-teaser__text">
              {gym.ownerName || 'Owner'} · {gym.plan} plan · {money(metrics.monthRevenue)} collected this month · data stored in your browser.
            </div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn btn--ghost" onClick={logout}>
              <LogOut /> Log out
            </button>
            <button className="btn btn--primary" onClick={() => navigate('/settings')}>
              <Settings2 /> Settings
            </button>
          </div>
        </div>
      </div>

      <div className="more-grid">
        {LINKS.map((l) => {
          const Icon = l.icon
          return (
            <button key={l.to} className="more-link" onClick={() => navigate(l.to)} style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit' }}>
              <span className="more-link__icon"><Icon /></span>
              <span>
                <span className="more-link__title">{l.title}</span>
                <span className="more-link__sub">{l.sub}</span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="dash-grid dash-grid--even mt-3">
        <div className="card card--pad">
          <div className="row-between">
            <div>
              <div className="card__title">Accent theme</div>
              <div className="card__sub">Switch the whole app instantly</div>
            </div>
            <Palette size={16} style={{ color: 'var(--accent)' }} />
          </div>
          <div className="theme-swatches mt-2">
            {[
              ['green', 'Neon green', '#3dffa2'],
              ['blue', 'Electric blue', '#54a6ff'],
              ['violet', 'Ultra violet', '#b98cff'],
              ['amber', 'Solar amber', '#ffcf6b'],
            ].map(([id, label, color]) => (
              <button
                key={id}
                className={cx('theme-swatch', gym.theme === id && 'active')}
                style={{ '--swatch': color }}
                onClick={() => setTheme(id)}
              >
                <span className="theme-swatch__dot" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="card card--pad">
          <div className="card__title">Keyboard shortcuts</div>
          <div className="card__sub">Move faster around the app</div>
          <div className="col mt-2" style={{ gap: 0 }}>
            <div className="detail-row"><span className="detail-row__label">Open search</span><span className="kbd">⌘K</span></div>
            <div className="detail-row"><span className="detail-row__label">Close dialogs</span><span className="kbd">ESC</span></div>
            <div className="detail-row"><span className="detail-row__label">Send assistant message</span><span className="kbd">↵</span></div>
            <div className="detail-row"><span className="detail-row__label">New line</span><span className="kbd">⇧↵</span></div>
          </div>
        </div>
      </div>
    </div>
  )
}
