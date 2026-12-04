import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import Button from './ui/Button'
import { Mechanic } from '../data/season1'

/** Compte à rebours plein écran : 3 · 2 · 1 · C’est parti ! */
export function Countdown({ seconds = 3, onDone }: { seconds?: number; onDone: () => void }) {
  const [n, setN] = useState(seconds)
  const done = useRef(onDone); done.current = onDone // évite de relancer le chrono quand le parent se redessine
  useEffect(() => {
    if (n < 0) { done.current(); return }
    const id = setTimeout(() => setN((x) => x - 1), n === 0 ? 700 : 1000)
    return () => clearTimeout(id)
  }, [n])
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-brand-night/95" role="status" aria-live="assertive" aria-label="Compte à rebours">
      <AnimatePresence mode="wait">
        <motion.div key={n} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.45 }} className="text-center">
          {n > 0 ? <>
              <p className="mb-2 text-lg font-bold text-lilac-300">Préparez-vous…</p>
              <span className="text-[8rem] font-extrabold leading-none text-neon-pink drop-shadow-[0_0_35px_rgba(236,72,153,0.8)] sm:text-[9rem]">{n}</span>
            </> : <span className="text-5xl font-extrabold text-white">C’est parti ! 💜</span>}
        </motion.div>
      </AnimatePresence>
      {n > 0 && <button onClick={() => setN(0)} className="absolute bottom-8 rounded-full bg-white/15 px-5 py-2 text-sm font-bold text-white">Commencer maintenant</button>}
    </div>
  )
}

/** Fiche de règles d’une mécanique. mode « play » : bouton qui lance le compte à rebours. */
export default function GameIntro({ m, onClose, onStart, note }: { m: Mechanic; onClose: () => void; onStart?: () => void; note?: string }) {
  const [counting, setCounting] = useState(false)
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={m.name} onClick={onClose}>
      <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={(e) => e.stopPropagation()} className="relative max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-card">
        <button onClick={onClose} aria-label="Fermer" className="absolute right-4 top-4 rounded-full bg-lilac-100 p-2 text-brand"><X className="h-4 w-4" /></button>
        <div className="text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-b from-lilac-100 to-[#fae8ff] text-5xl animate-beat">{m.emoji}</div>
          <span className="mt-3 inline-block rounded-full bg-brand px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">Manche {m.round} · {m.maxPoints} pts</span>
          <h2 className="mt-2 text-2xl font-extrabold text-brand-ink">{m.name}</h2>
          <p className="text-sm italic text-brand-ink/70">{m.tagline}</p>
        </div>
        <ol className="space-y-2">
          {m.rules.map((r, i) => (
            <li key={r} className="flex gap-3 rounded-2xl bg-lilac-50 p-3 text-sm text-brand-ink"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-extrabold text-white">{i + 1}</span><span>{r}</span></li>
          ))}
        </ol>
        <div className="rounded-2xl bg-gradient-to-r from-[#f3e8ff] to-[#fae8ff] p-3 text-sm"><b className="text-brand">Points : </b>{m.scoring}</div>
        <p className="text-center text-xs font-semibold text-brand-ink/60">⏱️ {m.round === 'A' ? `${m.seconds} s par question ou épreuve` : `${m.seconds} s pour la manche`} · {m.countdown} s pour vous préparer avant le départ</p>
        {note && <p className="rounded-2xl bg-white p-3 text-center text-xs font-semibold text-brand ring-1 ring-brand/20">{note}</p>}
        {onStart ? <Button className="w-full" onClick={() => setCounting(true)}>Je suis prêt(e) !</Button> : <Button className="w-full" onClick={onClose}>J’ai compris</Button>}
      </motion.div>
      {counting && onStart && <Countdown seconds={m.countdown} onDone={onStart} />}
    </div>
  )
}
