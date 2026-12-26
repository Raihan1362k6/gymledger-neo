// Cloud data API for Barbellio payments and shared gym data.
// Uses the Supabase secret key on the server. The browser never sees it.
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
  try { data = await res.json() } catch {}
  return { ok: res.ok, status: res.status, data }
}

function roleOf(user) {
  if (user?.app_metadata?.role === 'admin') return 'admin'
  return user?.user_metadata?.role || ''
}

async function callerFromToken(token) {
  const { ok, data } = await jsonFetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` },
  })
  return ok ? data : null
}

async function listAllUsersGym() {
  const users = []
  for (let page = 1; page <= 50; page += 1) {
    const { ok, data } = await jsonFetch(
      `${SUPABASE_URL}/auth/v1/admin/users?page=${page}&per_page=200`,
      { headers: authHeaders() },
    )
    if (!ok) throw new Error('Could not load users.')
    const batch = data?.users || []
    users.push(...batch)
    if (batch.length < 200) break
  }
  return users
}

function isAdmin(caller) {
  if (!caller) return false
  return caller.app_metadata?.role === 'admin' && ADMINS.includes(String(caller.email || '').toLowerCase())
}

function isApprovedOwner(caller) {
  return roleOf(caller) === 'owner' && caller?.app_metadata?.workspace_approved === true && caller?.app_metadata?.banned !== true
}

async function isOwnerBanned(ownerId) {
  if (!ownerId) return false
  const r = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, { headers: authHeaders() })
  return Boolean(r.ok && r.data?.app_metadata?.banned === true)
}

async function setOwnerBanned(ownerId, banned) {
  const found = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, { headers: authHeaders() })
  const user = found.ok ? found.data : null
  if (!user) return false
  const r = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, {
    method: 'PUT',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      app_metadata: { ...(user.app_metadata || {}), banned: banned === true },
    }),
  })
  return r.ok
}

function joinCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}

async function db(table, params = '') {
  const url = `${SUPABASE_URL}/rest/v1/${table}${params}`
  return jsonFetch(url, { headers: { ...authHeaders(), 'Content-Type': 'application/json', Prefer: 'return=representation' } })
}

async function dbInsert(table, row) {
  return jsonFetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(row),
  })
}

async function dbUpdate(table, filter, row) {
  return jsonFetch(`${SUPABASE_URL}/rest/v1/${table}?${filter}`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(row),
  })
}

async function dbDelete(table, filter) {
  return jsonFetch(`${SUPABASE_URL}/rest/v1/${table}?${filter}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
}

