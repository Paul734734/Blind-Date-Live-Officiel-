import { ReactNode, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import Button from '../ui/Button'

export const Banner = ({ children }: { children: ReactNode }) => <p className="rounded-2xl bg-lilac-100 px-4 py-2 text-center text-sm font-bold text-brand">{children}</p>

export function Timer({ seconds, resetKey, onExpire }: { seconds: number; resetKey: string | number; onExpire: () => void }) {
  const [left, setLeft] = useState(seconds)
  const cb = useRef(onExpire); cb.current = onExpire
  useEffect(() => {
    const start = Date.now(); let fired = false
    setLeft(seconds)
    const id = setInterval(() => {
      const l = Math.max(0, seconds - (Date.now() - start) / 1000); setLeft(l)
      if (l <= 0 && !fired) { fired = true; clearInterval(id); cb.current() }
    }, 100)
    return () => clearInterval(id)
  }, [seconds, resetKey])
  return (
    <div className="space-y-1" role="timer" aria-label={`${Math.ceil(left)} secondes restantes`}>
      <p className="text-xs font-bold text-brand">⏱️ {Math.ceil(left)} s</p>
      <div className="h-2.5 overflow-hidden rounded-full bg-white"><div className={`h-full ${left <= 3 ? 'bg-neon-pink' : 'bg-brand'}`} style={{ width: `${(left / seconds) * 100}%` }} /></div>
    </div>
  )
}

const LETTERS = 'ABCDEF'
/** Série de questions à choix : une par une (chrono par question) ou toutes (chrono global). */
export function QuestionRun({ qs, field, mode, seconds, onDone }: { qs: { id: string; payload: any }[]; field: 'text' | 'guessText'; mode: 'per' | 'total'; seconds: number; onDone: (a: Record<string, string>) => void }) {
  const [i, setI] = useState(0)
  const ans = useRef<Record<string, string>>({}), over = useRef(false)
  const finish = () => { if (!over.current) { over.current = true; onDone(ans.current) } }
  const next = () => { if (i + 1 >= qs.length) finish(); else setI(i + 1) }
  const q = qs[i], p = q.payload
  const choose = (id: string) => { if (over.current) return; ans.current = { ...ans.current, [q.id]: id }; next() }
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-brand-ink/70"><span>Question {i + 1} / {qs.length}</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white"><div className="h-full bg-brand transition-[width]" style={{ width: `${((i + 1) / qs.length) * 100}%` }} /></div>
        {mode === 'per' ? <Timer seconds={seconds} resetKey={i} onExpire={next} /> : <Timer seconds={seconds} resetKey="total" onExpire={finish} />}
      </div>
      <motion.h2 key={q.id + field} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="break-words text-xl font-extrabold leading-snug text-brand-ink sm:text-2xl">{p[field] ?? p.text}</motion.h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(p.options as { id: string; label: string }[]).map((o, k) => (
          <button key={o.id} onClick={() => choose(o.id)} className="flex min-w-0 items-center gap-3 rounded-2xl bg-white p-4 text-left text-base font-semibold text-brand-ink shadow-card ring-1 ring-brand/10 transition active:scale-[.98] hover:ring-brand">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lilac-100 text-sm font-extrabold text-brand">{LETTERS[k]}</span><span className="min-w-0 break-words">{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function BudgetRun({ qs, seconds, onDone }: { qs: { id: string; payload: any }[]; seconds: number; onDone: (a: Record<string, number>) => void }) {
  const [i, setI] = useState(0), [v, setV] = useState('')
  const ans = useRef<Record<string, number>>({}), over = useRef(false)
  const step = (val: number | undefined) => {
    if (over.current) return
    if (val !== undefined && Number.isFinite(val)) ans.current = { ...ans.current, [qs[i].id]: val }
    setV('')
    if (i + 1 >= qs.length) { over.current = true; onDone(ans.current) } else setI(i + 1)
  }
  const p = qs[i].payload
  return (
    <div className="space-y-4">
      <div className="space-y-2"><p className="text-xs font-bold text-brand-ink/70">Objet {i + 1} / {qs.length}</p><Timer seconds={seconds} resetKey={i} onExpire={() => step(v === '' ? undefined : Number(v))} /></div>
      <h2 className="break-words text-xl font-extrabold leading-snug text-brand-ink sm:text-2xl">{p.text}</h2>
      <label className="block"><span className="sr-only">Ton estimation en FCFA</span>
        <div className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-card ring-1 ring-brand/10 focus-within:ring-brand">
          <input autoFocus type="number" inputMode="numeric" min={0} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && v !== '') step(Number(v)) }} placeholder="Ton estimation" className="min-w-0 flex-1 bg-transparent text-2xl font-extrabold text-brand-ink outline-none" />
          <span className="text-sm font-bold text-brand">FCFA</span>
        </div>
      </label>
      <Button className="w-full" variant={v === '' ? 'disabled' : 'primary'} onClick={() => step(Number(v))}>Valider mon estimation</Button>
    </div>
  )
}

/** Écran de passage d’appareil entre les deux partenaires. */
export function Handoff({ to, onGo }: { to: string; onGo: () => void }) {
  return (
    <div className="space-y-4 rounded-3xl bg-white p-6 text-center shadow-card">
      <p className="text-5xl animate-beat">🤝</p>
      <h2 className="text-xl font-extrabold text-brand-ink">Au tour de {to}</h2>
      <p className="text-sm text-brand-ink/70">Passe l’appareil. {to} ne doit pas voir les réponses qui viennent d’être données.</p>
      <Button className="w-full" onClick={onGo}>Je suis {to}, je continue</Button>
    </div>
  )
}
