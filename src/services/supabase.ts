import { createClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || ''
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || ''

/** false si .env n'a pas VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY : l'écran de connexion l'explique. */
export const supabaseConfigured = Boolean(url && key)

export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-anon-key', {
  // PKCE : le retour Google / lien email arrive en `?code=…`, sans toucher au `#/page` du routeur de l'app.
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
})

/** Bucket public « media » (voir supabase/migrations/0002_storage_supabase.sql). */
export const MEDIA_BUCKET = 'media'
