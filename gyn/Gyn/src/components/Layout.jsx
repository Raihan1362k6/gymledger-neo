import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronRight,
  CircleDollarSign,
  Command,
  CreditCard,
  Dumbbell,
  Fingerprint,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  QrCode,
  ReceiptIndianRupee,
  Search,
  ShieldCheck,
  Settings2,
  Sparkles,
  UserCog,
  UserPlus,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import { useStore } from '../store'
import { cx, daysLeft, fmtShortDate, greeting, money, statusOf, todayLabel } from '../lib/utils'
import { Avatar, Tilt } from './ui'

const NAV = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, key: 'dashboard' },
      { to: '/assistant', label: 'AI Assistant', icon: Sparkles, key: 'assistant', badge: 'AI' },
    ],
  },
  {
    label: 'Members & money',
    items: [
      { to: '/members', label: 'Members', icon: Users, key: 'members' },
      { to: '/payments', label: 'Payments', icon: ReceiptIndianRupee, key: 'payments' },
      { to: '/plans', label: 'Plans', icon: Layers, key: 'plans' },
      { to: '/pt', label: 'PT & Sessions', icon: Dumbbell, key: 'pt' },
      { to: '/attendance', label: 'Check-ins', icon: QrCode, key: 'attendance' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/staff', label: 'Staff & Payroll', icon: UserCog, key: 'staff' },
      { to: '/enquiries', label: 'Enquiries', icon: UserPlus, key: 'enquiries' },
      { to: '/expenses', label: 'Expenses', icon: Wallet, key: 'expenses' },
      { to: '/messages', label: 'WhatsApp', icon: MessageCircle, key: 'messages', badgeKey: 'inbox' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/devices', label: 'Devices', icon: Fingerprint, key: 'devices' },
      { to: '/guides', label: 'Guides', icon: BookOpen, key: 'guides' },
      { to: '/settings', label: 'Settings', icon: Settings2, key: 'settings' },
    ],
  },
]

function navFor(role) {
  if (role !== 'admin') return NAV
  return NAV.map((group, i) =>
    i === NAV.length - 1
      ? { ...group, items: [...group.items, { to: '/admin', label: 'Admin panel', icon: ShieldCheck, key: 'admin' }] }
      : group,
  )
}

const TITLES = {
  dashboard: ['Dashboard', 'Your gym at a glance'],
  assistant: ['AI Assistant', 'Ask your gym anything'],
  members: ['Members', 'Everyone who trains with you'],
  payments: ['Payments', 'Every rupee, with a receipt'],
  plans: ['Membership plans', 'Your pricing and durations'],
  pt: ['PT & Sessions', 'Packages, trainers and sessions'],
  attendance: ['Check-ins', 'Door activity in real time'],
  staff: ['Staff & Payroll', 'Your team and their salaries'],
  enquiries: ['Enquiries', 'Walk-ins, trials and follow-ups'],
  expenses: ['Expenses', 'Where the money goes'],
  messages: ['WhatsApp', 'Reminders, receipts and replies'],
  devices: ['Devices', 'Fingerprint machines and door access'],
  guides: ['Guides', 'Step-by-step help'],
  settings: ['Settings', 'Gym profile and preferences'],
  more: ['More', 'Everything else in one place'],
  admin: ['Admin panel', 'Full access control'],
}

const ROLE_LABELS = { admin: 'Admin', owner: 'Owner', trainer: 'Trainer', member: 'Member' }

function roleLabel(role) {
  return ROLE_LABELS[role] || 'Owner'
}

function getKey(pathname) {
  const seg = pathname.split('/').filter(Boolean)[0] || 'dashboard'
  return seg
}

function Sidebar({ open, onClose }) {
  const { gym, inbox, logout, auth } = useStore()
  const navigate = useNavigate()
  const unread = inbox.filter((m) => m.unread).length
  const planName = auth?.plan ? `${auth.plan.charAt(0).toUpperCase()}${auth.plan.slice(1)}` : 'Gym'
  const paidUntil = auth?.paidUntil

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={cx('sidebar', open && 'open')}>
        <Link to="/dashboard" className="brand" onClick={onClose} aria-label="Barbellio home">
          <span className="brand__mark">B</span>
          <span className="brand__text">
            <span className="brand__name">Barbellio</span>
            <div className="brand__tag">Gym manager</div>
          </span>
        </Link>

        <div className="gym-pill">
          <span className="gym-pill__mark">{gym.name.slice(0, 2).toUpperCase()}</span>
          <div style={{ minWidth: 0 }}>
            <div className="gym-pill__name">{gym.name}</div>
            <div className="gym-pill__plan">
              <span className="gym-pill__dot" /> {planName} plan · {paidUntil ? `until ${fmtShortDate(paidUntil)}` : 'not paid'}
            </div>
          </div>
        </div>

        <nav className="nav-scroll">
          {navFor(auth?.role).map((group) => (
            <div className="nav-group" key={group.label}>
              <div className="nav-group__label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon
                const badge =
                  item.badgeKey === 'inbox' ? (unread ? unread : null) : item.badge || null
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) => cx('nav-link', isActive && 'active')}
                    data-cursor-label={item.label}
                  >
                    <Icon />
                    <span>{item.label}</span>
                    {badge && (
                      <span className={cx('nav-badge', item.badge ? 'nav-badge--blue' : '')}>{badge}</span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar__foot">
          {auth?.role === 'admin' ? (
            <div className="trial-card">
              <div className="trial-card__label">
                <Zap size={10} /> Admin account
              </div>
              <div className="trial-card__title">Full access</div>
              <div className="trial-card__meta">Manage owners, payments and pricing</div>
              <button className="btn btn--primary btn--block" onClick={() => navigate('/admin')}>
                Admin panel
              </button>
            </div>
          ) : (
            <div className="trial-card">
              <div className="trial-card__label">
                <Zap size={10} /> {planName} plan
              </div>
              <div className="trial-card__title">{paidUntil ? 'Workspace active' : 'Payment pending'}</div>
              <div className="trial-card__meta">{paidUntil ? `Paid until ${fmtShortDate(paidUntil)}` : 'Pay the admin to activate'}</div>
              <button className="btn btn--primary btn--block" onClick={() => navigate('/settings?tab=workspace-billing')}>
                Manage billing
              </button>
            </div>
          )}
          <div className="sidebar__user">
            <Avatar name={gym.ownerName} size="sm" />
            <div className="sidebar__user-meta">
              <div className="sidebar__user-name">{gym.ownerName}</div>
              <div className="sidebar__user-role">{roleLabel(auth?.role)} · {gym.name}</div>
            </div>
            <button className="icon-btn" onClick={logout} title="Log out" aria-label="Log out">
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

function Notifications({ onClose }) {
  const { metrics, inbox, members } = useStore()
  const navigate = useNavigate()
  const expiring = metrics.expiring.slice(0, 3)
  const owing = metrics.withDues.slice(0, 2)
  const unread = inbox.filter((m) => m.unread).slice(0, 2)

  const go = (path) => {
    navigate(path)
    onClose()
  }

  return (
    <div className="popover popover--notif">
      <div className="popover__head">
        <span>Notifications</span>
        <span className="badge badge--green">{expiring.length + owing.length + unread.length}</span>
      </div>
      <div className="notif-list">
        {expiring.map((m) => (
          <button key={m.id} className="notif-item" onClick={() => go(`/members?member=${m.id}`)}>
            <span className="notif-item__icon notif-item__icon--amber">
              <CalendarDays />
            </span>
            <span>
              <b>{m.name}</b> expires in {Math.max(0, daysLeft(m.expiry))} days
              <span className="notif-item__meta">Renewal reminder ready</span>
            </span>
          </button>
        ))}
        {owing.map((m) => (
          <button key={m.id} className="notif-item" onClick={() => go(`/members?member=${m.id}`)}>
            <span className="notif-item__icon notif-item__icon--red">
              <CircleDollarSign />
            </span>
            <span>
              <b>{m.name}</b> owes {money(m.dues)}
              <span className="notif-item__meta">Collect dues</span>
            </span>
          </button>
        ))}
        {unread.map((m) => (
          <button key={m.id} className="notif-item" onClick={() => go('/messages')}>
            <span className="notif-item__icon">
              <MessageCircle />
            </span>
            <span>
              <b>{m.name}</b> replied on WhatsApp
              <span className="notif-item__meta">{m.text}</span>
            </span>
          </button>
        ))}
        {!expiring.length && !owing.length && !unread.length && (
          <div className="popover__empty">All caught up. Go lift something.</div>
        )}
      </div>
      <div className="popover__foot">
        <button onClick={() => go('/messages')}>Open inbox</button>
        <button onClick={() => go('/members?tab=expiries')}>All alerts</button>
      </div>
    </div>
  )
}

function UserMenu({ onClose }) {
  const { gym, logout } = useStore()
  const navigate = useNavigate()
  const go = (to) => {
    navigate(to)
    onClose()
  }
  return (
    <div className="popover popover--user">
      <div className="popover__user">
        <Avatar name={gym.ownerName} />
        <div>
          <div style={{ fontSize: 12, fontWeight: 600 }}>{gym.ownerName}</div>
          <div style={{ fontSize: 10, color: 'var(--muted-2)' }}>{gym.email}</div>
        </div>
      </div>
      <button className="popover__item" onClick={() => go('/settings')}>
        <Settings2 /> Gym settings
      </button>
      <button className="popover__item" onClick={() => go('/settings?tab=workspace-billing')}>
        <CreditCard /> Billing & plan
      </button>
      <button className="popover__item" onClick={() => go('/guides')}>
        <BookOpen /> Help & guides
      </button>
      <div className="popover__divider" />
      <button
        className="popover__item popover__item--danger"
        onClick={() => {
          logout()
          onClose()
        }}
      >
        <LogOut /> Log out
      </button>
    </div>
  )
}

function Topbar({ onMenu }) {
  const { metrics, gym } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [panel, setPanel] = useState(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const key = getKey(location.pathname)
  const [title] = TITLES[key] || TITLES.dashboard
  const unread = useStore().inbox.filter((m) => m.unread).length

  useEffect(() => {
    setPanel(null)
  }, [location.pathname])

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <header className="topbar">
        <button className="icon-btn topbar__menu" onClick={onMenu} aria-label="Open menu">
          <Menu />
        </button>
        <div className="crumb">
          <span>Barbellio</span>
          <ChevronRight />
          <b>{title}</b>
        </div>
        <button className="topbar__search" onClick={() => setPaletteOpen(true)} data-cursor-label="Search">
          <Search />
          <span className="placeholder">Search or jump to…</span>
          <span className="kbd">⌘K</span>
        </button>
        <div className="topbar__actions">
          <button className="icon-btn" onClick={() => navigate('/assistant')} title="AI Assistant" data-cursor-label="AI">
            <Sparkles />
          </button>
          <div style={{ position: 'relative' }}>
            <button
              className={cx('icon-btn', 'topbar__dot')}
              onClick={() => setPanel(panel === 'notif' ? null : 'notif')}
              title="Notifications"
              data-cursor-label="Alerts"
            >
              <Bell />
            </button>
            {panel === 'notif' && <Notifications onClose={() => setPanel(null)} />}
          </div>
          <div style={{ position: 'relative' }}>
            <button
              className="topbar__avatar"
              style={{ background: 'none', border: 0, padding: 0 }}
              onClick={() => setPanel(panel === 'user' ? null : 'user')}
              data-cursor-label={gym.ownerName}
            >
              <Avatar name={gym.ownerName} />
            </button>
            {panel === 'user' && <UserMenu onClose={() => setPanel(null)} />}
          </div>
        </div>
        {panel && <div className="popover-backdrop" onClick={() => setPanel(null)} />}
      </header>
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </>
  )
}

function CommandPalette({ onClose }) {
  const { members, metrics, gym, auth } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  const pages = Object.entries(TITLES)
    .filter(([key]) => key !== 'more' && (key !== 'admin' || auth?.role === 'admin'))
    .map(([key, [label, sub]]) => ({ type: 'Page', label, sub, path: `/${key === 'dashboard' ? 'dashboard' : key}` }))

  const actions = [
    { type: 'Action', label: 'Add a new member', sub: 'Open the member form', path: '/members?new=1', icon: UserPlus },
    { type: 'Action', label: 'Record a payment', sub: 'Receipt in seconds', path: '/payments?new=1', icon: ReceiptIndianRupee },
    { type: 'Action', label: 'Log an expense', sub: 'Rent, utilities, repairs', path: '/expenses?new=1', icon: Wallet },
    { type: 'Action', label: 'Check someone in', sub: 'QR or fingerprint', path: '/attendance', icon: QrCode },
    { type: 'Action', label: 'Send a WhatsApp announcement', sub: 'Reach every member', path: '/messages', icon: MessageCircle },
  ]

  const q = query.trim().toLowerCase()
  const filteredPages = pages.filter((p) => !q || p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q))
  const filteredActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q))
  const filteredMembers = members.filter((m) => q && m.name.toLowerCase().includes(q)).slice(0, 5)

  const go = (path) => {
    navigate(path)
    onClose()
  }

  return (
    <div className="palette-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette">
        <div className="palette__input">
          <Search />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${gym.name}, members or actions…`}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const first = filteredPages[0] || filteredActions[0]
                if (first) go(first.path)
                else if (filteredMembers[0]) go(`/members?member=${filteredMembers[0].id}`)
              }
            }}
          />
          <span className="kbd">ESC</span>
        </div>
        <div className="palette__list">
          {filteredMembers.length > 0 && <div className="palette__group">Members</div>}
          {filteredMembers.map((m) => (
            <button key={m.id} className="palette__item" onClick={() => go(`/members?member=${m.id}`)}>
              <Avatar name={m.name} size="sm" />
              <span>
                {m.name}
                <span style={{ display: 'block', fontSize: 9.5, color: 'var(--muted-2)' }}>
                  {m.phone} · {statusOf(m)}
                </span>
              </span>
              <span className="badge badge--gray">{money(m.dues)} dues</span>
            </button>
          ))}
          {filteredPages.length > 0 && <div className="palette__group">Go to</div>}
          {filteredPages.map((p) => (
            <button key={p.path} className="palette__item" onClick={() => go(p.path)}>
              <LayoutDashboard />
              <span>{p.label}</span>
              <span style={{ marginLeft: 'auto', color: 'var(--muted-2)', fontSize: 10 }}>{p.sub}</span>
            </button>
          ))}
          {filteredActions.length > 0 && <div className="palette__group">Quick actions</div>}
          {filteredActions.map((a) => {
            const Icon = a.icon
            return (
              <button key={a.label} className="palette__item" onClick={() => go(a.path)}>
                <Icon />
                <span>{a.label}</span>
                <span style={{ marginLeft: 'auto', color: 'var(--muted-2)', fontSize: 10 }}>{a.sub}</span>
              </button>
            )
          })}
          {!filteredPages.length && !filteredActions.length && !filteredMembers.length && (
            <div className="palette__empty">No matches. Try “members”, “payment” or a member name.</div>
          )}
        </div>
        <div className="palette__foot">
          <span><span className="kbd">↵</span> open</span>
          <span><span className="kbd">esc</span> close</span>
          <span style={{ marginLeft: 'auto' }}>{metrics.activeCount} active members</span>
        </div>
      </div>
    </div>
  )
}

function BottomNav({ onMenu }) {
  const { inbox } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const key = getKey(location.pathname)
  const items = [
    { key: 'dashboard', label: 'Home', icon: LayoutDashboard, to: '/dashboard' },
    { key: 'members', label: 'Members', icon: Users, to: '/members' },
    { key: 'add', label: 'Add', icon: Plus, to: '/members?new=1', add: true },
    { key: 'payments', label: 'Payments', icon: ReceiptIndianRupee, to: '/payments' },
    { key: 'more', label: 'More', icon: Menu, to: '/more' },
  ]
  return (
    <nav className="bottom-nav">
      {items.map((item) => {
        const Icon = item.icon
        if (item.add) {
          return (
            <button key={item.key} className="bottom-nav__add" onClick={() => navigate(item.to)} aria-label="Add member">
              <Icon />
            </button>
          )
        }
        return (
          <Link key={item.key} to={item.to} className={cx('bottom-nav__item', key === item.key && 'active')}>
            <Icon />
            {item.label}
            {item.key === 'messages' && inbox.some((m) => m.unread) && <span />}
          </Link>
        )
      })}
    </nav>
  )
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { auth } = useStore()

  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  return (
    <div className="app">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main">
        <Topbar onMenu={() => setSidebarOpen(true)} />
        {auth?.role === 'admin' && (
          <button type="button" className="admin-bar" onClick={() => navigate('/admin')}>
            <ShieldCheck /> Admin preview · Return to Admin Page
          </button>
        )}
        <main className="main-content">
          <Outlet />
        </main>
      </div>
      <BottomNav onMenu={() => setSidebarOpen(true)} />
    </div>
  )
}
