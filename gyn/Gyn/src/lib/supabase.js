import { createClient } from '@supabase/supabase-js'

// Real login uses Supabase Auth. The two values below are set at build time.
// Only the anon (public) key belongs here. Never put the service role key here.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = url && anonKey ? createClient(url, anonKey) : null
export const authConfigured = Boolean(supabase)
