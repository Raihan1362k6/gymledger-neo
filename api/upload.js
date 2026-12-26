// Image upload API for Barbellio (Cloudinary).
// The browser sends an image as a data URL. This function checks the user,
// then uploads the image to Cloudinary with a signed request.
// The Cloudinary secret stays on the server and never reaches the browser.
const crypto = require('crypto')

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://zbqjpxdiddvcrhjpximi.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const ADMINS = ['raihanislam1306@gmail.com', 'mdfarhatsamimsarkar2007@gmail.com']

function cloudinaryConfig() {
  if (process.env.CLOUDINARY_URL) {
    const m = String(process.env.CLOUDINARY_URL).match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/)
    if (m) return { apiKey: m[1], apiSecret: m[2], cloudName: m[3] }
  }
  return {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  }
}

async function jsonFetch(url, options = {}) {
  const res = await fetch(url, options)
  let data = null
  try { data = await res.json() } catch { /* empty body */ }
  return { ok: res.ok, status: res.status, data }
}

async function callerFromToken(token) {
  const { ok, data } = await jsonFetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${token}` },
  })
  return ok ? data : null
}

function canUpload(caller) {
  if (!caller) return false
  const email = String(caller.email || '').toLowerCase()
  if (caller.app_metadata?.role === 'admin' && ADMINS.includes(email)) return true
  return caller.user_metadata?.role === 'owner'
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
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Send a POST request.' })
    return
  }
  if (!SERVICE_KEY) {
    res.status(500).json({ error: 'The server key is not set. Add SUPABASE_SERVICE_ROLE_KEY in Vercel.' })
    return
  }

  const { cloudName, apiKey, apiSecret } = cloudinaryConfig()
  if (!cloudName || !apiKey || !apiSecret) {
    res.status(500).json({
      error: 'Cloudinary is not connected. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in Vercel.',
    })
    return
  }

  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  const caller = token ? await callerFromToken(token) : null
  if (!canUpload(caller)) {
    res.status(403).json({ error: 'Sign in as an admin or gym owner to upload.' })
    return
  }

  const body = parseBody(req)
  const image = String(body.image || '')
  const m = image.match(/^data:(image\/(?:png|jpe?g|webp|gif));base64,([A-Za-z0-9+/=]+)$/)
  if (!m) {
    res.status(400).json({ error: 'Send a PNG, JPG, WEBP or GIF image.' })
    return
  }
  const mime = m[1]
  const buffer = Buffer.from(m[2], 'base64')
  if (buffer.length > 4 * 1024 * 1024) {
    res.status(400).json({ error: 'Image is too big. Use an image under 4 MB.' })
    return
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000)
    const folder = 'barbellio/qr'
    const toSign = `folder=${folder}&timestamp=${timestamp}`
    const signature = crypto.createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex')

    const form = new FormData()
    form.append('file', new Blob([buffer], { type: mime }), 'qr-image')
    form.append('api_key', apiKey)
    form.append('timestamp', String(timestamp))
    form.append('folder', folder)
    form.append('signature', signature)

    const up = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: 'POST',
      body: form,
    })
    const data = await up.json().catch(() => ({}))
    if (!up.ok || !data.secure_url) {
      res.status(502).json({ error: data?.error?.message || 'Cloudinary upload failed. Try again.' })
      return
    }
    res.status(200).json({ ok: true, url: data.secure_url, publicId: data.public_id || '' })
  } catch (e) {
    res.status(500).json({ error: e?.message || 'Upload failed. Try again.' })
  }
}
