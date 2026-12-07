import { ComponentType, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { AppProvider, PUBLIC, useApp, View } from './context/AppContext'
import { Shell } from './components/ui/Navigation'
import ToastContainer from './components/ui/ToastContainer'
import PageTransition from './components/PageTransition'
import SplashScreen from './views/SplashScreen'
import LandingPage from './views/LandingPage'
import AuthScreen from './views/AuthScreen'
import OnboardingFlow from './views/OnboardingFlow'
import DashboardView from './views/DashboardView'
import DiscoverView from './views/DiscoverView'
import GamesArenaView from './views/GamesArenaView'
import LeaderboardView from './views/LeaderboardView'
import ChatView from './views/ChatView'
import TimelineView from './views/TimelineView'
import UsView from './views/UsView'
import WallView from './views/WallView'
import LiveModal from './views/LiveModal'
import { EventsView, SettingsView, SubscriptionView } from './views/OtherViews'
import { windowAt, nextOpening } from './services/gameService'
import { notify, notifPermission } from './services/miscServices'

const PAGES: Partial<Record<View, ComponentType>> = {
  dashboard: DashboardView, discover: DiscoverView, games: GamesArenaView, ranking: LeaderboardView, chat: ChatView,
  timeline: TimelineView, us: UsView, wall: WallView, events: EventsView, subscription: SubscriptionView, settings: SettingsView
}

function Reminders() {
  const { user } = useApp()
  useEffect(() => {
    if (!user?.notif.games || notifPermission() !== 'granted') return
    const ms = nextOpening(Date.now()) - Date.now()
    const t = setTimeout(() => notify('BLIND DATE LIVE', 'Le jeu du jour est ouvert ! Vous avez 24 h pour jouer.'), ms)
    return () => clearTimeout(t)
  }, [user?.id, user?.notif.games, windowAt(Date.now()).id])
  return null
}

function Router() {
  const { view, user, liveOpen, ready, recovery } = useApp()
  let screen: string = view
  if (recovery && user) screen = 'auth' // lien « mot de passe oublié » : choisir un nouveau mot de passe
  else if (!ready && !PUBLIC.includes(view)) screen = 'loading'
  else if (!PUBLIC.includes(view)) {
    if (!user) screen = 'auth'
    else if (!user.onboardingDone) screen = 'onboarding'
    else screen = 'app'
  } else if (view === 'auth' && user) screen = user.onboardingDone ? 'app' : 'onboarding'
  const Page = PAGES[view] ?? DashboardView
  return (
    <AnimatePresence mode="wait">
      <PageTransition key={screen === 'app' ? 'app' : screen} soft>
        {screen === 'loading' && <div role="status" className="grid min-h-screen place-items-center text-sm font-semibold text-brand">Chargement…</div>}
        {screen === 'splash' && <SplashScreen />}
        {screen === 'landing' && <LandingPage />}
        {screen === 'auth' && <AuthScreen />}
        {screen === 'onboarding' && <OnboardingFlow />}
        {screen === 'app' && (
          <>
            <Shell>
              <PageTransition key={view}><Page /></PageTransition>
            </Shell>
            {liveOpen && <LiveModal />}
            <Reminders />
          </>
        )}
      </PageTransition>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <AppProvider>
      <Router />
      <ToastContainer />
    </AppProvider>
  )
}
