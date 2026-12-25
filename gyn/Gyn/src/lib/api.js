import { supabase } from './supabase'

export async function getToken() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data?.session?.access_token || null
}

export async function gymApi(action, options = {}) {
  const token = await getToken()
  const method = options.method || 'GET'
  const url = `/api/gym?action=${encodeURIComponent(action)}`
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const init = { method, headers }
  if (options.body != null) init.body = JSON.stringify(options.body)
  const res = await fetch(url, init)
  let data = null
  try { data = await res.json() } catch {}
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`)
  return data
}
