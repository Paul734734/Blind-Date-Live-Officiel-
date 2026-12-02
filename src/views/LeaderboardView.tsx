import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { useDb, useNow, fmtCountdown } from '../hooks/useDb'
import { finalizePast, gapToTop, rank, Row, weekCloseAfter, weekIdAt } from '../services/rankingService'
import { RULES } from '../config/rules'
import { motion } from 'framer-motion'

export default function LeaderboardView() {
  const { user, duo } = useApp()
  const db = useDb()
  const now = useNow()
  const [tab, setTab] = useState<'duos' | 'indiv'>('duos')
  useEffect(() => { finalizePast(db, Date.now()) }, [db.attempts.length])
  const wk = weekIdAt(now)
  const r = rank(db, wk)
  const g = gapToTop(r.duos, duo?.id)
  const rows: Row[] = tab === 'duos' ? r.duos : r.individuals
  const last = db.history[db.history.length - 1]
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div><h1 className="text-2xl font-extrabold">Classement</h1><p className="text-sm text-brand-ink/70">Clôture vendredi 21h00 · dans {fmtCountdown(weekCloseAfter(now) - now)}</p></div>
      {duo && <p className="rounded-2xl bg-white p-3 text-sm font-semibold text-brand shadow-card">{g.pos === 0 ? 'Jouez le défi du jour pour entrer au classement.' : g.gap > 0 ? `Vous êtes à ${g.gap} points du Top 6. Continuez !` : 'Vous êtes dans le Top 6 !'}</p>}
      <div className="flex gap-2">{(['duos', 'indiv'] as const).map((t) => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-full px-4 py-2 text-sm font-bold ${tab === t ? 'bg-brand text-white' : 'bg-white text-brand'}`}>{t === 'duos' ? 'Couples' : 'Individuel'}</button>)}</div>
      <div className="space-y-2">
        {rows.map((x, i) => {
          const me = tab === 'duos' ? x.id === duo?.id : x.id === user?.id
          return (
            <div key={x.id}>
              {tab === 'duos' && i === RULES.topCount && <p className="my-3 text-center text-xs font-bold uppercase text-brand-ink/60">En course pour le Top {RULES.topCount}</p>}
              <motion.div layout className={`flex items-center gap-3 rounded-2xl p-3 shadow-card ${me ? 'bg-brand text-white' : 'bg-white'}`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-extrabold ${me ? 'bg-white text-brand' : 'bg-lilac-200 text-brand'}`}>{i + 1}</span>
                <div className="min-w-0 flex-1"><b className="block truncate">{x.name}{me && ' (vous)'}</b>{x.demo && <span className="text-[10px] opacity-60">Donnée de démonstration</span>}</div>
                <div className="text-right"><b>{x.score} pts</b>{tab === 'duos' && i < RULES.topCount && <span className="block text-[9px] font-extrabold text-green-600">TOP {RULES.topCount}</span>}</div>
              </motion.div>
            </div>
          )
        })}
        {rows.length === 0 && <p className="rounded-2xl bg-white p-5 text-center text-sm">Aucun score pour l’instant.</p>}
      </div>
      {last && <div className="rounded-3xl bg-white p-4 text-sm shadow-card"><b>Résultats publiés · semaine du {last.weekId}</b><ol className="mt-2 list-decimal pl-5">{last.top.map((t) => <li key={t.duoId}>{t.name} · {t.score} pts</li>)}</ol></div>}
    </div>
  )
}
