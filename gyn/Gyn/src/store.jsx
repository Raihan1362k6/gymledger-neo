import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { makeEmptyWorkspace } from './data/seed'
import { addDays, addMonths, iso, parseDate, uid, daysBetween, monthKey, fmtDate, money } from './lib/utils'
import { computeStats } from './lib/stats'
import { supabase, authConfigured } from './lib/supabase'
import { gymApi } from './lib/api'

const STORAGE_PREFIX = 'gymledger_neo_v1'
const StoreContext = createContext(null)

// Turn Supabase error text into clear words for gym owners.
function authError(message) {
  const m = String(message || '').toLowerCase()
  if (m.includes('invalid login credentials')) return 'Email or password is wrong.'
  if (m.includes('email not confirmed')) return 'Confirm your email first. Check your inbox for the link.'
  if (m.includes('user already registered') || m.includes('already been registered')) {
    return 'An account with this email already exists. Sign in instead.'
  }
  if (m.includes('failed to fetch') || m.includes('network')) {
    return 'Could not reach the login service. Check your connection and try again.'
  }
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many tries. Wait a minute and try again.'
  return message || 'Something went wrong. Try again.'
}

const PENDING_APPROVAL =
  'Your gym workspace is waiting for the admin to approve it. Try again after the admin approves your login.'

function roleOf(user, pickedRole) {
  if (user?.app_metadata?.role === 'admin') return 'admin'
  return user?.user_metadata?.role || pickedRole || 'owner'
}

// Gym owners cannot enter until the admin approves their workspace.
function isPendingOwner(user, role) {
  return (
    role === 'owner' &&
    user?.app_metadata?.role !== 'admin' &&
    user?.app_metadata?.workspace_approved !== true
  )
}

// Each account gets its own workspace in this browser. The signed-out state
// keeps its own copy too.
function workspaceKey(auth) {
  if (auth?.userId) return `${STORAGE_PREFIX}:${auth.userId}`
  return `${STORAGE_PREFIX}:guest`
}

// Workspaces saved by older versions held demo data. Version 2 is an empty
// workspace, so old demo data is ignored and removed on the next save.
function readWorkspace(key) {
  try {
    const raw = localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.version === 2 && parsed.members) return parsed
    }
  } catch {
    // ignore corrupted storage
  }
  return null
}

