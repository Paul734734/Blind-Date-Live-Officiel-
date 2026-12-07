import { DB } from '../types'

// Cache mémoire des données de l'utilisateur connecté. La source de vérité est Supabase :
// le cache est rempli par sync.ts (hydrate) puis tenu à jour par les services et le temps réel.
const empty = (): DB => ({ ready: false, recovery: false, users: [], sessionUserId: null, duos: [], attempts: [], messages: [], posts: [], transactions: [], history: [], registrations: {} })
let cache: DB = empty()
const listeners = new Set<() => void>()

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export const read = (): DB => cache

export function write(fn: (d: DB) => void) {
  const d: DB = structuredClone(cache)
  fn(d)
  cache = d
  listeners.forEach((l) => l())
}

/** Vide le cache (déconnexion). `ready` reste vrai : la session a bien été vérifiée. */
export function reset(ready = true) {
  cache = { ...empty(), ready }
  listeners.forEach((l) => l())
}

export const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb) } }
