import { ReactNode, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { logout } from '../../services/authService'
import { BarChart3, Bell, CalendarDays, Compass, CreditCard, Crown, HeartHandshake, Home, Image as ImageIcon, LogOut, LucideIcon, MessageCircle, Search, Settings, Trophy, User } from 'lucide-react'
import { useApp, View } from '../../context/AppContext'
import { assets } from '../../constants/assets'
import Img from './Img'
import BrandLogo from '../BrandLogo'

type Item = { id: string; label: string; icon: LucideIcon; view: View; badge?: boolean }

const sideItems: Item[] = [
  { id: 'home', label: 'Accueil', icon: Home, view: 'dashboard' },
  { id: 'disc', label: 'Découvrir', icon: Compass, view: 'discover' },
  { id: 'msg', label: 'Discuter', icon: MessageCircle, view: 'chat', badge: true },
  { id: 'def', label: 'Défis', icon: Trophy, view: 'games' },
  { id: 'evt', label: 'Événements', icon: CalendarDays, view: 'events' },
  { id: 'rank', label: 'Classement', icon: BarChart3, view: 'ranking' },
  { id: 'tl', label: 'Timeline', icon: ImageIcon, view: 'timeline' },
  { id: 'wall', label: 'Mur des 10', icon: Crown, view: 'wall' },
  { id: 'cpl', label: 'Espace Nous', icon: HeartHandshake, view: 'us' },
  { id: 'sub', label: 'Abonnement', icon: CreditCard, view: 'subscription' },
  { id: 'set', label: 'Paramètres', icon: Settings, view: 'settings' }
]

const bottomItems: Item[] = [
  { id: 'home', label: 'Accueil', icon: Home, view: 'dashboard' },
  { id: 'disc', label: 'Découvrir', icon: Compass, view: 'discover' },
  { id: 'msg', label: 'Discuter', icon: MessageCircle, view: 'chat', badge: true },
  { id: 'def', label: 'Défis', icon: Trophy, view: 'games' },
  { id: 'prof', label: 'Profil', icon: User, view: 'us' }
]

function useActive() {
  const { view } = useApp()
  return (i: Item) => (view === 'landing' ? i.id === 'home' : view === i.view)
}

export function TopNav() {
  const { go } = useApp()
  const links: [string, View][] = [['Découvrir', 'discover'], ['Compétitions', 'games'], ['Événements', 'events'], ['Classement', 'ranking']]
  return (
    <header className="relative z-20 hidden items-center gap-8 px-10 py-5 lg:flex">
      <BrandLogo className="h-14 w-auto" />
      <nav className="flex items-center gap-2" aria-label="Navigation principale">
        <span className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white">Accueil</span>
        {links.map(([l, v]) => (
          <button key={l} onClick={() => go(v)} className="rounded-full px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-white/60">{l}</button>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-4 text-brand-ink">
        <button aria-label="Rechercher" onClick={() => go('dashboard')}><Search className="h-5 w-5" /></button>
        <button aria-label="Notifications" onClick={() => go('dashboard')}><Bell className="h-5 w-5" /></button>
        <Img src={assets.logoMark} alt="Avatar" className="h-9 w-9 rounded-full object-cover object-top ring-2 ring-white" />
      </div>
    </header>
  )
}

export function Sidebar() {
  const { go, unread } = useApp()
  const active = useActive()
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col bg-white/90 p-4 shadow-card backdrop-blur md:flex">
      <BrandLogo variant="compact" className="mx-auto mb-4 h-16 w-auto" />
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto scroll-hide">
        {sideItems.map((i) => (
          <button key={i.id} onClick={() => go(i.view)} aria-current={active(i) ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active(i) ? 'bg-lilac-200 text-brand' : 'text-brand-ink/80 hover:bg-lilac-100'}`}>
            <i.icon className="h-4 w-4" />
            <span className="flex-1 text-left">{i.label}</span>
            {i.badge && unread > 0 && <span className="grid h-5 w-5 place-items-center rounded-full bg-rose-500 text-[10px] font-bold text-white">{unread}</span>}
          </button>
        ))}
      </nav>
      <button onClick={() => go('subscription')} className="mt-3 flex items-center gap-3 rounded-2xl bg-gradient-to-br from-brand to-neon-magenta p-3 text-left text-white shadow-btn">
        <Crown className="h-6 w-6 shrink-0 text-yellow-300" />
        <span className="text-xs"><b className="block text-sm">Premium</b>Débloquez plus d’avantages !</span>
      </button>
    </aside>
  )
}

export function BottomNav() {
  const { go, unread } = useApp()
  const active = useActive()
  return (
    <nav aria-label="Navigation mobile" className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-brand/10 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur md:hidden">
      {bottomItems.map((i) => (
        <button key={i.id} onClick={() => go(i.view)} aria-current={active(i) ? 'page' : undefined}
          className={`relative flex flex-col items-center gap-0.5 px-2 text-[11px] font-semibold ${active(i) ? 'text-brand' : 'text-brand-ink/60'}`}>
          <i.icon className="h-6 w-6" />
          {i.label}
          {i.badge && unread > 0 && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-red-500 text-[9px] font-bold text-white">{unread}</span>}
        </button>
      ))}
    </nav>
  )
}

function Header() {
  const { query, setQuery, go, user, unread } = useApp()
  const [open, setOpen] = useState(false)
  const items = [unread > 0 ? `${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''} de votre partenaire` : 'Aucun nouveau message', 'Le jeu du jour ouvre chaque soir à 20h00']
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 bg-lilac-100/80 px-4 py-3 backdrop-blur md:px-8">
      <BrandLogo variant="compact" className="h-10 w-auto md:hidden" />
      <label className="flex flex-1 items-center gap-2 rounded-full bg-white px-4 py-2.5 shadow-card md:max-w-xl">
        <Search className="h-4 w-4 text-brand-ink/60" />
        <input value={query} onChange={(e) => { setQuery(e.target.value); go('dashboard') }} placeholder="Rechercher…" aria-label="Rechercher" className="w-full bg-transparent text-sm outline-none placeholder:text-brand-ink/50" />
      </label>
      <div className="relative">
        <button aria-label="Notifications" onClick={() => setOpen(!open)} className="relative rounded-full bg-white p-2.5 shadow-card">
          <Bell className="h-5 w-5" />
          {unread > 0 && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-red-500" />}
        </button>
        {open && (
          <div className="absolute right-0 top-12 w-72 animate-pop rounded-2xl bg-white p-2 shadow-card">
            {items.map((t) => <p key={t} className="rounded-xl p-3 text-sm hover:bg-lilac-100">{t}</p>)}
          </div>
        )}
      </div>
      <button aria-label="Se déconnecter" title="Se déconnecter" onClick={() => { void logout(); go('landing') }} className="rounded-full bg-white/70 p-2 text-brand-ink/50 hover:text-brand"><LogOut className="h-4 w-4" /></button>
      <Img src={user?.avatar} alt="Mon profil" className="h-10 w-10 rounded-full object-cover object-top ring-2 ring-white" />
    </header>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <>
      <Sidebar />
      <div className="min-h-screen pb-24 md:pb-10 md:pl-56">
        <Header />
        <main className="mx-auto max-w-6xl px-4 py-5 md:px-8"><AnimatePresence mode="wait" initial={false}>{children}</AnimatePresence></main>
      </div>
      <BottomNav />
    </>
  )
}
