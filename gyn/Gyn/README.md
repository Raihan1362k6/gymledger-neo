# GymLedger Neo

A neon-dark, single-page rebuild of the GymLedger owner app — same core workflows, a
cooler black/neon look, and a 3D wireframe cursor.

**Live locally:** http://127.0.0.1:5173

## Run

```powershell
npm.cmd install
npm.cmd run dev
```

Use `npm.cmd` on Windows PowerShell (the `npm.ps1` shim is blocked by execution policy).

Build for production:

```powershell
npm.cmd run build
npm.cmd run preview
```

## Demo login

The demo starts signed in so the dashboard opens immediately. After **Log out**:

- Email: `owner@ironforge.fit`
- Password: `demo1234`

## What's inside

- **Dashboard** — revenue, dues, active members, check-ins, charts, attention list.
- **Members** — search/filter directory, member drawer, add/edit, CSV import/export,
  renew, freeze, dues.
- **Payments** — record payment, validate, printable receipt with receipt number.
- **Plans** — create/edit membership plans and see plan mix.
- **PT & sessions** — sell PT packs, log sessions, track remaining sessions.
- **Check-ins** — live feed, QR/fingerprint scan simulation, check-in/out counts.
- **Staff & payroll** — team, attendance, salary/payroll summary.
- **Enquiries** — pipeline, follow-ups, convert enquiry to member.
- **Expenses** — log costs, profit overview.
- **WhatsApp** — templates, inbox replies, announcements, sent log.
- **AI assistant** — answers from live records plus confirm-first actions
  (record payment, add/renew member, send reminder).
- **Devices** — door/fingerprint device sync and blocking.
- **Settings** — gym profile, theme (green/blue/violet/amber), 3D cursor,
  card tilt, data backup and reset.

All data is demo data stored in `localStorage` under `gymledger_neo_v1`.
Use **Settings → Data & backup → Reset** to restore the seed data.

## Stack

Vite + React 18 + React Router, lucide-react icons, hand-written CSS (no UI framework).
The 3D cursor lives in `src/components/Cursor3D.jsx`; pointer-based card tilt is the
`Tilt` component used on dashboard cards.
