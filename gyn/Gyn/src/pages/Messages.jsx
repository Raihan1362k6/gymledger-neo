import { useMemo, useState } from 'react'
import {
  BadgeCheck,
  CheckCheck,
  MessageCircle,
  Megaphone,
  Pencil,
  Send,
  Settings2,
  Sparkles,
  Users,
  Wifi,
} from 'lucide-react'
import { useStore } from '../store'
import { Avatar, Badge, Empty, Field, Modal, PageHead, Tabs, Tilt } from '../components/ui'
import { cx, fmtShortDate, fmtTime, money, statusOf } from '../lib/utils'

const TYPE_LABELS = {
  expiry: 'Expiry reminder',
  receipt: 'Payment receipt',
  dues: 'Dues reminder',
  birthday: 'Birthday wish',
  pt: 'PT sessions low',
  welcome: 'Welcome message',
  announcement: 'Announcement',
  reply: 'Reply',
}

const TYPE_ICONS = {
  expiry: '⏳',
  receipt: '🧾',
  dues: '💰',
  birthday: '🎂',
  pt: '🏋️',
  welcome: '👋',
  announcement: '📢',
  reply: '💬',
}

export default function Messages() {
  const store = useStore()
  const { gym, members, inbox, sentMessages, sendTemplate, sendAnnouncement, markInboxRead, replyInbox, toggleTemplate, updateTemplate, plans } = store
  const [tab, setTab] = useState('templates')
  const [templateKey, setTemplateKey] = useState('expiry')
  const [threadId, setThreadId] = useState(inbox.find((m) => m.unread)?.id || inbox[0]?.id)
  const [reply, setReply] = useState('')
  const [announceOpen, setAnnounceOpen] = useState(false)
  const [announceText, setAnnounceText] = useState('')
  const [audience, setAudience] = useState('active')
  const [editingTpl, setEditingTpl] = useState(null)
  const [editText, setEditText] = useState('')

  const wa = gym.whatsapp
  const templates = wa.templates
  const unread = inbox.filter((m) => m.unread).length
  const sampleMember = members.find((m) => Number(m.dues) > 0) || members[0]
  const thread = inbox.find((m) => m.id === threadId) || inbox[0]
  const threadMember = members.find((m) => m.id === thread?.memberId)
  const threadReplies = sentMessages.filter((m) => m.memberId === thread?.memberId && m.type === 'reply').slice(0, 5)

  const usagePct = Math.min(100, Math.round((wa.used / wa.monthlyLimit) * 100))

  const previewText = templates[templateKey] && sampleMember ? store.renderTemplate(templateKey, sampleMember) : 'Select a template'

  const sentThisMonth = sentMessages.filter((m) => fmtShortDate(m.date) === fmtShortDate(new Date())).length

  const selectThread = (id) => {
    setThreadId(id)
    markInboxRead(id)
    setTab('inbox')
  }

  const sendReply = () => {
    if (!reply.trim() || !thread) return
    replyInbox(thread.id, reply.trim())
    setReply('')
  }

  const openEdit = (key) => {
    setEditingTpl(key)
    setEditText(templates[key].text)
  }

  return (
    <div>
      <PageHead
        eyebrow="Operations"
        title="WhatsApp"
        sub={`${wa.used} of ${wa.monthlyLimit} messages used · ${unread} unread replies`}
        actions={
          <>
            <button className="btn btn--ghost" onClick={() => setTab('settings')}>
              <Settings2 /> Settings
            </button>
            <button className="btn btn--primary" onClick={() => setAnnounceOpen(true)}>
              <Megaphone /> Send announcement
            </button>
          </>
        }
      />

      <div className="stat-strip">
        <Tilt className="stat"><div className="stat__label">Messages sent</div><div className="stat__value">{wa.used}</div><div className="stat__sub">{wa.monthlyLimit - wa.used} left this month</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Unread replies</div><div className="stat__value">{unread}</div><div className="stat__sub">From your members</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Templates live</div><div className="stat__value">{Object.values(templates).filter((t) => t.on).length} / {Object.keys(templates).length}</div><div className="stat__sub">Switch any of them off</div></Tilt>
        <Tilt className="stat"><div className="stat__label">Delivery rate</div><div className="stat__value">98%</div><div className="stat__sub">WhatsApp Business API</div></Tilt>
      </div>

      <div className="toolbar">
        <Tabs
          tabs={[
            { id: 'templates', label: 'Templates', icon: <Sparkles size={13} /> },
            { id: 'inbox', label: 'Inbox', count: unread || undefined, icon: <MessageCircle size={13} /> },
            { id: 'sent', label: 'Sent', count: sentMessages.length, icon: <Send size={13} /> },
            { id: 'settings', label: 'Settings', icon: <Settings2 size={13} /> },
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="toolbar__spacer" />
        <Badge tone={wa.connected ? 'green' : 'red'}>{wa.connected ? 'Connected' : 'Disconnected'}</Badge>
        <span className="tiny dim">{wa.number}</span>
      </div>

      {tab === 'templates' && (
        <div className="wa-layout">
          <div className="panel">
            <div className="panel__head">
              <div className="panel__title">Message templates <span className="panel__count">{Object.keys(templates).length}</span></div>
              <span className="tiny dim">Tap a row to preview, toggle to pause</span>
            </div>
            <div style={{ padding: '4px 16px' }}>
              {Object.entries(templates).map(([key, t]) => (
                <div key={key} className="template-row">
                  <button
                    type="button"
                    onClick={() => setTemplateKey(key)}
                    style={{ background: 'none', border: 0, padding: 0, flex: 1, textAlign: 'left', color: 'inherit', cursor: 'pointer' }}
                  >
                    <div className="row" style={{ gap: 6 }}>
                      <span style={{ fontSize: 13 }}>{TYPE_ICONS[key] || '💬'}</span>
                      <span className="template-row__title">{t.label}</span>
                      {templateKey === key && <Badge tone="green">Previewing</Badge>}
                    </div>
                    <div className="template-row__text">{t.text}</div>
                  </button>
                  <button className="icon-btn" title="Edit template" onClick={() => openEdit(key)}>
                    <Pencil />
                  </button>
                  <button className={cx('switch', t.on && 'on')} onClick={() => toggleTemplate(key)} aria-label={`Toggle ${t.label}`} />
                </div>
              ))}
            </div>
            <div className="card__foot" style={{ justifyContent: 'flex-start', gap: 12 }}>
              <Badge tone="gray">Sent from GymLedger's WhatsApp number</Badge>
              <Badge tone="gray">Members can reply STOP</Badge>
            </div>
          </div>

          <aside>
            <div className="phone">
              <div className="phone__screen">
                <div className="phone__head">
                  <span className="phone__avatar">IF</span>
                  <div>
                    <div className="phone__name">{gym.name}</div>
                    <div className="phone__status">via GymLedger · WhatsApp Business</div>
                  </div>
                </div>
                <div className="phone__body">
                  <div className="wa-bubble">
                    {previewText}
                    <div className="wa-bubble__meta">
                      {new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} <CheckCheck />
                    </div>
                  </div>
                  <div className="wa-bubble wa-bubble--out">
                    {sampleMember ? `Hi ${sampleMember.name.split(' ')[0]}, thanks! See you at the gym.` : 'Hi, see you at the gym.'}
                    <div className="wa-bubble__meta">
                      {new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} <CheckCheck />
                    </div>
                  </div>
                </div>
                <div className="phone__input">
                  <input className="input" placeholder="Member reply…" readOnly />
                  <span className="phone__send"><Send /></span>
                </div>
              </div>
            </div>
            <div className="card card--pad mt-2">
              <div className="card__title">Usage</div>
              <div className="row-between mt-1" style={{ fontSize: 10.5 }}>
                <span className="dim">{wa.used} sent</span>
                <span className="mono">{wa.monthlyLimit} limit</span>
              </div>
              <div className="progress mt-1"><span style={{ width: `${usagePct}%` }} /></div>
              <div className="tiny dim mt-1">{wa.monthlyLimit - wa.used} messages remaining · resets monthly</div>
            </div>
          </aside>
        </div>
      )}

      {tab === 'inbox' && (
        <div className="wa-layout">
          <div className="panel">
            <div className="panel__head">
              <div className="panel__title">Inbox <span className="panel__count">{inbox.length}</span></div>
              <Badge tone="green">{unread} unread</Badge>
            </div>
            <div className="inbox-list">
              {inbox.map((m) => (
                <button key={m.id} className={cx('inbox-thread', m.unread && 'unread', thread?.id === m.id && 'selected')} onClick={() => selectThread(m.id)}>
                  <Avatar name={m.name} />
                  <span className="inbox-thread__body">
                    <span className="inbox-thread__top">
                      <span className="inbox-thread__name">{m.name}</span>
                      <span className="inbox-thread__time">{fmtShortDate(m.date)} · {fmtTime(m.date)}</span>
                    </span>
                    <span className="inbox-thread__text">{m.text}</span>
                  </span>
                  {m.unread && <span className="unread-dot" />}
                </button>
              ))}
              {!inbox.length && <Empty icon={MessageCircle} title="Inbox zero" text="Member replies will show up here." />}
            </div>
          </div>

          <aside>
            {thread ? (
              <div className="phone">
                <div className="phone__screen">
                  <div className="phone__head">
                    <span className="phone__avatar">{thread.name.slice(0, 1)}</span>
                    <div>
                      <div className="phone__name">{thread.name}</div>
                      <div className="phone__status">online · member</div>
                    </div>
                  </div>
                  <div className="phone__body">
                    <div className="wa-bubble">
                      {thread.text}
                      <div className="wa-bubble__meta">{fmtTime(thread.date)}</div>
                    </div>
                    {threadReplies.map((r) => (
                      <div key={r.id} className="wa-bubble wa-bubble--out">
                        {r.text}
                        <div className="wa-bubble__meta">{fmtTime(r.date)} <CheckCheck /></div>
                      </div>
                    ))}
                  </div>
                  <div className="phone__input">
                    <input
                      className="input"
                      placeholder="Type a reply…"
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && sendReply()}
                    />
                    <button className="phone__send" onClick={sendReply} aria-label="Send reply"><Send /></button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card"><Empty icon={MessageCircle} title="Select a conversation" /></div>
            )}
            <div className="card card--pad mt-2">
              <div className="card__title">Member context</div>
              {threadMember ? (
                <div className="col mt-1" style={{ gap: 6 }}>
                  <div className="row-between" style={{ fontSize: 10.5 }}><span className="dim">Plan</span><span>{plans.find((p) => p.id === threadMember.planId)?.name}</span></div>
                  <div className="row-between" style={{ fontSize: 10.5 }}><span className="dim">Expiry</span><span>{fmtShortDate(threadMember.expiry)}</span></div>
                  <div className="row-between" style={{ fontSize: 10.5 }}><span className="dim">Dues</span><span className={cx(threadMember.dues > 0 && 'amount-out')}>{money(threadMember.dues)}</span></div>
                  <div className="row-between" style={{ fontSize: 10.5 }}><span className="dim">Status</span><Badge tone={statusOf(threadMember) === 'active' ? 'green' : 'red'}>{statusOf(threadMember)}</Badge></div>
                </div>
              ) : (
                <div className="tiny dim">No member linked.</div>
              )}
            </div>
          </aside>
        </div>
      )}

      {tab === 'sent' && (
        <div className="panel">
          <div className="panel__head">
            <div className="panel__title">Sent messages <span className="panel__count">{sentMessages.length}</span></div>
            <span className="tiny dim">{sentThisMonth} sent today</span>
          </div>
          {sentMessages.length ? (
            <div className="table-wrap" style={{ maxHeight: 620, overflowY: 'auto' }}>
              <table className="table">
                <thead>
                  <tr><th>Member</th><th>Type</th><th>Message</th><th>Date</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {sentMessages.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <div className="member-cell">
                          <Avatar name={m.to} size="sm" />
                          <span className="member-cell__name">{m.to}</span>
                        </div>
                      </td>
                      <td><span className="method">{TYPE_LABELS[m.type] || m.type}</span></td>
                      <td style={{ maxWidth: 360, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} className="muted">{m.text}</td>
                      <td className="muted nowrap">{fmtShortDate(m.date)} · {fmtTime(m.date)}</td>
                      <td><Badge tone="green"><CheckCheck size={10} /> {m.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={Send} title="Nothing sent yet" text="Send a template from a member profile or an announcement." />
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid-2">
          <div className="card card--pad">
            <div className="row-between">
              <div>
                <div className="card__title">WhatsApp connection</div>
                <div className="card__sub">Connected to GymLedger's Business number</div>
              </div>
              <Badge tone="green"><Wifi size={10} /> Live</Badge>
            </div>
            <div className="col mt-2" style={{ gap: 0 }}>
              <div className="detail-row"><span className="detail-row__label">Business number</span><span className="detail-row__value mono">{wa.number}</span></div>
              <div className="detail-row"><span className="detail-row__label">Display name</span><span className="detail-row__value">{gym.name}</span></div>
              <div className="detail-row"><span className="detail-row__label">Monthly limit</span><span className="detail-row__value">{wa.monthlyLimit} messages</span></div>
              <div className="detail-row"><span className="detail-row__label">Used</span><span className="detail-row__value">{wa.used} ({usagePct}%)</span></div>
              <div className="detail-row"><span className="detail-row__label">Replies inbox</span><Badge tone="green">Active</Badge></div>
            </div>
            <div className="hint mt-2">
              Messages go from GymLedger's verified number and always name your gym. Per-message charges are included in your plan.
            </div>
          </div>

          <div className="card card--pad">
            <div className="card__title">Template switches</div>
            <div className="card__sub">Only send what you want</div>
            <div className="col mt-1" style={{ gap: 0 }}>
              {Object.entries(templates).map(([key, t]) => (
                <div key={key} className="settings-row">
                  <div>
                    <div className="settings-row__title">{TYPE_ICONS[key]} {t.label}</div>
                    <div className="settings-row__sub">{t.on ? 'Sending automatically' : 'Paused'}</div>
                  </div>
                  <button className={cx('switch', t.on && 'on')} onClick={() => toggleTemplate(key)} aria-label={`Toggle ${t.label}`} />
                </div>
              ))}
            </div>
          </div>

          <div className="card card--pad">
            <div className="card__title">Delivery</div>
            <div className="card__sub">Last 30 days</div>
            <div className="col mt-2" style={{ gap: 12 }}>
              {[
                ['Delivered', 96, 'var(--accent)'],
                ['Read', 78, 'var(--blue)'],
                ['Replied', 24, 'var(--purple)'],
                ['Failed', 2, 'var(--red)'],
              ].map(([label, value, color]) => (
                <div key={label}>
                  <div className="row-between" style={{ fontSize: 10.5, marginBottom: 4 }}><span>{label}</span><span className="mono dim">{value}%</span></div>
                  <div className="progress"><span style={{ width: `${value}%`, background: color }} /></div>
                </div>
              ))}
            </div>
          </div>

          <div className="card ai-teaser">
            <span className="ai-teaser__badge"><Sparkles /> Included</span>
            <div className="ai-teaser__title">Reminders that send themselves</div>
            <div className="ai-teaser__text">
              Expiry reminders 3, 5 or 7 days before, receipts after every payment, weekly dues nudges and birthday wishes — all automatic from the trial onwards.
            </div>
            <button className="btn btn--outline btn--sm mt-2" onClick={() => setTab('templates')}>
              Preview templates
            </button>
          </div>
        </div>
      )}

      <Modal
        open={announceOpen}
        onClose={() => setAnnounceOpen(false)}
        title="Send an announcement"
        sub="One message, every member. Use it for holidays, new classes or events."
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setAnnounceOpen(false)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                if (!announceText.trim()) {
                  store.toast('Write a message first', 'error')
                  return
                }
                sendAnnouncement(announceText.trim(), audience)
                setAnnounceOpen(false)
                setAnnounceText('')
                setTab('sent')
              }}
            >
              <Send /> Send now
            </button>
          </>
        }
      >
        <Field label="Audience">
          <select className="select" value={audience} onChange={(e) => setAudience(e.target.value)}>
            <option value="active">All active members ({members.length})</option>
            <option value="all">Everyone, including expired ({members.length})</option>
          </select>
        </Field>
        <Field label="Message" className="mt-2">
          <textarea
            className="textarea"
            style={{ minHeight: 120 }}
            value={announceText}
            onChange={(e) => setAnnounceText(e.target.value)}
            placeholder="e.g. The gym will be closed on 25 December. Open as usual on the 26th. — Iron Forge Fitness"
          />
        </Field>
        <div className="hint mt-1">Members can reply STOP to opt out. Each announcement counts toward your monthly limit.</div>
      </Modal>

      <Modal
        open={Boolean(editingTpl)}
        onClose={() => setEditingTpl(null)}
        title="Edit template"
        sub="Use {name}, {gym}, {plan}, {days}, {expiry}, {dues}, {amount}, {receipt} and {sessions} as placeholders."
        footer={
          <>
            <button className="btn btn--ghost" onClick={() => setEditingTpl(null)}>Cancel</button>
            <button
              className="btn btn--primary"
              onClick={() => {
                updateTemplate(editingTpl, { text: editText })
                setEditingTpl(null)
                store.toast('Template saved')
              }}
            >
              <BadgeCheck /> Save template
            </button>
          </>
        }
      >
        <textarea className="textarea" style={{ minHeight: 140 }} value={editText} onChange={(e) => setEditText(e.target.value)} />
      </Modal>
    </div>
  )
}