async function ensureWorkspace(owner) {
  const id = owner.id
  const { ok, data } = await jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?id=eq.${encodeURIComponent(id)}&select=*`, { headers: authHeaders() })
  if (ok && Array.isArray(data) && data.length) return data[0]
  const code = joinCode()
  const plan = owner.app_metadata?.workspace_plan || owner.user_metadata?.workspace_plan || 'yearly'
  const ins = await dbInsert('workspaces', {
    id,
    gym_name: owner.user_metadata?.gym_name || 'My Gym',
    owner_name: owner.user_metadata?.name || '',
    owner_email: owner.email || '',
    join_code: code,
    plan,
  })
  if (!ins.ok || !Array.isArray(ins.data) || !ins.data.length) throw new Error('Could not create workspace.')
  return ins.data[0]
}

async function linkedMember(caller) {
  const { ok, data } = await jsonFetch(
    `${SUPABASE_URL}/rest/v1/gym_members?user_id=eq.${encodeURIComponent(caller.id)}&select=*`,
    { headers: authHeaders() },
  )
  if (!ok || !Array.isArray(data) || !data.length) return null
  return data[0]
}

async function linkedWorkspace(caller) {
  const m = await linkedMember(caller)
  if (!m) return null
  const { ok, data } = await jsonFetch(
    `${SUPABASE_URL}/rest/v1/workspaces?id=eq.${encodeURIComponent(m.workspace_id)}&select=*`,
    { headers: authHeaders() },
  )
  if (!ok || !Array.isArray(data) || !data.length) return null
  return { workspace: data[0], member: m }
}

function parseBody(req) {
  let body = {}
  if (req.body) {
    if (typeof req.body === 'string') {
      try { body = JSON.parse(req.body) } catch { body = {} }
    } else body = req.body
  }
  return body
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  if (!SERVICE_KEY) {
    res.status(500).json({ error: 'The server key is not set. Add SUPABASE_SERVICE_ROLE_KEY in Vercel.' })
    return
  }

  const body = parseBody(req)
  const action = String(req.query?.action || body.action || '').trim()

  // Public: platform settings can be read by anyone signed in (handled below with token).
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const caller = token ? await callerFromToken(token) : null

  try {
    // --- Platform settings (public: prices and admin QR show on the plan page) ---
    if (req.method === 'GET' && action === 'platform') {
      const { ok, data } = await jsonFetch(`${SUPABASE_URL}/rest/v1/platform_settings?id=eq.1&select=*`, { headers: authHeaders() })
      if (!ok || !Array.isArray(data) || !data.length) { res.status(500).json({ error: 'Could not load platform settings.' }); return }
      res.status(200).json({ ok: true, settings: data[0] })
      return
    }

    if (req.method === 'POST' && action === 'platform') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin can change platform settings.' }); return }
      const upi = String(body.admin_upi || '').trim()
      const qr = String(body.admin_qr || '').trim()
      const patch = {}
      const pm = Number(body.price_monthly)
      const pq = Number(body.price_quarterly)
      const py = Number(body.price_yearly)
      if (Number.isFinite(pm) && pm > 0) patch.price_monthly = pm
      if (Number.isFinite(pq) && pq > 0) patch.price_quarterly = pq
      if (Number.isFinite(py) && py > 0) patch.price_yearly = py
      // backward compat: also store a default owner_price/yearly
      if (Number.isFinite(py) && py > 0) { patch.owner_price = py; patch.owner_price_period = 'year' }
      patch.admin_upi = upi
      patch.admin_qr = qr
      patch.updated_at = new Date().toISOString()
      const r = await dbUpdate('platform_settings', 'id=eq.1', patch)
      if (!r.ok) { res.status(500).json({ error: 'Could not save platform settings.' }); return }
      res.status(200).json({ ok: true, settings: Array.isArray(r.data) ? r.data[0] : null })
      return
    }

    // --- Public list of active gyms (members and trainers pick their gym at login) ---
    if (req.method === 'GET' && action === 'gyms') {
      const [wsRes, users] = await Promise.all([
        jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?select=id,gym_name,paid_until&order=gym_name.asc`, { headers: authHeaders() }),
        listAllUsersGym(),
      ])
      if (!wsRes.ok) { res.status(500).json({ error: 'Could not load gyms.' }); return }
      const bannedIds = new Set(users.filter((u) => u.app_metadata?.banned === true).map((u) => u.id))
      const today = new Date().toISOString().slice(0, 10)
      const gyms = (Array.isArray(wsRes.data) ? wsRes.data : [])
        .filter((w) => w.gym_name && w.paid_until && w.paid_until >= today && !bannedIds.has(w.id))
        .map((w) => ({ id: w.id, name: w.gym_name }))
      res.status(200).json({ ok: true, gyms })
      return
    }

    // --- Workspace (owner's own, or member's linked) ---
    if (req.method === 'GET' && action === 'workspace') {
      if (!caller) { res.status(401).json({ error: 'Sign in first.' }); return }
      if (isApprovedOwner(caller)) {
        const ws = await ensureWorkspace(caller)
        res.status(200).json({ ok: true, workspace: ws, role: 'owner' })
        return
      }
      const linked = await linkedWorkspace(caller)
      if (!linked) { res.status(200).json({ ok: true, workspace: null, member: null, role: roleOf(caller) }); return }
      if (await isOwnerBanned(linked.workspace.id)) {
        res.status(403).json({ error: 'This gym is banned.' }); return
      }
      res.status(200).json({ ok: true, workspace: linked.workspace, member: linked.member, role: roleOf(caller) })
      return
    }

    if (req.method === 'POST' && action === 'workspace') {
      if (!isApprovedOwner(caller)) { res.status(403).json({ error: 'Only approved owners can edit workspace payment details.' }); return }
      const ws = await ensureWorkspace(caller)
      const patch = {}
      if (body.gym_name != null) patch.gym_name = String(body.gym_name).trim() || ws.gym_name
      if (body.owner_upi != null) patch.owner_upi = String(body.owner_upi).trim()
      if (body.owner_qr != null) patch.owner_qr = String(body.owner_qr).trim()
      patch.updated_at = new Date().toISOString()
      const r = await dbUpdate('workspaces', `id=eq.${encodeURIComponent(ws.id)}`, patch)
      if (!r.ok) { res.status(500).json({ error: 'Could not save workspace details.' }); return }
      res.status(200).json({ ok: true, workspace: Array.isArray(r.data) ? r.data[0] : ws })
      return
    }

    // --- Membership plans for a workspace ---
    if (req.method === 'GET' && action === 'plans') {
      if (!caller) { res.status(401).json({ error: 'Sign in first.' }); return }
      let wsId = body.workspace_id || req.query?.workspace_id
      if (!wsId) {
        if (isApprovedOwner(caller)) { const ws = await ensureWorkspace(caller); wsId = ws.id }
        else { const linked = await linkedWorkspace(caller); if (linked) wsId = linked.workspace.id }
      }
      if (!wsId) { res.status(400).json({ error: 'Workspace not found.' }); return }
      const { ok, data } = await jsonFetch(`${SUPABASE_URL}/rest/v1/membership_plans?workspace_id=eq.${encodeURIComponent(wsId)}&order=sort.asc`, { headers: authHeaders() })
      if (!ok) { res.status(500).json({ error: 'Could not load plans.' }); return }
      res.status(200).json({ ok: true, plans: data || [] })
      return
    }

    if (req.method === 'POST' && action === 'plans') {
      if (!isApprovedOwner(caller)) { res.status(403).json({ error: 'Only owners can change membership plans.' }); return }
      const ws = await ensureWorkspace(caller)
      const list = Array.isArray(body.plans) ? body.plans : []
      // replace all
      await dbDelete('membership_plans', `workspace_id=eq.${encodeURIComponent(ws.id)}`)
      const inserted = []
      for (let i = 0; i < list.length; i++) {
        const p = list[i] || {}
        const r = await dbInsert('membership_plans', {
          id: p.id || undefined,
          workspace_id: ws.id,
          name: String(p.name || 'Plan').trim(),
          months: Number(p.months) || 1,
          price: Number(p.price) || 0,
          note: String(p.note || ''),
          color: String(p.color || '#3dffa2'),
          active: p.active !== false,
          sort: i,
        })
        if (r.ok && Array.isArray(r.data) && r.data.length) inserted.push(r.data[0])
      }
      res.status(200).json({ ok: true, plans: inserted })
      return
    }

    // --- Member or trainer joins a gym (by id from login, or by code) ---
    if (req.method === 'POST' && action === 'join') {
      if (!caller) { res.status(401).json({ error: 'Sign in first.' }); return }
      const role = roleOf(caller)
      if (role !== 'member' && role !== 'trainer') {
        res.status(403).json({ error: 'Only member or trainer accounts can join a gym.' }); return
      }
      const workspaceId = String(body.workspace_id || '').trim()
      const code = String(body.join_code || '').trim().toUpperCase()
      let ws = null
      if (workspaceId) {
        const r = await jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?id=eq.${encodeURIComponent(workspaceId)}&select=*`, { headers: authHeaders() })
        if (r.ok && Array.isArray(r.data) && r.data.length) ws = r.data[0]
      } else if (code) {
        const r = await jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?join_code=eq.${encodeURIComponent(code)}&select=*`, { headers: authHeaders() })
        if (r.ok && Array.isArray(r.data) && r.data.length) ws = r.data[0]
      } else {
        res.status(400).json({ error: 'Select your gym.' }); return
      }
      if (!ws) { res.status(404).json({ error: 'Gym not found.' }); return }
      if (await isOwnerBanned(ws.id)) {
        res.status(403).json({ error: 'This gym is banned.' }); return
      }
      const today = new Date().toISOString().slice(0, 10)
      if (!ws.paid_until || ws.paid_until < today) {
        res.status(403).json({ error: 'This gym is not active right now.' }); return
      }
      // Save the chosen gym on the account so it stays linked.
      const found = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(caller.id)}`, { headers: authHeaders() })
      const fresh = found.ok ? found.data : null
      if (fresh) {
        await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(caller.id)}`, {
          method: 'PUT',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_metadata: { ...(fresh.app_metadata || {}), gym_id: ws.id, gym_name: ws.gym_name },
          }),
        })
      }
      if (role === 'trainer') {
        res.status(200).json({ ok: true, workspace: ws, member: null })
        return
      }
      // Upsert the member row for this gym.
      const existing = await linkedMember(caller)
      if (existing) {
        const r = await dbUpdate('gym_members', `id=eq.${encodeURIComponent(existing.id)}`, {
          workspace_id: ws.id,
          name: caller.user_metadata?.name || existing.name,
          email: caller.email || existing.email,
        })
        res.status(200).json({ ok: true, workspace: ws, member: Array.isArray(r.data) ? r.data[0] : existing })
        return
      }
      const r = await dbInsert('gym_members', {
        workspace_id: ws.id,
        user_id: caller.id,
        name: caller.user_metadata?.name || '',
        email: caller.email || '',
        status: 'active',
      })
      if (!r.ok || !Array.isArray(r.data) || !r.data.length) { res.status(500).json({ error: 'Could not join the gym.' }); return }
      res.status(200).json({ ok: true, workspace: ws, member: r.data[0] })
      return
    }

    // --- Member payments ---
    if (req.method === 'GET' && action === 'member-payments') {
      if (!caller) { res.status(401).json({ error: 'Sign in first.' }); return }
      let filter = ''
      if (isApprovedOwner(caller)) {
        const ws = await ensureWorkspace(caller)
        filter = `workspace_id=eq.${encodeURIComponent(ws.id)}`
      } else if (isAdmin(caller)) {
        filter = body.workspace_id ? `workspace_id=eq.${encodeURIComponent(body.workspace_id)}` : ''
      } else {
        const m = await linkedMember(caller)
        if (!m) { res.status(200).json({ ok: true, payments: [] }); return }
        filter = `user_id=eq.${encodeURIComponent(caller.id)}`
      }
      const url = `${SUPABASE_URL}/rest/v1/member_payments?${filter}&order=created_at.desc`
      const { ok, data } = await jsonFetch(url, { headers: authHeaders() })
      if (!ok) { res.status(500).json({ error: 'Could not load member payments.' }); return }
      res.status(200).json({ ok: true, payments: data || [] })
      return
    }

    if (req.method === 'POST' && action === 'member-payment') {
      if (!caller || roleOf(caller) !== 'member') { res.status(403).json({ error: 'Only members can submit a payment.' }); return }
      const linked = await linkedWorkspace(caller)
      if (!linked) { res.status(400).json({ error: 'Join a gym first.' }); return }
      if (await isOwnerBanned(linked.workspace.id)) {
        res.status(403).json({ error: 'This gym is banned.' }); return
      }
      const ws = linked.workspace
      const member = linked.member
      const planId = body.plan_id || null
      let amount = Number(body.amount)
      if (!Number.isFinite(amount) || amount <= 0) {
        // find plan price
        if (planId) {
          const { ok, data } = await jsonFetch(`${SUPABASE_URL}/rest/v1/membership_plans?id=eq.${encodeURIComponent(planId)}&select=price`, { headers: authHeaders() })
          if (ok && Array.isArray(data) && data.length) amount = Number(data[0].price)
        }
      }
      if (!Number.isFinite(amount) || amount <= 0) { res.status(400).json({ error: 'Enter a valid amount.' }); return }
      const txn = String(body.txn_id || '').trim()
      if (!txn) { res.status(400).json({ error: 'Enter the transaction ID.' }); return }
      const r = await dbInsert('member_payments', {
        workspace_id: ws.id,
        member_id: member.id,
        user_id: caller.id,
        plan_id: planId,
        amount,
        method: 'UPI QR',
        txn_id: txn,
        status: 'pending',
        note: String(body.note || ''),
      })
      if (!r.ok || !Array.isArray(r.data) || !r.data.length) { res.status(500).json({ error: 'Could not submit payment.' }); return }
      res.status(200).json({ ok: true, payment: r.data[0] })
      return
    }

    if (req.method === 'POST' && (action === 'member-payment-approve' || action === 'member-payment-reject')) {
      if (!isApprovedOwner(caller)) { res.status(403).json({ error: 'Only the gym owner can verify payments.' }); return }
      const ws = await ensureWorkspace(caller)
      const id = String(body.id || '')
      if (!id) { res.status(400).json({ error: 'Send the payment id.' }); return }
      const newStatus = action === 'member-payment-approve' ? 'approved' : 'rejected'
      const patch = { status: newStatus }
      if (newStatus === 'approved') patch.approved_at = new Date().toISOString()
      const r = await dbUpdate('member_payments', `id=eq.${encodeURIComponent(id)}&workspace_id=eq.${encodeURIComponent(ws.id)}`, patch)
      if (!r.ok || !Array.isArray(r.data) || !r.data.length) { res.status(400).json({ error: 'Could not update payment.' }); return }
      const payment = r.data[0]
      // On approve: update member expiry + dues
      if (newStatus === 'approved' && payment.member_id) {
        // find plan months
        let months = 1
        if (payment.plan_id) {
          const { ok, data } = await jsonFetch(`${SUPABASE_URL}/rest/v1/membership_plans?id=eq.${encodeURIComponent(payment.plan_id)}&select=months`, { headers: authHeaders() })
          if (ok && Array.isArray(data) && data.length) months = Number(data[0].months) || 1
        }
        const expiry = new Date()
        expiry.setMonth(expiry.getMonth() + months)
        await dbUpdate('gym_members', `id=eq.${encodeURIComponent(payment.member_id)}`, {
          plan_id: payment.plan_id,
          expiry: expiry.toISOString().slice(0, 10),
          dues: 0,
          status: 'active',
        })
        // receipt number
        const receiptNo = `GL-${100 + Math.floor(Math.random() * 900)}`
        await dbUpdate('member_payments', `id=eq.${encodeURIComponent(payment.id)}`, { receipt_no: receiptNo })
      }
      res.status(200).json({ ok: true, payment })
      return
    }

    // --- Workspace (owner -> admin) payments ---
    if (req.method === 'GET' && action === 'workspace-payments') {
      if (!caller) { res.status(401).json({ error: 'Sign in first.' }); return }
      let filter = ''
      if (isAdmin(caller)) {
        filter = body.workspace_id ? `workspace_id=eq.${encodeURIComponent(body.workspace_id)}` : ''
      } else if (isApprovedOwner(caller)) {
        const ws = await ensureWorkspace(caller)
        filter = `workspace_id=eq.${encodeURIComponent(ws.id)}`
      } else {
        res.status(403).json({ error: 'Not allowed.' }); return
      }
      const url = `${SUPABASE_URL}/rest/v1/workspace_payments?${filter}&order=created_at.desc`
      const { ok, data } = await jsonFetch(url, { headers: authHeaders() })
      if (!ok) { res.status(500).json({ error: 'Could not load workspace payments.' }); return }
      res.status(200).json({ ok: true, payments: data || [] })
      return
    }

    if (req.method === 'POST' && action === 'workspace-payment') {
      if (!caller || roleOf(caller) !== 'owner') { res.status(403).json({ error: 'Sign in as a gym owner to pay.' }); return }
      if (caller.app_metadata?.banned === true) { res.status(403).json({ error: 'This gym is banned.' }); return }
      const ws = await ensureWorkspace(caller)
      const txn = String(body.txn_id || '').trim()
      if (!txn) { res.status(400).json({ error: 'Enter the transaction ID.' }); return }
      const amount = Number(body.amount)
      if (!Number.isFinite(amount) || amount <= 0) { res.status(400).json({ error: 'Enter a valid amount.' }); return }
      const plan = ['monthly','quarterly','yearly'].includes(String(body.plan || '').toLowerCase()) ? String(body.plan).toLowerCase() : (ws.plan || 'yearly')
      const months = plan === 'monthly' ? 1 : plan === 'quarterly' ? 3 : 12
      const start = new Date()
      const end = new Date(start)
      end.setMonth(end.getMonth() + months)
      const r = await dbInsert('workspace_payments', {
        workspace_id: ws.id,
        owner_id: caller.id,
        plan,
        amount,
        method: 'UPI QR',
        txn_id: txn,
        status: 'pending',
        period_start: start.toISOString().slice(0, 10),
        period_end: end.toISOString().slice(0, 10),
        note: String(body.note || ''),
      })
      if (!r.ok || !Array.isArray(r.data) || !r.data.length) { res.status(500).json({ error: 'Could not submit payment.' }); return }
      res.status(200).json({ ok: true, payment: r.data[0] })
      return
    }

    if (req.method === 'POST' && (action === 'workspace-payment-approve' || action === 'workspace-payment-reject')) {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin can verify workspace payments.' }); return }
      const id = String(body.id || '')
      if (!id) { res.status(400).json({ error: 'Send the payment id.' }); return }
      const newStatus = action === 'workspace-payment-approve' ? 'approved' : 'rejected'
      const patch = { status: newStatus }
      if (newStatus === 'approved') patch.approved_at = new Date().toISOString()
      const r = await dbUpdate('workspace_payments', `id=eq.${encodeURIComponent(id)}`, patch)
      if (!r.ok || !Array.isArray(r.data) || !r.data.length) { res.status(400).json({ error: 'Could not update payment.' }); return }
      const payment = r.data[0]
      if (newStatus === 'approved') {
        await dbUpdate('workspaces', `id=eq.${encodeURIComponent(payment.workspace_id)}`, { paid_until: payment.period_end, plan: payment.plan || 'yearly' })
        // Grant the owner access: record the paid-until date in their account metadata.
        if (payment.owner_id) {
          const id = encodeURIComponent(String(payment.owner_id))
          const found = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${id}`, { headers: authHeaders() })
          const user = found.ok ? found.data : null
          if (user) {
            await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${id}`, {
              method: 'PUT',
              headers: { ...authHeaders(), 'Content-Type': 'application/json' },
              body: JSON.stringify({
                app_metadata: {
                  ...(user.app_metadata || {}),
                  workspace_approved: true,
                  workspace_paid_until: payment.period_end,
                  workspace_plan: payment.plan || user.app_metadata?.workspace_plan || 'yearly',
                },
              }),
            })
          }
        }
      }
      res.status(200).json({ ok: true, payment })
      return
    }

    // --- All members of every gym (admin only) ---
    if (req.method === 'GET' && action === 'all-members') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const [wsRes, memRes, planRes] = await Promise.all([
        jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?select=id,gym_name&order=gym_name.asc`, { headers: authHeaders() }),
        jsonFetch(`${SUPABASE_URL}/rest/v1/gym_members?select=*&order=created_at.desc`, { headers: authHeaders() }),
        jsonFetch(`${SUPABASE_URL}/rest/v1/membership_plans?select=id,name&order=name.asc`, { headers: authHeaders() }),
      ])
      if (!memRes.ok) { res.status(500).json({ error: 'Could not load members.' }); return }
      const gymMap = {}
      for (const w of (wsRes.ok && Array.isArray(wsRes.data) ? wsRes.data : [])) gymMap[w.id] = w.gym_name || ''
      const planMap = {}
      for (const p of (planRes.ok && Array.isArray(planRes.data) ? planRes.data : [])) planMap[p.id] = p.name || ''
      const members = (Array.isArray(memRes.data) ? memRes.data : []).map((m) => ({
        id: m.id,
        name: m.name || '',
        email: m.email || '',
        phone: m.phone || '',
        status: m.status || 'active',
        dues: Number(m.dues || 0),
        expiry: m.expiry || null,
        created_at: m.created_at || '',
        gym_id: m.workspace_id || '',
        gym_name: gymMap[m.workspace_id] || 'Gym',
        plan_name: planMap[m.plan_id] || '',
      }))
      const gyms = (wsRes.ok && Array.isArray(wsRes.data) ? wsRes.data : [])
        .filter((w) => w.gym_name)
        .map((w) => ({ id: w.id, name: w.gym_name }))
      res.status(200).json({ ok: true, members, gyms })
      return
    }

    // --- Owners list (admin) ---
    if (req.method === 'GET' && action === 'owners') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const users = await listAllUsersGym()
      const owners = users.filter((u) => roleOf(u) === 'owner')
      const { ok: okW, data: wsList } = await jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?select=*`, { headers: authHeaders() })
      const wsMap = {}
      if (okW && Array.isArray(wsList)) for (const w of wsList) wsMap[w.id] = w
      const out = owners.map((u) => {
        const w = wsMap[u.id]
        return {
          id: u.id,
          email: u.email || '',
          name: u.user_metadata?.name || '',
          gymName: u.user_metadata?.gym_name || w?.gym_name || '',
          approved: u.app_metadata?.workspace_approved === true,
          plan: u.app_metadata?.workspace_plan || u.user_metadata?.workspace_plan || w?.plan || 'yearly',
          paidUntil: u.app_metadata?.workspace_paid_until || w?.paid_until || null,
          banned: u.app_metadata?.banned === true,
          joinCode: w?.join_code || '',
        }
      })
      res.status(200).json({ ok: true, owners: out })
      return
    }

    // --- Full details of one gym (admin) ---
    if (req.method === 'POST' && action === 'gym-detail') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const ownerId = String(body.owner_id || '').trim()
      if (!ownerId) { res.status(400).json({ error: 'Send the owner id.' }); return }
      const enc = encodeURIComponent(ownerId)
      const [wsRes, users, plansRes, membersRes, mpRes, wpRes] = await Promise.all([
        jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?id=eq.${enc}&select=*`, { headers: authHeaders() }),
        listAllUsersGym(),
        jsonFetch(`${SUPABASE_URL}/rest/v1/membership_plans?workspace_id=eq.${enc}&order=sort.asc`, { headers: authHeaders() }),
        jsonFetch(`${SUPABASE_URL}/rest/v1/gym_members?workspace_id=eq.${enc}&order=created_at.desc`, { headers: authHeaders() }),
        jsonFetch(`${SUPABASE_URL}/rest/v1/member_payments?workspace_id=eq.${enc}&order=created_at.desc`, { headers: authHeaders() }),
        jsonFetch(`${SUPABASE_URL}/rest/v1/workspace_payments?workspace_id=eq.${enc}&order=created_at.desc`, { headers: authHeaders() }),
      ])
      const ws = wsRes.ok && Array.isArray(wsRes.data) && wsRes.data.length ? wsRes.data[0] : null
      const ownerUser = users.find((u) => u.id === ownerId) || null
      const owner = ownerUser ? {
        id: ownerUser.id,
        email: ownerUser.email || '',
        name: ownerUser.user_metadata?.name || '',
        gymName: ownerUser.user_metadata?.gym_name || ws?.gym_name || '',
        createdAt: ownerUser.created_at || '',
        approved: ownerUser.app_metadata?.workspace_approved === true,
        plan: ownerUser.app_metadata?.workspace_plan || ownerUser.user_metadata?.workspace_plan || ws?.plan || 'yearly',
        paidUntil: ownerUser.app_metadata?.workspace_paid_until || ws?.paid_until || null,
        banned: ownerUser.app_metadata?.banned === true,
      } : null
      const trainers = users
        .filter((u) => roleOf(u) === 'trainer' && u.app_metadata?.gym_id === ownerId)
        .map((u) => ({
          id: u.id,
          name: u.user_metadata?.name || '',
          email: u.email || '',
          createdAt: u.created_at || '',
          lastSignIn: u.last_sign_in_at || '',
          gymName: u.app_metadata?.gym_name || '',
        }))
      res.status(200).json({
        ok: true,
        gym: ws,
        owner,
        trainers,
        plans: plansRes.ok ? (plansRes.data || []) : [],
        members: membersRes.ok ? (membersRes.data || []) : [],
        memberPayments: mpRes.ok ? (mpRes.data || []) : [],
        workspacePayments: wpRes.ok ? (wpRes.data || []) : [],
      })
      return
    }

    if (req.method === 'POST' && (action === 'owner-ban' || action === 'owner-unban')) {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const ownerId = String(body.owner_id || '')
      if (!ownerId) { res.status(400).json({ error: 'Send the owner id.' }); return }
      const banned = action === 'owner-ban'
      const okSet = await setOwnerBanned(ownerId, banned)
      if (!okSet) { res.status(404).json({ error: 'Gym owner not found.' }); return }
      res.status(200).json({ ok: true, banned })
      return
    }

    if (req.method === 'POST' && action === 'owner-grant') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const ownerId = String(body.owner_id || '')
      if (!ownerId) { res.status(400).json({ error: 'Send the owner id.' }); return }
      const plan = ['monthly', 'quarterly', 'yearly'].includes(String(body.plan || '').toLowerCase()) ? String(body.plan).toLowerCase() : 'yearly'
      const months = plan === 'monthly' ? 1 : plan === 'quarterly' ? 3 : 12
      const end = new Date()
      end.setMonth(end.getMonth() + months)
      const paidUntil = end.toISOString().slice(0, 10)
      const found = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, { headers: authHeaders() })
      const user = found.ok ? found.data : null
      const upd = await dbUpdate('workspaces', `id=eq.${encodeURIComponent(ownerId)}`, { plan, paid_until: paidUntil, updated_at: new Date().toISOString() })
      if (!upd.ok || !Array.isArray(upd.data) || !upd.data.length) {
        await dbInsert('workspaces', {
          id: ownerId,
          gym_name: user?.user_metadata?.gym_name || 'My Gym',
          owner_name: user?.user_metadata?.name || '',
          owner_email: user?.email || '',
          join_code: joinCode(),
          plan,
          paid_until: paidUntil,
        })
      }
      if (user) {
        await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, {
          method: 'PUT',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_metadata: {
              ...(user.app_metadata || {}),
              workspace_approved: true,
              workspace_paid_until: paidUntil,
              workspace_plan: plan,
            },
          }),
        })
      }
      res.status(200).json({ ok: true, paidUntil, plan })
      return
    }

    if (req.method === 'POST' && action === 'owner-cancel') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const ownerId = String(body.owner_id || '')
      if (!ownerId) { res.status(400).json({ error: 'Send the owner id.' }); return }
      await dbUpdate('workspaces', `id=eq.${encodeURIComponent(ownerId)}`, { paid_until: null, updated_at: new Date().toISOString() })
      const found = await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, { headers: authHeaders() })
      const user = found.ok ? found.data : null
      if (user) {
        await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, {
          method: 'PUT',
          headers: { ...authHeaders(), 'Content-Type': 'application/json' },
          body: JSON.stringify({
            app_metadata: {
              ...(user.app_metadata || {}),
              workspace_approved: false,
              workspace_paid_until: null,
            },
          }),
        })
      }
      res.status(200).json({ ok: true })
      return
    }

    if (req.method === 'POST' && action === 'owner-delete') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const ownerId = String(body.owner_id || '')
      if (!ownerId) { res.status(400).json({ error: 'Send the owner id.' }); return }
      // Remove the workspace and all its data in a safe order.
      const wsFilter = `workspace_id=eq.${encodeURIComponent(ownerId)}`
      await dbDelete('member_payments', wsFilter)
      await dbDelete('gym_members', wsFilter)
      await dbDelete('membership_plans', wsFilter)
      await dbDelete('workspace_payments', wsFilter)
      await dbDelete('workspaces', `id=eq.${encodeURIComponent(ownerId)}`)
      // Remove the auth account.
      await jsonFetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(ownerId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      res.status(200).json({ ok: true })
      return
    }

    // --- Admin overview ---
    if (req.method === 'GET' && action === 'admin') {
      if (!isAdmin(caller)) { res.status(403).json({ error: 'Only admin.' }); return }
      const { ok: okP, data: pendingPayments } = await jsonFetch(`${SUPABASE_URL}/rest/v1/workspace_payments?status=eq.pending&order=created_at.desc`, { headers: authHeaders() })
      const { ok: okW, data: workspaces } = await jsonFetch(`${SUPABASE_URL}/rest/v1/workspaces?select=*`, { headers: authHeaders() })
      const { ok: okS, data: settings } = await jsonFetch(`${SUPABASE_URL}/rest/v1/platform_settings?id=eq.1&select=*`, { headers: authHeaders() })
      res.status(200).json({
        ok: true,
        pendingPayments: okP ? (pendingPayments || []) : [],
        workspaces: okW ? (workspaces || []) : [],
        settings: (okS && Array.isArray(settings) && settings.length) ? settings[0] : null,
      })
      return
    }

    // --- Members list for owner ---
    if (req.method === 'GET' && action === 'members') {
      if (!isApprovedOwner(caller)) { res.status(403).json({ error: 'Only owners.' }); return }
      const ws = await ensureWorkspace(caller)
      const { ok, data } = await jsonFetch(`${SUPABASE_URL}/rest/v1/gym_members?workspace_id=eq.${encodeURIComponent(ws.id)}&order=created_at.desc`, { headers: authHeaders() })
      if (!ok) { res.status(500).json({ error: 'Could not load members.' }); return }
      res.status(200).json({ ok: true, members: data || [] })
      return
    }

    res.status(400).json({ error: 'Unknown request.' })
  } catch (e) {
    res.status(500).json({ error: e?.message || 'Request failed.' })
  }
}
