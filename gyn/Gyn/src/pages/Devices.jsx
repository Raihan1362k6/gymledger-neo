import { useState } from 'react'
import {
  CheckCircle2,
  Cpu,
  DoorClosed,
  DoorOpen,
  Fingerprint,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Empty, Field, Modal, PageHead, Tilt } from '../components/ui'
import { cx, fmtDateTime, fmtShortDate, money, statusOf } from '../lib/utils'

export default function Devices() {
  const store = useStore()
  const { devices, members, addDevice, syncDevice, toggleDevice, deleteDevice, metrics } = store
  const [form, setForm] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)

  const online = devices.filter((d) => d.status === 'online').length
  const blocked = members.filter((m) => statusOf(m) === 'expired' || statusOf(m) === 'frozen')
  const fingerprintToday = metrics.todayAttendance.filter((a) => a.source === 'Fingerprint').length

  return (
    <div>
      <PageHead
        eyebrow="System"
        title="Devices"
        sub="Fingerprint machines, door access and QR check-in"
        actions={
          <button
            className="btn btn--primary"
            onClick={() =>
              setForm({ name: '', model: 'eSSL K40', serial: '' })
            }
          >
            <Plus /> Add device
          </button>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat"><div className="stat__label">Devices online</div><div className="stat__value">{online} <span style={{ fontSize: 12, color: 'var(--muted-2)' }}>/ {devices.length}</span></div><div className="stat__sub">Cloud Server (ADMS) sync</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Fingerprint punches today</div><div className="stat__value">{fingerprintToday}</div><div className="stat__sub">Also counted in check-ins</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Door blocked</div><div className="stat__value">{blocked.length}</div><div className="stat__sub">Expired or frozen members</div></Tilt>
        <Tilt className="stat"><div className="stat__label">QR check-ins</div><div className="stat__value">{metrics.todayAttendance.filter((a) => a.source === 'QR').length}</div><div className="stat__sub">Members scan at entrance</div></Tilt>
      </div>

      <div className="grid-2">
        <div>
          <div className="section-head" style={{ marginTop: 0 }}>
            <div className="section-title"><Cpu /> Connected machines</div>
            <Badge tone="gray">{devices.length} registered</Badge>
          </div>
          <div className="col" style={{ gap: 11 }}>
            {devices.map((d) => (
              <div className="device-card" key={d.id}>
                <div className="device-card__head">
                  <div className="row" style={{ gap: 10 }}>
                    <span className="device-card__icon"><Fingerprint /></span>
                    <div>
                      <div className="device-card__name">{d.name}</div>
                      <div className="device-card__meta">{d.model} · {d.serial}</div>
                    </div>
                  </div>
                  <Badge tone={d.status === 'online' ? 'green' : 'red'}>
                    {d.status === 'online' ? <><Wifi size={9} /> Online</> : <><WifiOff size={9} /> Offline</>}
                  </Badge>
                </div>
                <div style={{ marginTop: 10 }}>
                  <div className="device-card__row">
                    <span>Last sync</span>
                    <span className="mono" style={{ fontSize: 10 }}>{d.lastSync ? fmtDateTime(d.lastSync) : 'Never'}</span>
                  </div>
                  <div className="device-card__row">
                    <span>Door blocking</span>
                    <button className={cx('switch', d.doorBlock && 'on')} onClick={() => toggleDevice(d.id)} aria-label="Toggle door blocking" />
                  </div>
                  <div className="device-card__row">
                    <span>Expired members blocked at door</span>
                    <span>{blocked.length}</span>
                  </div>
                </div>
                <div className="device-card__foot">
                  <button className="btn btn--ghost btn--sm" style={{ flex: 1 }} onClick={() => syncDevice(d.id)}>
                    <RefreshCw /> Sync now
                  </button>
                  <button className="icon-btn" onClick={() => setConfirmDelete(d)} title="Remove device">
                    <Trash2 />
                  </button>
                </div>
              </div>
            ))}
            {!devices.length && <Empty icon={Cpu} title="No devices connected" text="Add an eSSL or ZKTeco machine to sync attendance." />}
          </div>

          <div className="card card--pad mt-3">
            <div className="card__title">Add a fingerprint machine</div>
            <div className="card__sub">eSSL and ZKTeco machines work over Cloud Server (ADMS) or a USB file.</div>
            <div className="col mt-2" style={{ gap: 7 }}>
              <div className="detail-row"><span className="detail-row__label"><CheckCircle2 size={13} /> Cloud Server</span><span className="tiny dim">Point the machine to the server URL</span></div>
              <div className="detail-row"><span className="detail-row__label"><CheckCircle2 size={13} /> USB attendance file</span><span className="tiny dim">Upload when offline</span></div>
              <div className="detail-row"><span className="detail-row__label"><CheckCircle2 size={13} /> Door lock / turnstile</span><span className="tiny dim">Block expired members automatically</span></div>
            </div>
          </div>
        </div>

        <div className="col" style={{ gap: 13 }}>
          <div className="card card--pad">
            <div className="row-between">
              <div>
                <div className="card__title">Door access</div>
                <div className="card__sub">Expired & frozen at the entrance</div>
              </div>
              <DoorClosed size={18} style={{ color: 'var(--red)' }} />
            </div>
            <div className="col mt-2" style={{ gap: 7 }}>
              {blocked.slice(0, 6).map((m) => (
                <div key={m.id} className="row-between" style={{ fontSize: 11, padding: '5px 0', borderBottom: '1px solid var(--line)' }}>
                  <span className="row" style={{ gap: 7 }}><Avatar name={m.name} size="sm" /> {m.name}</span>
                  <Badge tone={statusOf(m) === 'frozen' ? 'blue' : 'red'}>{statusOf(m)}</Badge>
                </div>
              ))}
              {!blocked.length && <div className="tiny dim">Everyone is in good standing.</div>}
            </div>
            <div className="hint mt-2">Door blocking works when the machine drives a lock or turnstile.</div>
          </div>

          <div className="card card--pad">
            <div className="row-between">
              <div>
                <div className="card__title">QR check-in</div>
                <div className="card__sub">No machine needed</div>
              </div>
              <Smartphone size={18} style={{ color: 'var(--accent)' }} />
            </div>
            <div className="qr-frame" style={{ width: 120, height: 120, margin: '14px auto' }}>
              <div className="qr-frame__inner" style={{ width: 86, height: 86, fontSize: 22 }}>GL</div>
            </div>
            <div className="tiny dim center">Print this QR for the entrance. Members scan from their app.</div>
            <button className="btn btn--outline btn--block mt-2" onClick={() => store.toast('QR downloaded — print it for the door', 'info')}>
              <DoorOpen /> Download door QR
            </button>
          </div>

          <div className="card card--pad">
            <div className="card__title">Sync log</div>
            <div className="col mt-1" style={{ gap: 0 }}>
              {devices.map((d) => (
                <div key={d.id} className="detail-row">
                  <span className="detail-row__label">{d.name}</span>
                  <span className="tiny dim">{d.lastSync ? fmtShortDate(d.lastSync) : 'Never'}</span>
                </div>
              ))}
              <div className="detail-row"><span className="detail-row__label">QR check-ins today</span><span className="tiny dim">{metrics.todayAttendance.filter((a) => a.source === 'QR').length} records</span></div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={Boolean(form)}
        onClose={() => setForm(null)}
        title="Add a fingerprint machine"
        sub="Connect an eSSL or ZKTeco machine"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setForm(null)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                if (!form.name?.trim() || !form.serial?.trim()) {
                  store.toast('Device name and serial are required', 'error')
                  return
                }
                addDevice(form)
                setForm(null)
              }}
            >
              <Plus /> Add device
            </button>
          </>
        }
      >
        {form && (
          <div className="form-grid">
            <Field label="Device name" className="span-2">
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Front door · eSSL K40" />
            </Field>
            <Field label="Model">
              <select className="select" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}>
                <option>eSSL K40</option>
                <option>eSSL X990</option>
                <option>ZKTeco F18</option>
                <option>ZKTeco K30</option>
                <option>Other</option>
              </select>
            </Field>
            <Field label="Serial number">
              <input className="input" value={form.serial} onChange={(e) => setForm({ ...form, serial: e.target.value })} placeholder="e.g. ESSL-88213" />
            </Field>
          </div>
        )}
        <div className="hint mt-2">Set the machine's Cloud Server (ADMS) address to the URL shown in Settings. The first sync usually takes a minute.</div>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Remove device?"
        sub="Attendance already synced stays in your records."
        size="sm"
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn btn--danger"
              onClick={() => {
                deleteDevice(confirmDelete.id)
                setConfirmDelete(null)
              }}
            >
              <Trash2 /> Remove
            </button>
          </>
        }
      >
        <div className="row-between">
          <span style={{ fontSize: 12 }}>{confirmDelete?.name}</span>
          <Badge tone={confirmDelete?.status === 'online' ? 'green' : 'red'}>{confirmDelete?.status}</Badge>
        </div>
      </Modal>
    </div>
  )
}
