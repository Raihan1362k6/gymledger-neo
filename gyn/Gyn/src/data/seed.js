import { addMonths, iso } from '../lib/utils'

// Default membership plans. A new gym workspace starts with these plans and no people.
export const DEFAULT_PLANS = [
  { id: 'p1', name: 'Monthly', months: 1, price: 1200, active: true, color: '#3b82f6', note: 'Flexible month-to-month access' },
  { id: 'p2', name: 'Quarterly', months: 3, price: 3200, active: true, color: '#38bdf8', note: 'Most popular for regulars' },
  { id: 'p3', name: 'Half-yearly', months: 6, price: 5800, active: true, color: '#c084fc', note: 'Best balance of commitment' },
  { id: 'p4', name: 'Annual', months: 12, price: 9999, active: true, color: '#fbbf24', note: 'Best value · 2 months free' },
]

// A new workspace starts empty. There are no demo members, payments or staff.
export function makeEmptyWorkspace() {
  return {
    version: 2,
    gym: {
      name: '',
      ownerName: '',
      phone: '',
      email: '',
      address: '',
      gstin: '',
      plan: 'Annual',
      planEnds: addMonths(12),
      memberSince: iso(),
      theme: 'green',
      whatsapp: {
        connected: false,
        number: '',
        monthlyLimit: 500,
        used: 0,
        templates: {
          expiry: { on: true, label: 'Expiry reminders', text: 'Hi {name}, your {plan} plan at {gym} ends in {days} days. Renew at the front desk to keep training.' },
          receipt: { on: true, label: 'Payment receipts', text: 'Payment received: ₹{amount} for {plan}. Receipt #{receipt}. Your plan now runs to {expiry}. Thank you!' },
          dues: { on: true, label: 'Dues reminders', text: 'Hi {name}, a friendly reminder: ₹{dues} is pending on your membership. Pay via UPI at the front desk. — {gym}' },
          birthday: { on: true, label: 'Birthday wishes', text: 'Happy birthday, {name}! Wishing you a strong year ahead from all of us at {gym}.' },
          pt: { on: true, label: 'PT session low', text: 'Heads up {name} — your PT pack has {sessions} session left. Book your next session at the desk.' },
          welcome: { on: false, label: 'Welcome message', text: 'Welcome to {gym}, {name}! Your {plan} plan is active until {expiry}. See you at the floor.' },
        },
      },
    },
    plans: DEFAULT_PLANS.map((p) => ({ ...p })),
    members: [],
    payments: [],
    expenses: [],
    staff: [],
    staffAttendance: [],
    memberAttendance: [],
    enquiries: [],
    ptPackages: [],
    ptSessions: [],
    sentMessages: [],
    inbox: [],
    devices: [],
    auth: { authed: false, email: '', role: '', userId: null },
    meta: { createdAt: new Date().toISOString(), lastReceipt: 100 },
  }
}
