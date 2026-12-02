import { Crown } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useDb, useNow } from '../hooks/useDb'
import { rank, weekIdAt } from '../services/rankingService'
import { RULES } from '../config/rules'
import Img from '../components/ui/Img'

export default function WallView() {
  const db = useDb()
  const { duo } = useApp()
  const now = useNow(60000)
  const top = rank(db, weekIdAt(now)).duos.slice(0, RULES.topCount)
  const slots = RULES.wallSize - RULES.topCount
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-extrabold">Mur des {RULES.wallSize} qualifiés</h1><p className="text-sm text-brand-ink/70">Les {RULES.topCount} premiers couples de la semaine. Les {slots} autres places sont attribuées par l’organisation.</p></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {top.map((t, i) => {
          const d = db.duos.find((x) => x.id === t.id)
          return (
            <div key={t.id} className={`rounded-3xl bg-white p-3 text-center shadow-card ${t.id === duo?.id ? 'ring-2 ring-brand' : ''}`}>
              <Img src={d?.photo} alt={t.name} fallback={t.demo ? '💜' : '❤️'} className="mx-auto h-24 w-24 rounded-full object-cover" />
              <p className="mt-2 flex items-center justify-center gap-1 text-sm font-extrabold">{i === 0 && <Crown className="h-4 w-4 text-yellow-500" />}#{i + 1}</p>
              <b className="block truncate text-sm">{t.name}</b><span className="text-xs text-brand-ink/60">{t.score} pts{t.demo ? ' · démo' : ''}</span>
            </div>
          )
        })}
        {Array.from({ length: slots }, (_, i) => <div key={i} className="grid place-items-center rounded-3xl border-2 border-dashed border-brand/30 p-3 text-center text-xs text-brand-ink/60">Place {RULES.topCount + i + 1}<br />à attribuer par l’organisation</div>)}
      </div>
      <p className="rounded-2xl bg-white p-4 text-sm shadow-card">📺 Prochaine émission : consultez la bannière « Live » de l’accueil.</p>
    </div>
  )
}
