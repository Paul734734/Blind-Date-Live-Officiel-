import { useState } from 'react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import { CATALOG } from '../data/questions'
import { container, item } from '../components/motion'
import Button from '../components/ui/Button'
import WeekProgram from '../components/WeekProgram'

const CATS = ['Tous', ...Array.from(new Set(CATALOG.map((c) => c.cat)))]

export default function DiscoverView() {
  const { query, go } = useApp()
  const [cat, setCat] = useState('Tous')
  const [open, setOpen] = useState<string | null>(null)
  const q = query.trim().toLowerCase()
  const list = CATALOG.filter((c) => (cat === 'Tous' || c.cat === cat) && `${c.title} ${c.desc} ${c.cat}`.toLowerCase().includes(q))
  const sel = CATALOG.find((c) => c.id === open)
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Découvrir</h1>
      {cat === 'Tous' && !q && <WeekProgram />}
      <div className="flex gap-2 overflow-x-auto pb-1 scroll-hide">{CATS.map((c) => <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${cat === c ? 'bg-brand text-white' : 'bg-white text-brand'}`}>{c}</button>)}</div>
      <motion.div variants={container} initial="hidden" animate="show" key={cat + q} className="grid gap-3 sm:grid-cols-2">
        {list.map((c) => <motion.button variants={item} key={c.id} onClick={() => setOpen(c.id)} className="rounded-3xl bg-gradient-to-b from-[#f3e8ff] to-[#fae8ff] p-5 text-left shadow-card"><span className="text-xs font-bold text-brand">{c.cat}</span><b className="mt-1 block text-lg">{c.title}</b><span className="text-sm text-brand-ink/70">{c.desc}</span></motion.button>)}
      </motion.div>
      {list.length === 0 && <p className="rounded-2xl bg-white p-5 text-center text-sm">Aucun contenu ne correspond.</p>}
      {sel && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={sel.title} onClick={() => setOpen(null)}>
          <div className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <span className="text-xs font-bold text-brand">{sel.cat}</span><h2 className="text-xl font-extrabold">{sel.title}</h2><p className="text-sm">{sel.desc}</p>
            {(sel.cat === 'Jeux quotidiens' || sel.cat === 'Quiz' || sel.cat === 'Défis') && <Button onClick={() => { setOpen(null); go('games') }}>Aller au défi du jour</Button>}
            {sel.cat === 'Compétitions' && <Button onClick={() => { setOpen(null); go('ranking') }}>Voir le classement</Button>}
            {sel.cat === 'Activités thématiques' && <Button onClick={() => { setOpen(null); go('timeline') }}>Ouvrir la Timeline</Button>}
            <Button variant="secondary" onClick={() => setOpen(null)}>Fermer</Button>
          </div>
        </div>
      )}
    </div>
  )
}
