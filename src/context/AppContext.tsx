import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { Duo, Toast as ToastT, User } from '../types'
import { useDb, useOnline } from '../hooks/useDb'
import { duoOf, partnerOf } from '../services/duoService'
import { initAuth } from '../services/authService'

export type View =
  | 'splash' | 'landing' | 'auth' | 'onboarding' | 'dashboard' | 'discover' | 'games' | 'ranking'
  | 'chat' | 'timeline' | 'us' | 'wall' | 'events' | 'subscription' | 'settings'
export const PUBLIC: View[] = ['splash', 'landing', 'auth']

type Toast = ToastT
type Ctx = {
  view: View; go: (v: View) => void
  toasts: Toast[]; toast: (k: Toast['kind'], t: string) => void; dismiss: (id: number) => void
  query: string; setQuery: (q: string) => void
  liveOpen: boolean; setLiveOpen: (b: boolean) => void
  user: User | null; duo: Duo | null; partner: User | null; unread: number
  /** Session Supabase vérifiée au démarrage. */
  ready: boolean
  /** Arrivée depuis le lien « mot de passe oublié ». */
  recovery: boolean
}
const AppContext = createContext<Ctx | null>(null)

const fromHash = (): View | null => {
  const h = window.location.hash.replace('#/', '') as View
  return h && h !== 'splash' ? h : null
}

export function AppProvider({ children }: { children: ReactNode }) {
  const db = useDb()
  const online = useOnline()
  const [view, setView] = useState<View>(() => (fromHash() && fromHash() !== 'landing' ? (fromHash() as View) : 'splash'))
  const [toasts, setToasts] = useState<Toast[]>([])
  const [query, setQuery] = useState('')
  const [liveOpen, setLiveOpen] = useState(false)
  const idRef = useRef(0)
  const first = useRef(true)

  const user = db.users.find((u) => u.id === db.sessionUserId) ?? null
  const duo = user ? duoOf(db, user.id) ?? null : null
  const partner = user && duo && duo.status !== 'pending' ? partnerOf(db, duo, user.id) ?? null : null
  const unread = user && duo ? db.messages.filter((m) => m.duoId === duo.id && !m.readBy.includes(user.id)).length : 0

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback((kind: Toast['kind'], text: string) => {
    const id = ++idRef.current
    setToasts((t) => [...t, { id, kind, text }])
    setTimeout(() => dismiss(id), kind === 'success' ? 4000 : 9000)
  }, [dismiss])

  const go = (v: View) => {
    setView(v)
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (view !== 'splash' && window.location.hash !== `#/${view}`) window.history.pushState(null, '', `#/${view}`)
  }, [view])

  useEffect(() => {
    const onHash = () => { const v = fromHash(); if (v) setView(v) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!online) toast('error', 'Connexion perdue. Vérifiez votre réseau.')
  }, [online, toast])

  useEffect(() => { initAuth() }, [])
  // Les écritures en arrière-plan (services) signalent leurs échecs par cet évènement.
  useEffect(() => {
    const onErr = (e: Event) => toast('error', (e as CustomEvent<string>).detail)
    window.addEventListener('bdl-error', onErr)
    return () => window.removeEventListener('bdl-error', onErr)
  }, [toast])

  const value: Ctx = { view, go, toasts, toast, dismiss, query, setQuery, liveOpen, setLiveOpen, user, duo, partner, unread, ready: db.ready, recovery: db.recovery }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const c = useContext(AppContext)
  if (!c) throw new Error('useApp doit être utilisé dans AppProvider')
  return c
}
