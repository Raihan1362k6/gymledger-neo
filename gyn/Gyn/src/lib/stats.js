import { daysLeft, iso, lastNMonths, monthKey, statusOf, sum } from './utils'

export function computeStats(state) {
  const members = state.members || []
  const payments = state.payments || []
  const expenses = state.expenses || []
  const today = iso()
  const currentMonth = monthKey()

  const activeMembers = members.filter((m) => statusOf(m) === 'active')
  const expiring = members
    .filter((m) => statusOf(m) === 'active' && daysLeft(m.expiry) >= 0 && daysLeft(m.expiry) <= 7)
    .sort((a, b) => daysLeft(a.expiry) - daysLeft(b.expiry))
  const expired = members.filter((m) => statusOf(m) === 'expired')
  const frozen = members.filter((m) => statusOf(m) === 'frozen')
  const withDues = members.filter((m) => Number(m.dues) > 0)
  const duesTotal = sum(withDues, (m) => m.dues)

  const monthPayments = payments.filter((p) => monthKey(p.date) === currentMonth)
  const monthRevenue = sum(monthPayments, (p) => p.amount)
  const monthExpenses = sum(
    expenses.filter((e) => monthKey(e.date) === currentMonth),
    (e) => e.amount,
  )
  const monthDiscounts = sum(monthPayments, (p) => p.discount)
  const monthProfit = monthRevenue - monthExpenses

  const prev = lastNMonths(2)[0].key
  const prevRevenue = sum(payments.filter((p) => monthKey(p.date) === prev), (p) => p.amount)
  const revenueDelta = prevRevenue ? Math.round(((monthRevenue - prevRevenue) / prevRevenue) * 100) : 0

  const todayAttendance = (state.memberAttendance || []).filter((a) => a.date === today)
  const currentlyIn = todayAttendance.filter((a) => !a.checkOut)
  const checkinsByMember = {}
  ;(state.memberAttendance || []).forEach((a) => {
    if (!checkinsByMember[a.memberId] || new Date(a.checkIn) > new Date(checkinsByMember[a.memberId])) {
      checkinsByMember[a.memberId] = a.checkIn
    }
  })

  const revenueSeries = lastNMonths(6).map(({ key, label }) => {
    const revenue = sum(payments.filter((p) => monthKey(p.date) === key), (p) => p.amount)
    const spend = sum(expenses.filter((e) => monthKey(e.date) === key), (e) => e.amount)
    return { label, key, revenue, expenses: spend, profit: revenue - spend }
  })

  const attendanceSeries = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = iso(d)
    const count = (state.memberAttendance || []).filter((a) => a.date === key).length
    attendanceSeries.push({
      key,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      value: count,
    })
  }

  const newThisMonth = members.filter((m) => monthKey(m.joinDate) === currentMonth).length
  const churn = expired.length

  const ptActive = (state.ptPackages || []).filter((p) => p.used < p.total)
  const lowSessions = ptActive.filter((p) => p.total - p.used <= 2)

  let payroll = 0
  ;(state.staff || []).forEach((s) => {
    if (s.status === 'inactive') return
    const base =
      s.salaryType === 'fixed'
        ? Number(s.salary)
        : s.salaryType === 'hourly'
          ? Number(s.salary) * 8 * 22
          : Number(s.salary) * 22
    const commission = Number(s.commission)
      ? sum(
          (state.ptPackages || []).filter((p) => p.trainer === s.name),
          (p) => (Number(p.price) * Number(s.commission)) / 100,
        )
      : 0
    payroll += base + commission
  })

  const methods = {}
  monthPayments.forEach((p) => {
    methods[p.method] = (methods[p.method] || 0) + Number(p.amount)
  })

  return {
    activeMembers,
    activeCount: activeMembers.length,
    expiring,
    expired,
    frozen,
    withDues,
    duesTotal,
    monthRevenue,
    monthExpenses,
    monthDiscounts,
    monthProfit,
    prevRevenue,
    revenueDelta,
    todayAttendance,
    currentlyIn,
    checkinsByMember,
    revenueSeries,
    attendanceSeries,
    newThisMonth,
    churn,
    ptActive,
    lowSessions,
    payroll,
    methods,
    totalMembers: members.length,
    monthPayments,
    collectionCount: monthPayments.length,
    avgTicket: monthPayments.length ? monthRevenue / monthPayments.length : 0,
    attendanceRate: statusOf && members.length ? Math.round((todayAttendance.length / members.length) * 100) : 0,
  }
}
