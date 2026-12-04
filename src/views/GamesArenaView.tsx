import { useCallback, useState } from 'react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import Button from '../components/ui/Button'
import GameIntro from '../components/GameIntro'
import RoundPlayer from '../components/play/RoundPlayer'
import { DAY_KEYS, RoundDef, Summary, WEEK1, loadResults, resetResults, roundsOf, saveResult } from '../data/play'
import { MODIFIERS, mechanic } from '../data/season1'

const todayKey = () => { const d = new Date().getDay(); return DAY_KEYS[d >= 1 && d <= 5 ? d - 1 : 0].key }
const initialDay = () => { try { const s = sessionStorage.getItem('bdl_test_day'); if (s && DAY_KEYS.some((d) => d.key === s)) { sessionStorage.removeItem('bdl_test_day'); return s } } catch { /* ignore */ } return todayKey() }

export default function GamesArenaView() {
  const { toast } = useApp()
  const [dayKey, setDayKey] = useState(initialDay)
  const [solo, setSolo] = useState(true)
  const [intro, setIntro] = useState<RoundDef | null>(null)
  const [playing, setPlaying] = useState<RoundDef | null>(null)
  const [results, setResults] = useState(loadResults)
  const day = DAY_KEYS.find((d) => d.key === dayKey)!, mod = MODIFIERS[day.modifier], rounds = roundsOf(dayKey)
  const onFinish = useCallback((s: Summary) => { if (playing) { saveResult(playing.day, playing.letter, s); setResults(loadResults()) } }, [playing])
  const got = rounds.map((r) => results[`${dayKey}:${r.letter}`])
  const total = got.every(Boolean) ? got.reduce((a, s) => a + s.final, 0) : null

  if (playing) return <RoundPlayer key={`${playing.day}${playing.letter}`} round={playing} solo={solo} onFinish={onFinish} onExit={() => setPlaying(null)} />

  return (
    <div className="mx-auto w-full max-w-xl space-y-4 sm:max-w-2xl">
      <div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-extrabold">Défi du jour</h1><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-brand shadow-card">Semaine 1 · {WEEK1.theme}</span></div>
      <p className="rounded-2xl bg-white p-3 text-xs font-semibold text-brand shadow-card">🧪 Mode test : tu joues les vrais jeux de la semaine 1 pour juger le contenu. Les points ne vont pas encore au classement.</p>
      <div className="flex gap-2 overflow-x-auto pb-1 scroll-hide" role="tablist" aria-label="Jour de la semaine">
        {DAY_KEYS.map((d) => <button key={d.key} role="tab" aria-selected={dayKey === d.key} onClick={() => setDayKey(d.key)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${dayKey === d.key ? 'bg-brand text-white' : 'bg-white text-brand'}`}>{d.label}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-full bg-white p-1 shadow-card" role="group" aria-label="Mode de jeu">
        <button aria-pressed={solo} onClick={() => setSolo(true)} className={`rounded-full px-3 py-2 text-xs font-bold sm:text-sm ${solo ? 'bg-brand text-white' : 'text-brand'}`}>🤖 Partenaire simulé</button>
        <button aria-pressed={!solo} onClick={() => setSolo(false)} className={`rounded-full px-3 py-2 text-xs font-bold sm:text-sm ${!solo ? 'bg-brand text-white' : 'text-brand'}`}>👫 Je joue les deux rôles</button>
      </div>
      <motion.div key={dayKey} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 rounded-3xl bg-gradient-to-b from-[#f3e8ff] to-[#fae8ff] p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-lg text-brand-ink">{day.label}</b><span className="rounded-full bg-white px-3 py-1 text-[11px] font-bold text-brand">{mod.emoji} {mod.name}</span></div>
        <p className="text-xs text-brand-ink/70">{mod.blurb} · {day.modifier === 'ultimate' ? '150' : '100'} points possibles</p>
        {rounds.map((r) => {
          const m = mechanic(r.mechanic)!, s = results[`${dayKey}:${r.letter}`]
          return (
            <div key={r.letter} className="space-y-3 rounded-2xl bg-white p-3 shadow-card">
              <div className="flex min-w-0 items-center gap-3"><span className="text-3xl">{m.emoji}</span>
                <div className="min-w-0 flex-1"><span className="block text-[11px] font-bold uppercase text-brand">Manche {r.letter} · {r.maxPoints} pts</span><b className="block break-words text-brand-ink">{m.name}</b><span className="block text-xs text-brand-ink/70">{m.tagline}</span></div>
                {s && <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-xs font-extrabold text-green-800">{s.final} pts</span>}</div>
              <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => setIntro(r)}>Règles</Button><Button onClick={() => setIntro({ ...r, name: 'play' })}>{s ? 'Rejouer' : 'Jouer'}</Button></div>
            </div>
          )
        })}
        {total !== null && <p className="rounded-2xl bg-white p-3 text-center text-sm font-extrabold text-brand">🏁 Total du jour : {total} points</p>}
      </motion.div>
      <button onClick={() => { resetResults(); setResults({}); toast('success', 'Tests réinitialisés') }} className="mx-auto block text-xs font-semibold text-brand-ink/60 underline">Réinitialiser mes scores de test</button>
      {intro && (() => {
        const play = intro.name === 'play', real = rounds.find((r) => r.letter === intro.letter)!
        return <GameIntro m={mechanic(intro.mechanic)!} onClose={() => setIntro(null)} onStart={play ? () => { setIntro(null); setPlaying(real) } : undefined} />
      })()}
    </div>
  )
}
