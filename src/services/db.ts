import { DB } from '../types'

const KEY = 'bdl_db_v2'
const empty = (): DB => ({ users: [], sessionUserId: null, duos: [], attempts: [], messages: [], posts: [], transactions: [], history: [], registrations: {} })
let cache: DB | null = null

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export function read(): DB {
  if (cache) return cache
  try {
    const r = localStorage.getItem(KEY)
    cache = r ? { ...empty(), ...JSON.parse(r) } : empty()
  } catch { cache = empty() }
  return cache as DB
}

export function write(fn: (d: DB) => void) {
  const d: DB = JSON.parse(JSON.stringify(read()))
  fn(d)
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { throw new Error('Stockage local saturé : supprimez des photos.') }
  cache = d
  window.dispatchEvent(new Event('bdl-db'))
}

export function wipe() {
  try { localStorage.removeItem(KEY) } catch {}
  cache = empty()
  window.dispatchEvent(new Event('bdl-db'))
}

export const subscribe = (cb: () => void) => {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; cb() } }
  window.addEventListener('bdl-db', cb)
  window.addEventListener('storage', onStorage)
  return () => { window.removeEventListener('bdl-db', cb); window.removeEventListener('storage', onStorage) }
}
