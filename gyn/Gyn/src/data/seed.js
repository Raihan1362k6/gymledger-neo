import { addDays, addMonths, iso, monthKey } from '../lib/utils'

const at = (daysAgo, hour, minute = 0) => {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const dateOffset = (days) => addDays(days)

const PLANS = [
  { id: 'p1', name: 'Monthly', months: 1, price: 1200, active: true, color: '#3dffa2', note: 'Flexible month-to-month access' },
  { id: 'p2', name: 'Quarterly', months: 3, price: 3200, active: true, color: '#4fa8ff', note: 'Most popular for regulars' },
  { id: 'p3', name: 'Half-yearly', months: 6, price: 5800, active: true, color: '#c084fc', note: 'Best balance of commitment' },
  { id: 'p4', name: 'Annual', months: 12, price: 9999, active: true, color: '#fbbf24', note: 'Best value · 2 months free' },
]

const MEMBER_ROWS = [
  ['Rohan Mehta', '98201 44120', 'p2', 71, 19, 0, 'active', 0, 'Prefers evening sessions'],
  ['Priya Sharma', '99870 23311', 'p4', 300, 65, 0, 'active', 1, 'Annual member · yoga + strength'],
  ['Arjun Nair', '98334 77120', 'p1', 28, 3, 0, 'active', 0, 'Renewal reminder sent'],
  ['Sneha Iyer', '97690 55231', 'p3', 160, 20, 0, 'active', 2, ''],
  ['Vikram Singh', '98111 90872', 'p2', 100, -8, 1200, 'active', 9, 'Owes one month'],
  ['Ananya Das', '98765 12290', 'p4', 200, 166, 0, 'active', 0, ''],
  ['Karan Patel', '99203 34455', 'p1', 31, -1, 1200, 'active', 4, 'Follow up for renewal'],
  ['Meera Joshi', '98991 87765', 'p3', 90, 90, 0, 'frozen', 7, 'Frozen · travelling'],
  ['Aditya Rao', '97400 12388', 'p4', 365, 300, 0, 'active', 1, ''],
  ['Ishita Bose', '98002 45671', 'p2', 50, 40, 0, 'active', 0, ''],
  ['Rahul Verma', '99674 33210', 'p1', 15, 15, 0, 'active', 3, ''],
  ['Divya Menon', '98450 99821', 'p3', 20, 160, 0, 'active', 2, ''],
  ['Sameer Khan', '98712 44598', 'p2', 80, 10, 0, 'active', 1, ''],
  ['Neha Gupta', '99001 87654', 'p2', 92, -2, 800, 'active', 12, 'Dues reminder pending'],
  ['Siddharth Jain', '98220 11234', 'p4', 120, 245, 0, 'active', 0, ''],
  ['Kavya Reddy', '97390 66543', 'p1', 5, 25, 0, 'active', 0, 'New member'],
  ['Aman Chawla', '98123 90876', 'p3', 40, 140, 1500, 'active', 5, 'PT client · part payment'],
  ['Tanya Kapoor', '99880 43219', 'p2', 60, 30, 0, 'active', 1, ''],
  ['Farhan Ali', '98670 22341', 'p1', 8, 22, 0, 'active', 2, ''],
  ['Riya Singh', '97890 55678', 'p4', 70, 295, 0, 'active', 0, 'Annual member'],
]

const AVATAR_SEEDS = MEMBER_ROWS.map((_, i) => i)

export function makeSeed() {
  const members = MEMBER_ROWS.map(([name, phone, planId, startOffset, expiryOffset, dues, status, lastSeen, notes], i) => ({
    id: `m${i + 1}`,
    name,
    phone,
    email: `${name.split(' ')[0].toLowerCase()}${name.split(' ')[1] ? name.split(' ')[1][0].toLowerCase() : ''}@example.com`,
    planId,
    joinDate: dateOffset(-Math.abs(startOffset) - 30),
    startDate: dateOffset(-Math.abs(startOffset)),
    expiry: dateOffset(expiryOffset),
    status,
    dues,
    lastSeen,
    notes,
    gender: i % 3 === 0 ? 'male' : i % 3 === 1 ? 'female' : 'other',
    dob: `199${i % 10}-0${(i % 9) + 1}-${String((i % 27) + 1).padStart(2, '0')}`,
    address: 'Indiranagar, Bengaluru',
    emergency: `+91 90000 0${String(1000 + i)}`,
    frozenAt: status === 'frozen' ? dateOffset(-12) : null,
    createdAt: new Date().toISOString(),
  }))

  const planPrice = (id) => PLANS.find((p) => p.id === id)?.price || 1200
  const methods = ['UPI', 'Cash', 'Card', 'Bank transfer']

  const payments = []
  let receipt = 142
  members.forEach((m, idx) => {
    const price = planPrice(m.planId)
    const makePay = (ago, amount, type = 'membership', discount = 0) => {
      payments.push({
        id: `pay${receipt}`,
        receiptNo: `GL-${receipt}`,
        memberId: m.id,
        planId: m.planId,
        amount,
        discount,
        method: methods[(idx + receipt) % methods.length],
        type,
        date: dateOffset(-ago),
        createdAt: at(ago, 10 + (idx % 8), (idx * 7) % 60),
        note: discount ? 'Loyalty discount applied' : '',
        status: 'paid',
      })
      receipt++
    }
    if (idx % 2 === 0) makePay((idx % 6) + 1, price, 'membership', idx % 5 === 0 ? Math.round(price * 0.1) : 0)
    else makePay((idx % 8) + 8, price, 'membership')
    makePay(33 + (idx % 5), price, 'membership')
    makePay(66 + (idx % 9), price, 'membership')
    if (idx % 4 === 0) makePay(5 + (idx % 3), 2500, 'pt')
    if (idx % 5 === 0) makePay(48 + (idx % 4), 800, 'addon', 0)
  })
  payments.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  const memberAttendance = []
  let attId = 1
  for (let d = 6; d >= 0; d--) {
    const count = 7 + ((d * 3) % 6)
    for (let j = 0; j < count; j++) {
      const member = members[(d * 3 + j * 2) % members.length]
      const morning = j % 3 !== 0
      const hour = morning ? 6 + (j % 4) : 17 + (j % 4)
      memberAttendance.push({
        id: `att${attId++}`,
        memberId: member.id,
        date: dateOffset(-d),
        checkIn: at(d, hour, (j * 11) % 60),
        checkOut: d === 0 && j >= count - 2 ? null : at(d, hour + 1, (j * 7) % 60),
        source: j % 4 === 0 ? 'Fingerprint' : 'QR',
      })
    }
  }
  // Make sure the first few members have friendly recent check-in data
  members.forEach((m, i) => {
    const old = memberAttendance.find((a) => a.memberId === m.id && a.date === dateOffset(-m.lastSeen))
    if (!old && m.lastSeen < 7) {
      memberAttendance.push({
        id: `att${attId++}`,
        memberId: m.id,
        date: dateOffset(-m.lastSeen),
        checkIn: at(m.lastSeen, 7 + (i % 10), (i * 13) % 60),
        checkOut: at(m.lastSeen, 8 + (i % 10), (i * 5) % 60),
        source: i % 3 === 0 ? 'Fingerprint' : 'QR',
      })
    }
  })

  const staff = [
    { id: 's1', name: 'Anil Kumar', role: 'Manager', phone: '98450 11223', salaryType: 'fixed', salary: 26000, commission: 0, joinDate: dateOffset(-540), status: 'active', shift: '6 AM – 2 PM', lastPaid: dateOffset(-40) },
    { id: 's2', name: 'Pooja Rane', role: 'Receptionist', phone: '99801 44556', salaryType: 'fixed', salary: 16000, commission: 0, joinDate: dateOffset(-320), status: 'active', shift: '2 PM – 10 PM', lastPaid: dateOffset(-40) },
    { id: 's3', name: 'Vikram Sethi', role: 'Trainer', phone: '97411 88990', salaryType: 'per-session', salary: 350, commission: 30, joinDate: dateOffset(-400), status: 'active', shift: '5 AM – 11 AM', lastPaid: dateOffset(-40) },
    { id: 's4', name: 'Neha Kulkarni', role: 'Trainer', phone: '98220 66778', salaryType: 'fixed', salary: 19000, commission: 20, joinDate: dateOffset(-210), status: 'active', shift: '5 PM – 10 PM', lastPaid: dateOffset(-40) },
  ]

  const staffAttendance = []
  let saId = 1
  for (let d = 6; d >= 0; d--) {
    staff.forEach((s, si) => {
      if ((d + si) % 5 === 0 && d !== 0) return
      staffAttendance.push({
        id: `sa${saId++}`,
        staffId: s.id,
        date: dateOffset(-d),
        in: at(d, 6 + si, 2),
        out: d === 0 && si === 3 ? null : at(d, 14 + si, 4),
        status: d === 0 && si === 3 ? 'in' : 'present',
      })
    })
  }

  const expenses = [
    { id: 'e1', title: 'Gym rent', category: 'Rent', amount: 28000, date: dateOffset(-5), note: 'December rent' },
    { id: 'e2', title: 'Electricity bill', category: 'Utilities', amount: 8600, date: dateOffset(-4), note: 'BESCOM' },
    { id: 'e3', title: 'Trainer salary advance', category: 'Payroll', amount: 8000, date: dateOffset(-3), note: 'Vikram' },
    { id: 'e4', title: 'Treadmill servicing', category: 'Maintenance', amount: 4200, date: dateOffset(-6), note: 'Belt + motor check' },
    { id: 'e5', title: 'Instagram ads', category: 'Marketing', amount: 3500, date: dateOffset(-2), note: 'December campaign' },
    { id: 'e6', title: 'Water cans & supplies', category: 'Utilities', amount: 1400, date: dateOffset(-1), note: '' },
    { id: 'e7', title: 'Cleaning service', category: 'Maintenance', amount: 2200, date: dateOffset(-1), note: '' },
    { id: 'e8', title: 'Broadband recharge', category: 'Utilities', amount: 1600, date: dateOffset(-6), note: '' },
    { id: 'e9', title: 'Equipment mats', category: 'Equipment', amount: 5400, date: dateOffset(-45), note: '4 yoga mats' },
    { id: 'e10', title: 'Gym rent', category: 'Rent', amount: 28000, date: dateOffset(-35), note: 'November rent' },
    { id: 'e11', title: 'Electricity bill', category: 'Utilities', amount: 7900, date: dateOffset(-34), note: '' },
    { id: 'e12', title: 'Protein samples', category: 'Marketing', amount: 2600, date: dateOffset(-25), note: '' },
  ]

  const enquiries = [
    { id: 'q1', name: 'Dev Malhotra', phone: '98111 22334', interest: 'Quarterly', source: 'Walk-in', followUp: dateOffset(2), status: 'new', note: 'Wants morning batch', createdAt: at(1, 11) },
    { id: 'q2', name: 'Sara Fernandes', phone: '99220 33445', interest: 'Annual', source: 'Instagram', followUp: dateOffset(1), status: 'contacted', note: 'Trial session booked', createdAt: at(2, 17) },
    { id: 'q3', name: 'Harsh Vardhan', phone: '97400 88991', interest: 'Monthly', source: 'Referral', followUp: dateOffset(4), status: 'trial', note: 'Friend of Aditya', createdAt: at(3, 9) },
    { id: 'q4', name: 'Ayesha Siddiqui', phone: '98450 66771', interest: 'PT package', source: 'Google', followUp: dateOffset(-1), status: 'contacted', note: 'Called once, no answer', createdAt: at(4, 15) },
    { id: 'q5', name: 'Nikhil Shetty', phone: '99801 12345', interest: 'Half-yearly', source: 'Walk-in', followUp: dateOffset(6), status: 'new', note: '', createdAt: at(0, 8) },
    { id: 'q6', name: 'Pooja Bhat', phone: '97390 45678', interest: 'Quarterly', source: 'WhatsApp', followUp: dateOffset(-3), status: 'lost', note: 'Joined another gym', createdAt: at(8, 12) },
  ]

  const ptPackages = [
    { id: 'pt1', memberId: 'm1', name: 'Strength · 12 sessions', total: 12, used: 8, price: 8000, expiry: dateOffset(40), trainer: 'Vikram Sethi', createdAt: dateOffset(-50) },
    { id: 'pt2', memberId: 'm6', name: 'Yoga · 8 sessions', total: 8, used: 2, price: 5200, expiry: dateOffset(66), trainer: 'Neha Kulkarni', createdAt: dateOffset(-20) },
    { id: 'pt3', memberId: 'm17', name: 'Fat loss · 12 sessions', total: 12, used: 11, price: 9000, expiry: dateOffset(12), trainer: 'Vikram Sethi', createdAt: dateOffset(-70) },
    { id: 'pt4', memberId: 'm3', name: 'Mobility · 6 sessions', total: 6, used: 1, price: 3600, expiry: dateOffset(90), trainer: 'Neha Kulkarni', createdAt: dateOffset(-9) },
  ]

  const ptSessions = [
    { id: 'ps1', packageId: 'pt1', memberId: 'm1', trainer: 'Vikram Sethi', date: at(0, 7, 15), note: 'Upper body · push' },
    { id: 'ps2', packageId: 'pt3', memberId: 'm17', trainer: 'Vikram Sethi', date: at(1, 6, 30), note: 'HIIT circuit' },
    { id: 'ps3', packageId: 'pt2', memberId: 'm6', trainer: 'Neha Kulkarni', date: at(1, 18, 0), note: 'Hip mobility' },
    { id: 'ps4', packageId: 'pt1', memberId: 'm1', trainer: 'Vikram Sethi', date: at(3, 7, 10), note: 'Lower body · squat focus' },
    { id: 'ps5', packageId: 'pt4', memberId: 'm3', trainer: 'Neha Kulkarni', date: at(4, 18, 30), note: 'Shoulder mobility' },
    { id: 'ps6', packageId: 'pt3', memberId: 'm17', trainer: 'Vikram Sethi', date: at(5, 6, 45), note: 'Conditioning' },
    { id: 'ps7', packageId: 'pt1', memberId: 'm1', trainer: 'Vikram Sethi', date: at(6, 7, 20), note: 'Pull day' },
    { id: 'ps8', packageId: 'pt2', memberId: 'm6', trainer: 'Neha Kulkarni', date: at(8, 18, 15), note: 'Breathing + core' },
  ]

  const sentMessages = [
    { id: 'msg1', type: 'receipt', memberId: 'm2', text: 'Payment received: ₹9,999 for Annual. Receipt #GL-160. Your plan now runs to 10 Feb 2027. Thank you!', date: at(0, 9, 42), status: 'delivered', to: 'Priya Sharma' },
    { id: 'msg2', type: 'expiry', memberId: 'm3', text: 'Hi Arjun, your Monthly plan at Iron Forge Fitness ends in 3 days. Renew at the front desk to keep training.', date: at(1, 9, 0), status: 'read', to: 'Arjun Nair' },
    { id: 'msg3', type: 'dues', memberId: 'm5', text: 'Hi Vikram, a friendly reminder: ₹1,200 is pending on your membership. Pay via UPI at the front desk. — Iron Forge Fitness', date: at(1, 18, 30), status: 'delivered', to: 'Vikram Singh' },
    { id: 'msg4', type: 'birthday', memberId: 'm10', text: 'Happy birthday, Ishita! 🎉 Wishing you a strong year ahead from all of us at Iron Forge Fitness.', date: at(3, 8, 0), status: 'read', to: 'Ishita Bose' },
    { id: 'msg5', type: 'pt', memberId: 'm17', text: 'Heads up Aman — your PT pack has 1 session left. Book your next session at the desk.', date: at(4, 10, 15), status: 'delivered', to: 'Aman Chawla' },
  ]

  const inbox = [
    { id: 'in1', memberId: 'm5', name: 'Vikram Singh', text: 'I will pay the ₹1,200 tomorrow morning, please keep my access on.', date: at(0, 8, 12), unread: true },
    { id: 'in2', memberId: 'm3', name: 'Arjun Nair', text: 'Can I renew from Monday? Also is the 7 AM batch free?', date: at(0, 7, 40), unread: true },
    { id: 'in3', memberId: 'm2', name: 'Priya Sharma', text: 'Received the receipt, thank you!', date: at(1, 16, 22), unread: false },
    { id: 'in4', memberId: 'm17', name: 'Aman Chawla', text: 'Please book my last PT session for Saturday.', date: at(2, 19, 5), unread: false },
  ]

  const devices = [
    { id: 'd1', name: 'Front door · eSSL K40', model: 'eSSL K40', serial: 'ESSL-88213', status: 'online', lastSync: at(0, 7, 55), doorBlock: true },
    { id: 'd2', name: 'Floor · ZKTeco F18', model: 'ZKTeco F18', serial: 'ZK-44102', status: 'offline', lastSync: at(2, 20, 10), doorBlock: false },
  ]

  return {
    version: 1,
    gym: {
      name: 'Iron Forge Fitness',
      ownerName: 'Raihan',
      phone: '+91 97079 97114',
      email: 'hello@ironforge.fit',
      address: '12, 5th Cross, Indiranagar, Bengaluru 560038',
      gstin: '29ABCDE1234F1Z5',
      plan: 'Annual',
      planEnds: dateOffset(365),
      memberSince: dateOffset(-290),
      theme: 'green',
      whatsapp: {
        connected: true,
        number: '+91 90000 12345',
        monthlyLimit: 500,
        used: 147,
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
    plans: PLANS,
    members,
    payments,
    expenses,
    staff,
    staffAttendance,
    memberAttendance,
    enquiries,
    ptPackages,
    ptSessions,
    sentMessages,
    inbox,
    devices,
    // Start signed out: the demo gym data is there, but the user must sign in
    // or pick "Enter the demo gym" on the login page.
    auth: { authed: false, email: '', role: '', userId: null, demo: false },
    meta: { createdAt: new Date().toISOString(), demo: true, lastReceipt: receipt },
  }
}

export const AVATAR_INDEX = AVATAR_SEEDS
