import { createClient } from '@supabase/supabase-js'

/** Valide un jeton d'accès Supabase et renvoie l'utilisateur (ou null si invalide/expiré). */
export type TokenVerifier = (token: string) => Promise<{ id: string; email: string } | null>

/**
 * Vérification via Supabase Auth (`auth.getUser`) : fonctionne avec les clés de signature
 * asymétriques (JWKS) comme avec l'ancien secret HS256, et refuse les jetons révoqués.
 * Résultat gardé 60 s en mémoire pour ne pas appeler Supabase à chaque requête.
 */
export function supabaseVerifier(url: string, anonKey: string, ttlMs = 60_000): TokenVerifier {
  if (!url || !anonKey) throw new Error('SUPABASE_URL et SUPABASE_ANON_KEY sont requis (voir .env.example).')
  const sb = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const cache = new Map<string, { u: { id: string; email: string }; exp: number }>()
  return async (token) => {
    const now = Date.now(), hit = cache.get(token)
    if (hit && hit.exp > now) return hit.u
    const { data, error } = await sb.auth.getUser(token)
    if (error || !data.user) { cache.delete(token); return null }
    const u = { id: data.user.id, email: data.user.email ?? '' }
    if (cache.size > 2000) for (const [k, v] of cache) if (v.exp <= now) cache.delete(k)
    cache.set(token, { u, exp: now + ttlMs })
    return u
  }
}
