import { ArrowRight, Compass, Heart, LucideIcon, Trophy } from 'lucide-react'
import { motion } from 'framer-motion'
import { useApp, View } from '../context/AppContext'
import { useDb, useNow, fmtCountdown } from '../hooks/useDb'
import { assets } from '../constants/assets'
import { EVENTS } from '../config/rules'
import { attemptOf, windowAt } from '../services/gameService'
import { gapToTop, rank, weekIdAt } from '../services/rankingService'
import { toggleEvent } from '../services/miscServices'
import { container, item, spring } from '../components/motion'
import Button from '../components/ui/Button'
import Img from '../components/ui/Img'

type Card = { label: string; sub: string; icon: LucideIcon; view: View }
const cards: Card[] = [
  { label: 'Découvrir', sub: 'Jeux, défis et quiz', icon: Compass, view: 'discover' },
  { label: 'Défis', sub: 'Testez votre complicité', icon: Trophy, view: 'games' },
  { label: 'Classement', sub: 'Grimpez au sommet', icon: Heart, view: 'ranking' }
]
const hostMask = 'linear-gradient(to right, transparent 0%, black 28%, black 100%)'

export default function DashboardView() {
  const { go, setLiveOpen, query, user, duo, toast } = useApp()
  const db = useDb()
  const now = useNow()
  const q = query.trim().toLowerCase()
  const w = windowAt(now)
  const att = user ? attemptOf(user.id, w.id) : undefined
  const r = rank(db, weekIdAt(now))
  const mine = gapToTop(r.duos, duo?.id)
  const total = db.attempts.filter((a) => a.userId === user?.id && a.status === 'done').reduce((s, a) => s + a.score, 0)
  const reg = db.registrations[user?.id ?? ''] ?? []
  const shownCards = cards.filter((c) => `${c.label} ${c.sub}`.toLowerCase().includes(q))
  const shownEvents = EVENTS.filter((e) => e.title.toLowerCase().includes(q))
  const lastQ = db.history[db.history.length - 1]
  const qualified = !!(duo && lastQ?.top.some((t) => t.duoId === duo.id))

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-7">
      <motion.section variants={item} className="relative grid min-h-[190px] grid-cols-[1.2fr_1fr] overflow-hidden rounded-3xl bg-gradient-to-r from-[#2e1065] via-[#581c87] to-[#7e22ce] text-white shadow-card">
        <div className="relative z-10 p-5 md:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold"><i className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />LIVE</span>
          <h2 className="mt-2 text-xl font-extrabold leading-tight md:text-3xl">Live Hebdomadaire<br />Couples en Scène</h2>
          <p className="mt-2 text-xs text-white/85 md:text-sm">Prochain Live TikTok</p>
          <Button className="mt-4 !bg-white !px-4 !py-2 !text-brand" icon={<ArrowRight className="h-4 w-4" />} onClick={() => setLiveOpen(true)}>Voir le live</Button>
        </div>
        <div className="relative">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_60%_45%,rgba(192,132,252,0.55),transparent_65%)]" />
          <div className="absolute inset-0" style={{ WebkitMaskImage: hostMask, maskImage: hostMask }}><Img src={assets.liveHost} alt="Animateur TV du live" className="h-full w-full object-cover object-top" /></div>
        </div>
      </motion.section>

      {qualified && <motion.p variants={item} className="rounded-2xl bg-green-100 p-4 text-sm font-bold text-green-800">🏅 Votre duo s’est qualifié pour le Top 6 de la semaine {lastQ.weekId} !</motion.p>}

      <motion.section variants={item} className="rounded-3xl border border-white bg-gradient-to-b from-[#f3e8ff]/90 to-[#fae8ff]/90 p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-extrabold">Jeu du jour</h2><p className="text-sm text-brand-ink/70">{att?.status === 'done' ? 'Terminé. Prochain jeu dans' : 'Temps restant pour jouer'} : <b>{fmtCountdown((att?.status === 'done' ? w.end : w.end) - now)}</b></p></div>
          <Button onClick={() => go('games')}>{att?.status === 'done' ? 'Voir mon résultat' : att ? 'Reprendre' : 'Jouer'}</Button>
        </div>
      </motion.section>

      <motion.section variants={item} className="grid grid-cols-3 gap-3 text-center">
        {[['XP', total.toLocaleString('fr-FR')], ['Rang du duo', mine.pos ? `#${mine.pos}` : '—'], ['Top 6', mine.gap === 0 && mine.pos ? 'Qualifié' : `${mine.gap} pts`]].map(([a, b]) => <div key={a} className="rounded-2xl bg-white/80 p-3 shadow-card"><p className="text-[11px] text-brand-ink/60">{a}</p><b className="text-lg">{b}</b></div>)}
        <p className="col-span-3 text-sm font-semibold text-brand">{!duo ? 'Créez ou rejoignez un duo pour entrer au classement.' : mine.pos && mine.gap > 0 ? `Vous êtes à ${mine.gap} points du Top 6. Continuez !` : mine.pos ? 'Vous êtes dans le Top 6 !' : 'Jouez le défi du jour pour apparaître au classement.'}</p>
      </motion.section>

      {shownCards.length > 0 && (
        <section>
          <motion.h2 variants={item} className="mb-3 text-lg font-extrabold">Ton univers BDL ❤️</motion.h2>
          <div className="grid grid-cols-3 gap-3">
            {shownCards.map((c) => (
              <motion.button key={c.label} variants={item} whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.96 }} transition={spring} onClick={() => go(c.view)}
                className="flex flex-col items-center gap-1.5 rounded-2xl border border-white bg-gradient-to-b from-[#f3e8ff]/90 to-[#fae8ff]/90 p-3 text-center shadow-[0_8px_24px_rgba(88,28,135,0.06)] md:p-5">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-400 to-[#581c87] text-white shadow-btn md:h-12 md:w-12"><c.icon className="h-6 w-6" /></span>
                <b className="text-sm md:text-base">{c.label}</b>
                <span className="text-[10px] text-brand-ink/60 md:text-xs">{c.sub}</span>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {shownEvents.length > 0 && (
        <section>
          <motion.div variants={item} className="mb-3 flex items-center justify-between"><h2 className="text-lg font-extrabold">Événements à venir</h2><button onClick={() => go('events')} className="flex items-center gap-1 text-xs font-bold">Voir tout <ArrowRight className="h-3 w-3" /></button></motion.div>
          <div className="space-y-3">
            {shownEvents.map((e) => {
              const on = reg.includes(e.id)
              return (
                <motion.div key={e.id} variants={item} className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-pink-100 to-pink-200 p-4 shadow-card">
                  <span className="text-4xl">🏆</span>
                  <div className="flex-1"><b className="block">{e.title}</b><span className="text-sm text-brand-ink/70">{e.date}</span></div>
                  <Button variant={on ? 'success' : 'primary'} className="!px-4 !py-2" onClick={() => user && toggleEvent(user.id, e.id).catch((x) => toast('error', (x as Error).message))}>{on ? 'Inscrit ✓' : 'Participer'}</Button>
                </motion.div>
              )
            })}
          </div>
        </section>
      )}
      {shownCards.length === 0 && shownEvents.length === 0 && <p className="rounded-2xl bg-white/70 p-6 text-center text-sm">Aucun résultat pour « {query} ».</p>}
    </motion.div>
  )
}