function loadInitial() {
  return readWorkspace(`${STORAGE_PREFIX}:guest`) || makeEmptyWorkspace()
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(loadInitial)
  const stateRef = useRef(state)
  const [toasts, setToasts] = useState([])
  const [recovery, setRecovery] = useState(
    () => typeof window !== 'undefined' && /type=recovery/.test(window.location.hash),
  )
  // False until the saved Supabase session is checked on first load.
  const [authReady, setAuthReady] = useState(!supabase)

  const commit = useCallback((next) => {
    stateRef.current = next
    setState(next)
  }, [])

  useEffect(() => {
    stateRef.current = state
    try {
      localStorage.setItem(workspaceKey(state.auth), JSON.stringify(state))
    } catch {
      // storage full or blocked
    }
  }, [state])

  // Remove old demo workspaces saved by earlier versions.
  useEffect(() => {
    try {
      localStorage.removeItem(`${STORAGE_PREFIX}:demo`)
      localStorage.removeItem(STORAGE_PREFIX)
    } catch {
      // ignore storage errors
    }
  }, [])

  useEffect(() => {
    const theme = state.gym?.theme || 'green'
    document.documentElement.setAttribute('data-theme', theme)
  }, [state.gym?.theme])

  const toast = useCallback((message, type = 'success') => {
    const id = uid('toast')
    setToasts((prev) => [...prev, { id, message, type }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3800)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const metrics = useMemo(() => computeStats(state), [state])

  // ---------- auth ----------
  const openWorkspace = useCallback(
    (user, pickedRole, chosenGym = null) => {
      const meta = user.user_metadata || {}
      // Admin is kept in app_metadata. Users cannot change that field themselves.
      const isAdmin = user.app_metadata?.role === 'admin'
      const role = isAdmin ? 'admin' : meta.role || pickedRole || 'owner'
      let ws = readWorkspace(`${STORAGE_PREFIX}:${user.id}`)
      let linkedMember = null
      let linkedStaff = null
      if (!ws) {
        ws = makeEmptyWorkspace()
        ws.gym = {
          ...ws.gym,
          name: meta.gym_name || 'My Gym',
          ownerName: meta.name || '',
          email: user.email || '',
        }
        // A new member or trainer gets their own record, so their portal has
        // something to show from the first sign in.
        if (role === 'member') {
          const plan = ws.plans[0]
          const start = iso()
          const member = {
            id: uid('m'),
            name: meta.name || (user.email || 'Member').split('@')[0],
            phone: '',
            email: user.email || '',
            planId: plan.id,
            joinDate: start,
            startDate: start,
            expiry: addMonths(plan.months, parseDate(start)),
            status: 'active',
            dues: 0,
            lastSeen: 0,
            notes: '',
            gender: 'other',
            dob: '',
            address: '',
            emergency: '',
            frozenAt: null,
            createdAt: new Date().toISOString(),
          }
          ws.members = [member, ...ws.members]
          linkedMember = member.id
        }
        if (role === 'trainer') {
          const trainer = {
            id: uid('s'),
            name: meta.name || 'Trainer',
            role: 'Trainer',
            phone: '',
            email: user.email || '',
            salaryType: 'per-session',
            salary: 0,
            commission: 0,
            joinDate: iso(),
            status: 'active',
            shift: '',
            lastPaid: null,
          }
          ws.staff = [...ws.staff, trainer]
          linkedStaff = trainer.id
        }
      }
      if (chosenGym && (role === 'member' || role === 'trainer')) {
        ws.gym = { ...ws.gym, name: chosenGym.name || ws.gym.name }
      }
      const paidUntil = user.app_metadata?.workspace_paid_until || user.user_metadata?.workspace_paid_until || null
      ws.auth = {
        authed: true,
        email: user.email || '',
        role,
        userId: user.id,
        memberId: ws.auth?.memberId || linkedMember || null,
        staffId: ws.auth?.staffId || linkedStaff || null,
        plan: user.user_metadata?.workspace_plan || user.app_metadata?.workspace_plan || 'yearly',
        paidUntil,
        paid: Boolean(paidUntil && paidUntil >= iso()),
        app_metadata: user.app_metadata || {},
        user_metadata: user.user_metadata || {},
        gymId: chosenGym?.id || user.app_metadata?.gym_id || null,
        gymName: chosenGym?.name || user.app_metadata?.gym_name || ws.gym.name || '',
      }
      commit(ws)
      return role
    },
    [commit],
  )

  // Real sign in with email and password (Supabase Auth).
  const login = useCallback(
    async (email, password, pickedRole = 'owner', chosenGym = null) => {
      if (!supabase) return { ok: false, message: 'The login service is not connected yet.' }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { ok: false, message: authError(error.message) }
      const role = roleOf(data.user, pickedRole)
      if (data.user?.app_metadata?.banned === true) {
        try { await supabase.auth.signOut() } catch { /* ignore */ }
        return { ok: false, message: 'This gym is banned. Contact the admin.' }
      }
      if (isPendingOwner(data.user, role)) {
        try {
          await supabase.auth.signOut()
        } catch {
          // ignore sign out errors
        }
        return { ok: false, pendingApproval: true, message: PENDING_APPROVAL }
      }
      // Members and trainers must pick their gym at login.
      if (role === 'member' || role === 'trainer') {
        if (!chosenGym?.id) {
          try { await supabase.auth.signOut() } catch { /* ignore */ }
          return { ok: false, message: 'Select your gym first.' }
        }
        try {
          await gymApi('join', { method: 'POST', body: { workspace_id: chosenGym.id } })
        } catch (err) {
          try { await supabase.auth.signOut() } catch { /* ignore */ }
          return { ok: false, message: err.message || 'Could not join this gym.' }
        }
      }
      openWorkspace(data.user, pickedRole, chosenGym)
      toast(
        role === 'member'
          ? 'Welcome back. Your membership is ready.'
          : role === 'trainer'
            ? 'Welcome back. Your clients are ready.'
            : 'Welcome back. Your gym is ready.',
      )
      return { ok: true, role }
    },
    [openWorkspace, toast],
  )

  // Private admin sign in. Only accounts with app_metadata.role = 'admin' pass.
  const loginAdmin = useCallback(
    async (email, password) => {
      if (!supabase) return { ok: false, message: 'The login service is not connected yet.' }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { ok: false, message: authError(error.message) }
      if (data.user?.app_metadata?.role !== 'admin') {
        try {
          await supabase.auth.signOut()
        } catch {
          // ignore sign out errors
        }
        return { ok: false, message: 'This account is not an admin account.' }
      }
      openWorkspace(data.user, 'admin')
      toast('Admin access granted.')
      return { ok: true }
    },
    [openWorkspace, toast],
  )

  // Real account creation for gym owners, trainers and members.
  const signUp = useCallback(
    async (email, password, extra = {}) => {
      if (!supabase) return { ok: false, message: 'The login service is not connected yet.' }
      const picked = extra.role === 'trainer' || extra.role === 'member' ? extra.role : 'owner'
      if (picked === 'owner') {
        // A gym owner does not get a workspace right away. The request goes to the admin first.
        let res
        let data = {}
        try {
          res = await fetch('/api/workspace', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'register',
              name: extra.name || '',
              gymName: extra.gymName || '',
              email,
              password,
              plan: extra.plan || 'yearly',
            }),
          })
          data = await res.json().catch(() => ({}))
        } catch {
          return { ok: false, message: 'Could not reach the workspace service. Check your connection and try again.' }
        }
        if (!res.ok) {
          return { ok: false, message: data.error || 'Could not send the gym request. Try again.' }
        }
        return {
          ok: true,
          pending: true,
          role: 'owner',
          message:
            'Your gym workspace request is with the admin. Sign in with this email after the admin approves your login.',
        }
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: extra.name || '',
            gym_name: picked === 'owner' ? extra.gymName || '' : '',
            role: picked,
          },
        },
      })
      if (error) return { ok: false, message: authError(error.message) }
      if (!data.session) {
        return {
          ok: false,
          needsConfirm: true,
          message: 'Check your email to confirm your account, then sign in.',
        }
      }
      const role = openWorkspace(data.user, picked)
      return { ok: true, role }
    },
    [openWorkspace],
  )

  const resetPassword = useCallback(async (email) => {
    if (!supabase) return { ok: false, message: 'The login service is not connected yet.' }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${import.meta.env.BASE_URL || '/app/'}login`,
    })
    if (error) return { ok: false, message: authError(error.message) }
    return { ok: true }
  }, [])

  // Finish a password reset: the email link signs the user in, then they pick a new password.
  const updatePassword = useCallback(
    async (password) => {
      if (!supabase) return { ok: false, message: 'The login service is not connected yet.' }
      const { data, error } = await supabase.auth.updateUser({ password })
      if (error) return { ok: false, message: authError(error.message) }
      setRecovery(false)
      if (data?.user) {
        const role = roleOf(data.user, data.user.user_metadata?.role)
        if (isPendingOwner(data.user, role)) {
          try {
            await supabase.auth.signOut()
          } catch {
            // ignore sign out errors
          }
          return { ok: false, pendingApproval: true, message: PENDING_APPROVAL }
        }
        openWorkspace(data.user, data.user.user_metadata?.role)
      }
      return { ok: true }
    },
    [openWorkspace],
  )

  const logout = useCallback(() => {
    if (stateRef.current?.auth?.userId) {
      try {
        supabase?.auth.signOut()
      } catch {
        // ignore network errors on sign out
      }
    }
    const guest = readWorkspace(`${STORAGE_PREFIX}:guest`) || makeEmptyWorkspace()
    commit({ ...guest, auth: { authed: false, email: '', role: '', userId: null } })
  }, [commit])

  // Refresh the owner's paid status from the cloud (paid_until) when an owner is signed in.
  useEffect(() => {
    if (!supabase) return
    if (!state.auth?.authed || state.auth?.role !== 'owner') return
    let alive = true
    ;(async () => {
      try {
        const r = await gymApi('workspace')
        if (!alive) return
        const pu = r.workspace?.paid_until || null
        const plan = r.workspace?.plan || state.auth?.plan || 'yearly'
        commit({
          ...stateRef.current,
          auth: {
            ...stateRef.current.auth,
            plan,
            paidUntil: pu,
            paid: Boolean(pu && pu >= iso()),
          },
        })
      } catch {
        // keep existing paid status
      }
    })()
    return () => { alive = false }
  }, [state.auth?.userId, state.auth?.role, state.auth?.authed])

  // Pick up an existing real session when the app loads.
  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        const user = data?.session?.user
        if (alive && user) {
          const role = roleOf(user, user.user_metadata?.role)
          if (isPendingOwner(user, role) || user.app_metadata?.banned === true) {
            supabase.auth.signOut().catch(() => {})
          } else {
            openWorkspace(user, user.user_metadata?.role)
          }
        }
      })
      .finally(() => {
        if (alive) setAuthReady(true)
      })
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
    })
    return () => {
      alive = false
      sub?.subscription?.unsubscribe()
    }
  }, [openWorkspace])

  // ---------- members ----------
  const addMember = useCallback(
    (data, opts = {}) => {
      const current = stateRef.current
      const plan = current.plans.find((p) => p.id === data.planId) || current.plans[0]
      const start = data.startDate || iso()
      const expiry = data.expiry || addMonths(plan.months, parseDate(start))
      const member = {
        id: uid('m'),
        name: data.name?.trim() || 'New Member',
        phone: data.phone || '',
        email: data.email || '',
        planId: plan.id,
        joinDate: start,
        startDate: start,
        expiry,
        status: 'active',
        dues: Number(data.dues) || 0,
        lastSeen: 0,
        notes: data.notes || '',
        gender: data.gender || 'other',
        dob: data.dob || '',
        address: data.address || '',
        emergency: data.emergency || '',
        frozenAt: null,
        createdAt: new Date().toISOString(),
      }
      commit({ ...current, members: [member, ...current.members] })
      if (!opts.silent) toast(`${member.name} added to ${plan.name}`)
      return member
    },
    [commit, toast],
  )

  const updateMember = useCallback(
    (id, patch) => {
      const current = stateRef.current
      commit({
        ...current,
        members: current.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      })
    },
    [commit],
  )

  const deleteMember = useCallback(
    (id) => {
      const current = stateRef.current
      const member = current.members.find((m) => m.id === id)
      commit({
        ...current,
        members: current.members.filter((m) => m.id !== id),
        memberAttendance: current.memberAttendance.filter((a) => a.memberId !== id),
        ptPackages: current.ptPackages.filter((p) => p.memberId !== id),
      })
      toast(`${member?.name || 'Member'} removed`, 'info')
    },
    [commit, toast],
  )

  const bulkAddMembers = useCallback(
    (rows) => {
      const current = stateRef.current
      const planMap = Object.fromEntries(current.plans.map((p) => [p.name.toLowerCase(), p]))
      const created = []
      rows.forEach((row) => {
        const plan = planMap[String(row.plan || row.Plan || 'monthly').toLowerCase()] || current.plans[0]
        const start = row.startDate || row['Start date'] || iso()
        const expiry = row.expiry || row.Expiry || addMonths(plan.months, parseDate(start))
        created.push({
          id: uid('m'),
          name: row.name || row.Name || 'Imported member',
          phone: row.phone || row.Phone || '',
          email: row.email || row.Email || '',
          planId: plan.id,
          joinDate: start,
          startDate: start,
          expiry,
          status: 'active',
          dues: Number(row.dues || row.Dues) || 0,
          lastSeen: 0,
          notes: 'Imported from CSV',
          gender: 'other',
          dob: '',
          address: '',
          emergency: '',
          frozenAt: null,
          createdAt: new Date().toISOString(),
        })
      })
      commit({ ...current, members: [...created, ...current.members] })
      toast(`${created.length} members imported`)
      return created.length
    },
    [commit, toast],
  )

  const freezeMember = useCallback(
    (id) => {
      const current = stateRef.current
      const member = current.members.find((m) => m.id === id)
      if (!member) return
      if (member.status === 'frozen') {
        const frozenDays = Math.max(0, daysBetween(member.frozenAt || iso(), iso()))
        const nextExpiry = addDays(frozenDays, parseDate(member.expiry))
        commit({
          ...current,
          members: current.members.map((m) =>
            m.id === id ? { ...m, status: 'active', frozenAt: null, expiry: nextExpiry } : m,
          ),
        })
        toast(`${member.name} unfrozen · expiry moved ${frozenDays} days`)
      } else {
        commit({
          ...current,
          members: current.members.map((m) => (m.id === id ? { ...m, status: 'frozen', frozenAt: iso() } : m)),
        })
        toast(`${member.name} frozen · clock stopped`)
      }
    },
    [commit, toast],
  )

  // ---------- payments ----------
  const recordPayment = useCallback(
    (data) => {
      const current = stateRef.current
      const member = current.members.find((m) => m.id === data.memberId)
      if (!member) return null
      const plan = current.plans.find((p) => p.id === (data.planId || member.planId)) || current.plans[0]
      const lastReceipt = current.meta?.lastReceipt || 100
      const receiptNo = `GL-${lastReceipt + 1}`
      let expiry = member.expiry
      if (data.renew) {
        const base = parseDate(member.expiry) > new Date() ? member.expiry : iso()
        expiry = addMonths(plan.months, parseDate(base))
      }
      const payment = {
        id: uid('pay'),
        receiptNo,
        memberId: member.id,
        planId: plan.id,
        amount: Number(data.amount) || 0,
        discount: Number(data.discount) || 0,
        method: data.method || 'UPI',
        type: data.type || 'membership',
        date: data.date || iso(),
        createdAt: new Date().toISOString(),
        note: data.note || '',
        status: 'paid',
      }
      const nextDues = Math.max(0, Number(member.dues || 0) - payment.amount)
      const members = current.members.map((m) =>
        m.id === member.id
          ? { ...m, dues: nextDues, expiry, status: m.status === 'frozen' ? 'frozen' : 'active', lastSeen: 0 }
          : m,
      )
      commit({
        ...current,
        members,
        payments: [payment, ...current.payments],
        meta: { ...current.meta, lastReceipt: lastReceipt + 1 },
      })
      toast(`${money(payment.amount)} recorded · ${receiptNo}`)
      return payment
    },
    [commit, toast],
  )

  const deletePayment = useCallback(
    (id) => {
      const current = stateRef.current
      commit({ ...current, payments: current.payments.filter((p) => p.id !== id) })
      toast('Payment entry removed', 'info')
    },
    [commit, toast],
  )

  // ---------- plans ----------
  const savePlan = useCallback(
    (plan) => {
      const current = stateRef.current
      if (plan.id) {
        commit({ ...current, plans: current.plans.map((p) => (p.id === plan.id ? { ...p, ...plan } : p)) })
        toast('Plan updated')
      } else {
        commit({ ...current, plans: [...current.plans, { ...plan, id: uid('p'), color: plan.color || '#3b82f6' }] })
        toast('New plan created')
      }
    },
    [commit, toast],
  )

  const deletePlan = useCallback(
    (id) => {
      const current = stateRef.current
      if (current.members.some((m) => m.planId === id)) {
        toast('This plan is in use. Deactivate it instead.', 'error')
        return false
      }
      commit({ ...current, plans: current.plans.filter((p) => p.id !== id) })
      toast('Plan deleted', 'info')
      return true
    },
    [commit, toast],
  )

  const setPlans = useCallback(
    (plans) => {
      commit({ ...stateRef.current, plans })
    },
    [commit],
  )

  // ---------- expenses ----------
  const addExpense = useCallback(
    (data) => {
      const current = stateRef.current
      const expense = { ...data, id: uid('e'), amount: Number(data.amount) || 0, date: data.date || iso() }
      commit({ ...current, expenses: [expense, ...current.expenses] })
      toast(`${money(expense.amount)} expense logged`)
      return expense
    },
    [commit, toast],
  )
  const deleteExpense = useCallback(
    (id) => {
      const current = stateRef.current
      commit({ ...current, expenses: current.expenses.filter((e) => e.id !== id) })
      toast('Expense removed', 'info')
    },
    [commit, toast],
  )

  // ---------- attendance ----------
  const checkIn = useCallback(
    (memberId, opts = {}) => {
      const current = stateRef.current
      const member = current.members.find((m) => m.id === memberId)
      if (!member) return { ok: false, message: 'Member not found' }
      const today = iso()
      const existing = current.memberAttendance.find((a) => a.memberId === memberId && a.date === today)
      if (existing) return { ok: false, message: `${member.name} is already checked in today` }
      const record = {
        id: uid('att'),
        memberId,
        date: today,
        checkIn: new Date().toISOString(),
        checkOut: null,
        source: opts.source || 'QR',
      }
      commit({
        ...current,
        memberAttendance: [record, ...current.memberAttendance],
        members: current.members.map((m) => (m.id === memberId ? { ...m, lastSeen: 0 } : m)),
      })
      toast(`${member.name} checked in`)
      return { ok: true, record }
    },
    [commit, toast],
  )

  const checkOut = useCallback(
    (attendanceId) => {
      const current = stateRef.current
      commit({
        ...current,
        memberAttendance: current.memberAttendance.map((a) =>
          a.id === attendanceId ? { ...a, checkOut: new Date().toISOString() } : a,
        ),
      })
      toast('Checked out. Great session.')
    },
    [commit, toast],
  )

  // ---------- staff ----------
  const saveStaff = useCallback(
    (data) => {
      const current = stateRef.current
      if (data.id) {
        commit({ ...current, staff: current.staff.map((s) => (s.id === data.id ? { ...s, ...data } : s)) })
        toast('Staff details updated')
      } else {
        commit({ ...current, staff: [...current.staff, { ...data, id: uid('s'), status: 'active', lastPaid: null }] })
        toast('Staff member added')
      }
    },
    [commit, toast],
  )

  const deleteStaff = useCallback(
    (id) => {
      const current = stateRef.current
      commit({
        ...current,
        staff: current.staff.filter((s) => s.id !== id),
        staffAttendance: current.staffAttendance.filter((a) => a.staffId !== id),
      })
      toast('Staff member removed', 'info')
    },
    [commit, toast],
  )

  const markPayrollPaid = useCallback(() => {
    const current = stateRef.current
    commit({
      ...current,
      staff: current.staff.map((s) => ({ ...s, lastPaid: iso() })),
    })
    toast('Payroll marked as paid for this month')
  }, [commit, toast])

  const staffCheckIn = useCallback(
    (staffId) => {
      const current = stateRef.current
      const staff = current.staff.find((s) => s.id === staffId)
      if (!staff) return
      const today = iso()
      if (current.staffAttendance.some((a) => a.staffId === staffId && a.date === today)) {
        toast(`${staff.name} is already clocked in today`, 'error')
        return
      }
      commit({
        ...current,
        staffAttendance: [
          {
            id: uid('sa'),
            staffId,
            date: today,
            in: new Date().toISOString(),
            out: null,
            status: 'in',
          },
          ...current.staffAttendance,
        ],
      })
      toast(`${staff.name} clocked in`)
    },
    [commit, toast],
  )

  const staffCheckOut = useCallback(
    (recordId) => {
      const current = stateRef.current
      commit({
        ...current,
        staffAttendance: current.staffAttendance.map((a) =>
          a.id === recordId ? { ...a, out: new Date().toISOString(), status: 'present' } : a,
        ),
      })
      toast('Staff clocked out')
    },
    [commit, toast],
  )

  // ---------- enquiries ----------
  const addEnquiry = useCallback(
    (data) => {
      const current = stateRef.current
      const enquiry = {
        ...data,
        id: uid('q'),
        status: data.status || 'new',
        createdAt: new Date().toISOString(),
      }
      commit({ ...current, enquiries: [enquiry, ...current.enquiries] })
      toast(`${enquiry.name} added to enquiries`)
      return enquiry
    },
    [commit, toast],
  )

  const updateEnquiry = useCallback(
    (id, patch) => {
      const current = stateRef.current
      commit({ ...current, enquiries: current.enquiries.map((q) => (q.id === id ? { ...q, ...patch } : q)) })
    },
    [commit],
  )

  const deleteEnquiry = useCallback(
    (id) => {
      const current = stateRef.current
      commit({ ...current, enquiries: current.enquiries.filter((q) => q.id !== id) })
      toast('Enquiry deleted', 'info')
    },
    [commit, toast],
  )

  const convertEnquiry = useCallback(
    (id, planId) => {
      const current = stateRef.current
      const enquiry = current.enquiries.find((q) => q.id === id)
      if (!enquiry) return null
      const plan = current.plans.find((p) => p.id === planId) || current.plans[0]
      const member = {
        id: uid('m'),
        name: enquiry.name,
        phone: enquiry.phone,
        email: '',
        planId: plan.id,
        joinDate: iso(),
        startDate: iso(),
        expiry: addMonths(plan.months),
        status: 'active',
        dues: Number(plan.price),
        lastSeen: 0,
        notes: `Converted from enquiry · ${enquiry.interest || ''}`,
        gender: 'other',
        dob: '',
        address: '',
        emergency: '',
        frozenAt: null,
        createdAt: new Date().toISOString(),
      }
      commit({
        ...current,
        members: [member, ...current.members],
        enquiries: current.enquiries.map((q) => (q.id === id ? { ...q, status: 'converted' } : q)),
      })
      toast(`${enquiry.name} is now a member`)
      return member
    },
    [commit, toast],
  )

  // ---------- PT ----------
  const addPtPackage = useCallback(
    (data) => {
      const current = stateRef.current
      const pack = {
        ...data,
        id: uid('pt'),
        total: Number(data.total) || 8,
        used: Number(data.used) || 0,
        price: Number(data.price) || 0,
        createdAt: iso(),
      }
      commit({ ...current, ptPackages: [pack, ...current.ptPackages] })
      toast('PT package added')
      return pack
    },
    [commit, toast],
  )

  const logSession = useCallback(
    (id) => {
      const current = stateRef.current
      const pack = current.ptPackages.find((p) => p.id === id)
      if (!pack) return false
      if (pack.used >= pack.total) {
        toast('This package is used up. Sell a new pack.', 'error')
        return false
      }
      commit({
        ...current,
        ptPackages: current.ptPackages.map((p) => (p.id === id ? { ...p, used: p.used + 1 } : p)),
        ptSessions: [
          {
            id: uid('ps'),
            packageId: id,
            memberId: pack.memberId,
            trainer: pack.trainer,
            date: new Date().toISOString(),
            note: '',
          },
          ...(current.ptSessions || []),
        ],
      })
      const member = current.members.find((m) => m.id === pack.memberId)
      toast(`Session logged for ${member?.name || 'member'} · ${pack.used + 1}/${pack.total}`)
      return true
    },
    [commit, toast],
  )

  const deletePtPackage = useCallback(
    (id) => {
      const current = stateRef.current
      commit({ ...current, ptPackages: current.ptPackages.filter((p) => p.id !== id) })
      toast('PT package removed', 'info')
    },
    [commit, toast],
  )

  // ---------- messages ----------
  const renderTemplate = useCallback((type, member) => {
    const current = stateRef.current
    const tpl = current.gym.whatsapp.templates[type]
    if (!tpl) return ''
    const plan = current.plans.find((p) => p.id === member.planId)
    return tpl.text
      .replaceAll('{name}', member.name.split(' ')[0])
      .replaceAll('{gym}', current.gym.name)
      .replaceAll('{plan}', plan?.name || 'membership')
      .replaceAll('{days}', String(Math.max(0, daysBetween(iso(), member.expiry))))
      .replaceAll('{expiry}', fmtDate(member.expiry))
      .replaceAll('{dues}', String(member.dues))
      .replaceAll('{amount}', String(plan?.price || ''))
      .replaceAll('{receipt}', 'NEW')
      .replaceAll('{sessions}', '1')
  }, [])

  const sendTemplate = useCallback(
    (type, memberId) => {
      const current = stateRef.current
      const member = current.members.find((m) => m.id === memberId)
      if (!member) return
      const text = renderTemplate(type, member)
      const message = {
        id: uid('msg'),
        type,
        memberId,
        text,
        to: member.name,
        date: new Date().toISOString(),
        status: 'sent',
      }
      commit({
        ...current,
        sentMessages: [message, ...current.sentMessages],
        gym: {
          ...current.gym,
          whatsapp: { ...current.gym.whatsapp, used: current.gym.whatsapp.used + 1 },
        },
      })
      toast(`WhatsApp sent to ${member.name}`)
    },
    [commit, renderTemplate, toast],
  )

  const sendAnnouncement = useCallback(
    (text, audience = 'active') => {
      const current = stateRef.current
      const targets =
        audience === 'all'
          ? current.members
          : current.members.filter((m) => m.status !== 'inactive')
      const messages = targets.map((m) => ({
        id: uid('msg'),
        type: 'announcement',
        memberId: m.id,
        text,
        to: m.name,
        date: new Date().toISOString(),
        status: 'sent',
      }))
      commit({
        ...current,
        sentMessages: [...messages, ...current.sentMessages],
        gym: {
          ...current.gym,
          whatsapp: { ...current.gym.whatsapp, used: current.gym.whatsapp.used + messages.length },
        },
      })
      toast(`Announcement sent to ${messages.length} members`)
    },
    [commit, toast],
  )

  const markInboxRead = useCallback(
    (id) => {
      const current = stateRef.current
      commit({ ...current, inbox: current.inbox.map((m) => (m.id === id ? { ...m, unread: false } : m)) })
    },
    [commit],
  )

  const replyInbox = useCallback(
    (id, text) => {
      const current = stateRef.current
      const thread = current.inbox.find((m) => m.id === id)
      if (!thread) return
      const message = {
        id: uid('msg'),
        type: 'reply',
        memberId: thread.memberId,
        text,
        to: thread.name,
        date: new Date().toISOString(),
        status: 'sent',
      }
      commit({
        ...current,
        inbox: current.inbox.map((m) => (m.id === id ? { ...m, unread: false } : m)),
        sentMessages: [message, ...current.sentMessages],
      })
      toast(`Reply sent to ${thread.name}`)
    },
    [commit, toast],
  )

  const toggleTemplate = useCallback(
    (key) => {
      const current = stateRef.current
      const tpl = current.gym.whatsapp.templates[key]
      commit({
        ...current,
        gym: {
          ...current.gym,
          whatsapp: {
            ...current.gym.whatsapp,
            templates: { ...current.gym.whatsapp.templates, [key]: { ...tpl, on: !tpl.on } },
          },
        },
      })
    },
    [commit],
  )

  const updateTemplate = useCallback(
    (key, patch) => {
      const current = stateRef.current
      commit({
        ...current,
        gym: {
          ...current.gym,
          whatsapp: {
            ...current.gym.whatsapp,
            templates: {
              ...current.gym.whatsapp.templates,
              [key]: { ...current.gym.whatsapp.templates[key], ...patch },
            },
          },
        },
      })
    },
    [commit],
  )

  // ---------- devices ----------
  const addDevice = useCallback(
    (data) => {
      const current = stateRef.current
      commit({
        ...current,
        devices: [
          ...current.devices,
          {
            ...data,
            id: uid('d'),
            status: 'offline',
            lastSync: null,
            doorBlock: false,
          },
        ],
      })
      toast('Device added. Turn it on to sync.')
    },
    [commit, toast],
  )

  const syncDevice = useCallback(
    (id) => {
      const current = stateRef.current
      commit({
        ...current,
        devices: current.devices.map((d) =>
          d.id === id ? { ...d, status: 'online', lastSync: new Date().toISOString() } : d,
        ),
      })
      toast('Device synced · door access rules updated')
    },
    [commit, toast],
  )

  const toggleDevice = useCallback(
    (id) => {
      const current = stateRef.current
      commit({
        ...current,
        devices: current.devices.map((d) => (d.id === id ? { ...d, doorBlock: !d.doorBlock } : d)),
      })
    },
    [commit],
  )

  const deleteDevice = useCallback(
    (id) => {
      const current = stateRef.current
      commit({ ...current, devices: current.devices.filter((d) => d.id !== id) })
      toast('Device removed', 'info')
    },
    [commit, toast],
  )

  // ---------- settings ----------
  const updateGym = useCallback(
    (patch) => {
      const current = stateRef.current
      commit({ ...current, gym: { ...current.gym, ...patch } })
    },
    [commit],
  )

  const setTheme = useCallback(
    (theme) => {
      const current = stateRef.current
      commit({ ...current, gym: { ...current.gym, theme } })
    },
    [commit],
  )

  const exportData = useCallback(() => {
    const blob = new Blob([JSON.stringify(stateRef.current, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `barbellio-backup-${iso()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 500)
    toast('Backup downloaded')
  }, [toast])

  const importData = useCallback(
    (raw) => {
      try {
        const parsed = JSON.parse(raw)
        if (!parsed.members || !parsed.plans) throw new Error('bad file')
        commit(parsed)
        toast('Backup restored')
        return true
      } catch {
        toast('That file does not look like a Barbellio backup', 'error')
        return false
      }
    },
    [commit, toast],
  )

  // ---------- admin workspace approvals ----------
  const workspaceApi = useCallback(async (options = {}) => {
    if (!supabase) return { ok: false, error: 'The login service is not connected yet.' }
    const { data } = await supabase.auth.getSession()
    const token = data?.session?.access_token
    if (!token) return { ok: false, error: 'Admin session not found. Sign in again.' }
    let res
    let body = {}
    try {
      res = await fetch('/api/workspace', {
        method: options.method || 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      })
      body = await res.json().catch(() => ({}))
    } catch {
      return { ok: false, error: 'Could not reach the approval service. Check your connection and try again.' }
    }
    if (!res.ok) return { ok: false, error: body.error || 'The approval service failed. Try again.' }
    return { ok: true, ...body }
  }, [])

  const listWorkspaceRequests = useCallback(async () => {
    const out = await workspaceApi()
    if (!out.ok) return out
    return { ok: true, pending: out.pending || [] }
  }, [workspaceApi])

  const approveWorkspace = useCallback(
    async (userId) => {
      const out = await workspaceApi({ method: 'POST', body: { action: 'approve', userId } })
      if (out.ok) toast('Gym workspace approved. The owner can sign in now.')
      return out
    },
    [workspaceApi, toast],
  )

  const value = {
    ...state,
    metrics,
    toasts,
    toast,
    dismissToast,
    authConfigured,
    authReady,
    recovery,
    login,
    loginAdmin,
    signUp,
    resetPassword,
    updatePassword,
    logout,
    addMember,
    updateMember,
    deleteMember,
    bulkAddMembers,
    freezeMember,
    recordPayment,
    deletePayment,
    savePlan,
    deletePlan,
    setPlans,
    addExpense,
    deleteExpense,
    checkIn,
    checkOut,
    saveStaff,
    deleteStaff,
    markPayrollPaid,
    staffCheckIn,
    staffCheckOut,
    addEnquiry,
    updateEnquiry,
    deleteEnquiry,
    convertEnquiry,
    addPtPackage,
    logSession,
    deletePtPackage,
    renderTemplate,
    sendTemplate,
    sendAnnouncement,
    markInboxRead,
    replyInbox,
    toggleTemplate,
    updateTemplate,
    addDevice,
    syncDevice,
    toggleDevice,
    deleteDevice,
    updateGym,
    setTheme,
    exportData,
    importData,
    listWorkspaceRequests,
    approveWorkspace,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}
