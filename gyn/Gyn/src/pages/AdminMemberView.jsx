import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock3,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { useStore } from '../store'
import { gymApi } from '../lib/api'
import { Badge } from '../components/ui'
import { fmtDate, money } from '../lib/utils'

const todayIso = () => new Date().toISOString().slice(0, 10)

function memberStatus(m) {
  if (m.status === 'frozen') return { label: 'Frozen', tone: 'blue' }
  if (m.status === 'inactive') return { label: 'Inactive', tone: 'gray' }
  if (!m.expiry) return { label: 'No plan', tone: 'gray' }
  if (m.expiry < todayIso()) return { label: 'Expired', tone: 'red' }
  return { label: 'Active', tone: 'green' }
}

export default function AdminMemberView() {
  const { auth, logout } = useStore()
  const navigate = useNavigate()
  const [members, setMembers] = useState([])
  const [gyms, setGyms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [gymFilter, setGymFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const r = await gymApi('all-members')
      setMembers(r.members || [])
      setGyms(r.gyms || [])
    } catch (e) {
      setError(e.message || 'Could not load members.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (auth?.role === 'admin') load()
  }, [auth?.role])

  const stats = useMemo(() => {
    const active = members.filter((m) => memberStatus(m).label === 'Active').length
    const dues = members.reduce((sum, m) => sum + Number(m.dues || 0), 0)
    return { total: members.length, active, dues }
  }, [members])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return members.filter((m) => {
      if (gymFilter !== 'all' && m.gym_id !== gymFilter) return false
      const st = memberStatus(m).label
      if (statusFilter === 'active' && st !== 'Active') return false
      if (statusFilter === 'dues' && !(Number(m.dues || 0) > 0)) return false
      if (statusFilter === 'expired' && st !== 'Expired') return false
      if (!q) return true
      return [m.name, m.email, m.phone, m.gym_name].some((v) => String(v || '').toLowerCase().includes(q))
    })
  }, [members, query, gymFilter, statusFilter])

  if (auth?.role !== 'admin') {
    return (
      <div className="admin-panel">
        <div className="admin-panel__wrap">
          <div className="card card--pad">Only admin can view this page.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-panel">
      <div className="admin-panel__wrap">
        <div className="admin-hero">
          <div className="admin-hero__glow" />
          <div className="admin-hero__main">
            <div className="admin-hero__eyebrow"><ShieldCheck /> Admin view only</div>
            <h1 className="admin-hero__title">All gym members</h1>
            <p className="admin-hero__sub">
              View members from every gym on Barbellio. Read-only list for the admin.
            </p>
            <div className="admin-hero__actions">
              <button className="btn btn--primary btn--sm" type="button" onClick={() => navigate('/admin')}>
                <ArrowLeft /> Back to admin panel
              </button>
              <button className="btn btn--ghost btn--sm" type="button" onClick={load}>
                <RefreshCw /> Refresh
              </button>
            </div>
          </div>
          <div className="admin-hero__account">
            <span className="admin-hero__avatar">A</span>
            <div>
              <b>Admin</b>
              <span>{auth?.email}</span>
            </div>
            <button className="icon-btn" type="button" onClick={logout} title="Log out" aria-label="Log out">
              <LogOut />
            </button>
          </div>
        </div>

        <div className="admin-stats">
          <div className="admin-stat">
            <span className="admin-stat__icon"><Users /></span>
            <div>
              <div className="admin-stat__label">Total members</div>
              <div className="admin-stat__value">{stats.total}</div>
              <div className="admin-stat__sub">across all gyms</div>
            </div>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__icon admin-stat__icon--green"><CheckCircle2 /></span>
            <div>
              <div className="admin-stat__label">Active members</div>
              <div className="admin-stat__value">{stats.active}</div>
              <div className="admin-stat__sub">with an active plan</div>
            </div>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__icon admin-stat__icon--amber"><Wallet /></span>
            <div>
              <div className="admin-stat__label">Pending dues</div>
              <div className="admin-stat__value">{money(stats.dues)}</div>
              <div className="admin-stat__sub">across all members</div>
            </div>
          </div>
          <div className="admin-stat">
            <span className="admin-stat__icon admin-stat__icon--blue"><Building2 /></span>
            <div>
              <div className="admin-stat__label">Gyms</div>
              <div className="admin-stat__value">{gyms.length}</div>
              <div className="admin-stat__sub">with a workspace</div>
            </div>
          </div>
        </div>

        <div className="admin-section-head">
          <div>
            <div className="admin-section-head__title"><Users /> Members list</div>
            <div className="admin-section-head__sub">Search members or filter by gym and status.</div>
          </div>
        </div>

        <div className="card card--pad mb-3">
          <div className="admin-toolbar">
            <div className="input-icon" style={{ flex: 1, minWidth: 190 }}>
              <Search />
              <input
                className="input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, email, phone or gym…"
              />
            </div>
            <select
              className="input"
              style={{ width: 170, height: 38 }}
              value={gymFilter}
              onChange={(e) => setGymFilter(e.target.value)}
            >
              <option value="all">All gyms</option>
              {gyms.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <div className="admin-chips">
              {[
                ['all', 'All'],
                ['active', 'Active'],
                ['dues', 'With dues'],
                ['expired', 'Expired'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`admin-chip${statusFilter === key ? ' is-active' : ''}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading && <div className="tiny dim" style={{ marginTop: 12 }}>Loading members…</div>}
          {error && <div className="auth__error" role="alert">{error}</div>}
          {!loading && !error && filtered.length === 0 && (
            <div className="admin-empty">
              <Users />
              <span>{members.length === 0 ? 'No members yet.' : 'No member matches this search.'}</span>
            </div>
          )}

          <div className="admin-owner-list">
            {filtered.map((m) => {
              const st = memberStatus(m)
              return (
                <div className="admin-owner" key={m.id}>
                  <div className="admin-owner__main">
                    <div className="admin-owner__gym">
                      <span className="admin-owner__mark">{(m.name || 'M').slice(0, 1).toUpperCase()}</span>
                      <div style={{ minWidth: 0 }}>
                        <div className="admin-owner__name">{m.name || 'Member'}</div>
                        <div className="admin-owner__meta">
                          {m.email || 'No email'}{m.phone ? ` · ${m.phone}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="admin-owner__tags">
                      <Badge tone={st.tone}>{st.label}</Badge>
                      <span className="admin-tag">{m.gym_name}</span>
                      {m.plan_name && <span className="admin-tag">{m.plan_name}</span>}
                      <span className="admin-tag">Expiry: {m.expiry ? fmtDate(m.expiry) : '—'}</span>
                      {Number(m.dues || 0) > 0 && <span className="admin-tag">Dues {money(m.dues)}</span>}
                      <span className="admin-tag"><Clock3 size={10} style={{ verticalAlign: '-1px' }} /> Joined {m.created_at ? fmtDate(String(m.created_at).slice(0, 10)) : '—'}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
