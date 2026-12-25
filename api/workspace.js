// Server-side API for gym workspace requests.
// It uses the Supabase secret key. Never put that key in browser code.
const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://zbqjpxdiddvcrhjpximi.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const ADMINS = ['raihanislam1306@gmail.com', 'mdfarhatsamimsarkar2007@gmail.com']

function authHeaders() {
  return { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` }
}

async function jsonFetch(url, options = {}) {
  const res = await fetch(url, options)
  let data = null
  try {
    data = await res.json()
  } catch {
    // empty body
  }
  return { ok: res.ok, status: res.status, data }
}

function roleOf(user) {
  if (user?.app_metadata?.role === 'admin') return 'admin'
  return user?.user_metadata?.role || ''
}

function isPendingOwner(user) {
  return roleOf(user) === 'owner' && user?.app_metadata?.workspace_approved !== true
}

const VALID_PLANS = ['monthly', 'quarterly', 'yearly']
async function registerOwner(body) {
  const name = String(body.name || '').trim()
  const gymName = String(body.gymName || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.password || '')
  const plan = VALID_PLANS.includes(String(body.plan || '').toLowerCase()) ? String(body.plan).toLowerCase() : 'yearly'
  if (!name) return { status: 400, error: 'Enter your name.' }
  if (!gymName) return { status: 400, error: 'Enter the gym name.' }
  if (!email.includes('@')) return { status: 400, error: 'Enter a valid email address.' }
  if (password.length < 6) return { status: 400, error: 'Enter a password of at least 6 characters.' }

  const { ok, status, data } = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, gym_name: gymName, role: 'owner', workspace_plan: plan },
      app_metadata: { workspace_approved: false, workspace_plan: plan },
    }),
  })
  if (!ok) {
    const msg = String(data?.msg || data?.message || data?.error_description || '')
    if (status === 422 || /already|exists|registered/i.test(msg)) {
      return { status: 409, error: 'An account with this email already exists. Sign in instead.' }
    }
    return { status: 400, error: msg || 'Could not send the gym request. Try again.' }
  }
  return { status: 200, ok: true }
}

async function listAllUsers() {
  const users = []
  for (let page = 1; page <= 50; page += 1) {
    const { ok, data } = await jsonFetch(
      `${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`,
      { headers: authHeaders() },
    )
    if (!ok) throw new Error('Could not load workspace requests.')
    const batch = data?.users || []
    users.push(...batch)
    if (batch.length < 200) break
  }
  return users
}

async function callerFromToken(token) {
  const { ok, data } = await jsonFetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` },
  })
  return ok ? data : null
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (!SERVICE_KEY) {
    res.status(500).json({ error: 'The server key is not set. Add SUPABASE_SERVICE_ROLE_KEY in Vercel.' })
    return
  }

  let body = {}
  if (req.body) {
    if (typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body)
      } catch {
        body = {}
      }
    } else {
      body = req.body
    }
  }

  try {
    // Public: a gym owner sends a workspace request. The workspace stays locked until an admin approves it.
    if (req.method === 'POST' && body.action === 'register') {
      const out = await registerOwner(body)
      if (out.error) {
        res.status(out.status).json({ error: out.error })
        return
      }
      res.status(200).json({ ok: true, pending: true })
      return
    }

    // Everything below is for the two admin accounts only.
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    const caller = token ? await callerFromToken(token) : null
    const callerEmail = String(caller?.email || '').toLowerCase()
    const isAdmin = caller && caller.app_metadata?.role === 'admin' && ADMINS.includes(callerEmail)
    if (!isAdmin) {
      res.status(403).json({ error: 'Only admin accounts can approve gym workspaces.' })
      return
    }

    if (req.method === 'GET') {
      const users = await listAllUsers()
      const pending = users
        .filter(isPendingOwner)
        .map((u) => ({
          id: u.id,
          email: u.email || '',
          name: u.user_metadata?.name || '',
          gymName: u.user_metadata?.gym_name || '',
          plan: u.user_metadata?.workspace_plan || u.app_metadata?.workspace_plan || 'yearly',
          createdAt: u.created_at || '',
        }))
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      res.status(200).json({ ok: true, pending })
      return
    }

    if (req.method === 'POST' && body.action === 'approve') {
      if (!body.userId) {
        res.status(400).json({ error: 'Send the workspace request id.' })
        return
      }
      const id = encodeURIComponent(String(body.userId))
      const found = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${id}`, {
        headers: authHeaders(),
      })
      const user = found.data
      if (!found.ok || !user?.id) {
        res.status(404).json({ error: 'Workspace request not found.' })
        return
      }
      if (roleOf(user) !== 'owner') {
        res.status(400).json({ error: 'This account is not a gym owner request.' })
        return
      }
      const update = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${id}`, {
        method: 'PUT',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app_metadata: { ...(user.app_metadata || {}), workspace_approved: true },
          email_confirm: true,
        }),
      })
      if (!update.ok) {
        res.status(500).json({ error: 'Could not approve the request. Try again.' })
        return
      }
      res.status(200).json({ ok: true })
      return
    }

    res.status(400).json({ error: 'Unknown request.' })
  } catch (e) {
    res.status(500).json({ error: e?.message || 'Request failed. Try again.' })
  }
}
