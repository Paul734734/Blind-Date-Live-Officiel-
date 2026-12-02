import { useState } from 'react'
import { motion } from 'framer-motion'
import { useApp } from '../context/AppContext'
import { useDb, useNow, fmtCountdown } from '../hooks/useDb'
import { answer, attemptOf, dailyQuestions, goTo, startAttempt, submit, windowAt } from '../services/gameService'
import Button from '../components/ui/Button'

export default function GamesArenaView() {
  const { user, duo, go, toast } = useApp()
  const db = useDb()
  const now = useNow()
  const [busy, setBusy] = useState(false)
  if (!user) return null
  const w = windowAt(now)
  if (!duo || duo.status === 'pending' || duo.status === 'suspended' || duo.status === 'standby') {
    return <div className="mx-auto max-w-md space-y-4 rounded-3xl bg-white p-6 text-center shadow-card"><h1 className="text-xl font-extrabold">Un duo actif est nécessaire</h1><p className="text-sm">{duo?.status === 'suspended' ? 'Votre duo est suspendu.' : duo?.status === 'standby' ? 'Votre duo est en stand-by.' : 'Créez ou confirmez votre duo pour jouer.'}</p><Button onClick={() => go('us')}>Gérer mon duo</Button></div>
  }
  const att = attemptOf(user.id, w.id)
  const stale = db.attempts.find((a) => a.userId === user.id && a.status === 'in_progress' && a.windowId !== w.id)
  const qs = dailyQuestions(w.id)
  const run = async (fn: () => void) => {
    if (busy) return
    setBusy(true)
    try { fn() } catch (e) { toast('error', (e as Error).message) } finally { setBusy(false) }
  }
  const head = <div className="mb-4 flex items-center justify-between text-sm"><h1 className="text-2xl font-extrabold">Défi du jour</h1><span className="rounded-full bg-white px-3 py-1 font-bold shadow-card">⏳ {fmtCountdown(w.end - now)}</span></div>

  if (att?.status === 'done') {
    return (
      <div className="mx-auto max-w-xl space-y-4">{head}
        <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="space-y-3 rounded-3xl bg-white p-6 text-center shadow-card">
          <p className="text-4xl">🎉</p><p className="text-3xl font-extrabold text-brand">{att.score} points</p><p className="text-sm">{att.correct}/{qs.length} bonnes réponses</p>
          <p className="font-semibold">Bravo ! Tu as terminé ton défi du jour. Tes points ont été ajoutés au classement. Rendez-vous demain ! ❤️</p>
          <Button onClick={() => go('ranking')}>Voir le classement</Button>
        </motion.div>
        <ul className="space-y-2">{qs.map((q, i) => <li key={q.q} className={`rounded-2xl p-3 text-sm shadow-card ${att.answers[i] === q.a ? 'bg-green-100' : 'bg-red-50'}`}><b>{q.q}</b><br />Ta réponse : {att.answers[i] === null ? '—' : q.o[att.answers[i] as number]} · Bonne réponse : {q.o[q.a]}</li>)}</ul>
      </div>
    )
  }

  if (att) {
    const q = qs[att.idx]
    const picked = att.answers[att.idx]
    const last = att.idx === qs.length - 1
    return (
      <div className="mx-auto max-w-xl">{head}
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-white"><motion.div className="h-full bg-brand" animate={{ width: `${((att.idx + 1) / qs.length) * 100}%` }} /></div>
        <h2 className="mb-4 text-xl font-extrabold">{att.idx + 1}/{qs.length} · {q.q}</h2>
        <div className="grid gap-3">{q.o.map((o, k) => <Button key={o} variant="secondary" className={picked === k ? '!border-brand !bg-lilac-200' : ''} onClick={() => run(() => answer(att.id, k))}>{o}</Button>)}</div>
        <div className="mt-5 flex gap-3">
          {att.idx > 0 && <Button variant="secondary" className="flex-1" onClick={() => goTo(att.id, att.idx - 1)}>Précédent</Button>}
          {!last && <Button className="flex-1" variant={picked === null ? 'disabled' : 'primary'} onClick={() => goTo(att.id, att.idx + 1)}>Suivant</Button>}
          {last && <Button className="flex-1" variant={busy ? 'loading' : att.answers.includes(null) ? 'disabled' : 'primary'} onClick={() => run(() => { submit(att.id); toast('success', 'Participation enregistrée.') })}>Valider mes réponses</Button>}
        </div>
        {last && att.answers.includes(null) && <p className="mt-2 text-center text-xs text-brand-ink/60">Répondez à toutes les questions pour valider.</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">{head}
      {stale && <p className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">Temps écoulé : votre participation du {stale.windowId} n’a pas été validée.</p>}
      <div className="space-y-3 rounded-3xl bg-white p-6 text-center shadow-card">
        <p className="text-4xl">🎮</p><h2 className="text-xl font-extrabold">Quiz du jour · {qs.length} questions</h2>
        <p className="text-sm text-brand-ink/70">Ouvert à 20h00, vous avez 24 h pour jouer, à l’heure de votre choix. Une seule tentative par jour.</p>
        <Button variant={busy ? 'loading' : 'primary'} onClick={() => run(() => startAttempt(user.id, duo.id))}>Démarrer le défi</Button>
      </div>
    </div>
  )
}
