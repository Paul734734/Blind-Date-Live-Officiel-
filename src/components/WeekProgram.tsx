import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CONTENT_READY_WEEKS, MECHANICS, MODIFIERS, WEEKS, mechanic } from '../data/season1'
import GameIntro from './GameIntro'
import { useApp } from '../context/AppContext'

/** Programme de la saison : 5 jeux par semaine (lundi → vendredi), 2 manches chacun. */
export default function WeekProgram() {
  const { go } = useApp()
  const [wk, setWk] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const w = WEEKS.find((x) => x.week === wk)!
  const m = openId ? mechanic(openId) : undefined
  const ready = CONTENT_READY_WEEKS.includes(wk)
  return (
    <section className="space-y-3" aria-label="Programme de la saison">
      <div className="flex items-center justify-between gap-2 rounded-3xl bg-gradient-to-r from-brand to-brand-dark p-4 text-white shadow-card">
        <button aria-label="Semaine précédente" disabled={wk === 1} onClick={() => setWk((x) => x - 1)} className="rounded-full bg-white/15 p-2 disabled:opacity-30"><ChevronLeft className="h-5 w-5" /></button>
        <div className="text-center"><p className="text-[11px] font-bold uppercase tracking-widest text-lilac-300">Saison 1 · Semaine {w.week} sur {WEEKS.length}</p><h2 className="text-xl font-extrabold">{w.theme}</h2></div>
        <button aria-label="Semaine suivante" disabled={wk === WEEKS.length} onClick={() => setWk((x) => x + 1)} className="rounded-full bg-white/15 p-2 disabled:opacity-30"><ChevronRight className="h-5 w-5" /></button>
      </div>
      {!ready && <p className="rounded-2xl bg-white p-3 text-center text-xs font-semibold text-brand shadow-card">Programme annoncé · les questions de cette semaine sont en préparation.</p>}
      <div className="grid grid-cols-1 gap-3">
        {w.days.map((d, i) => {
          const a = mechanic(d.roundA)!, b = mechanic(d.roundB)!, mod = MODIFIERS[d.modifier]
          return (
            <motion.div key={d.day} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="min-w-0 space-y-3 rounded-3xl bg-gradient-to-b from-[#f3e8ff] to-[#fae8ff] p-4 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-lg text-brand-ink">{d.label}</b>
                <span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-brand">{mod.emoji} {mod.name}</span></div>
              <p className="text-xs text-brand-ink/70">{mod.blurb} · {d.modifier === 'ultimate' ? '150' : '100'} points possibles · ouvre la veille à 20 h, ferme à 20 h</p>
              {[a, b].map((x) => (
                <button key={x.id} onClick={() => setOpenId(x.id)} className="flex w-full min-w-0 items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card">
                  <span className="text-3xl">{x.emoji}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold uppercase text-brand">Manche {x.round} · {x.maxPoints} pts</span><b className="block truncate text-brand-ink">{x.name}</b><span className="block truncate text-xs text-brand-ink/70">{x.tagline}</span></span>
                  <span className="text-xs font-bold text-brand">Règles ›</span>
                </button>
              ))}
              {ready && <button onClick={() => { try { sessionStorage.setItem('bdl_test_day', d.day) } catch { /* ignore */ } go('games') }} className="w-full rounded-full bg-brand px-4 py-2 text-sm font-bold text-white shadow-btn">▶ Jouer ce jour</button>}
            </motion.div>
          )
        })}
      </div>
      <p className="text-center text-xs text-brand-ink/60">Le classement est gelé le vendredi à 21 h · {MECHANICS.length} mécaniques de jeu dans la saison</p>
      {m && <GameIntro m={m} onClose={() => setOpenId(null)} />}
    </section>
  )
}
